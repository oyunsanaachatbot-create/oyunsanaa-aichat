import "server-only";

import {
  boundPlatformCatalogContext,
  type PlatformCatalogItem,
  rankCatalogItems,
  requestedCatalogKinds,
} from "@/lib/ai/platform-catalog-format";
import type { SpecializedPromptIntent } from "@/lib/ai/prompt-intent";
import { getSql } from "@/lib/db/pgClient";
import { resolveRecommendationHref } from "@/lib/taxonomy/recommendations";

const CANDIDATE_LIMIT = 200;

type CatalogRow = {
  kind: string;
  title: string;
  summary: string | null;
  href: string;
  sourceApp: "WEB" | "AICHAT";
  price: number | null;
};

/**
 * Live knowledge of what is actually published on the platform (programs,
 * trainings, tests, articles, specialist services), read from the catalog
 * shared with the website. Returns "" for turns that do not ask about
 * platform content, and never throws: catalog enrichment must not prevent
 * the user from chatting.
 */
export async function buildPlatformCatalogContext({
  intent,
  userText,
}: {
  intent: SpecializedPromptIntent | null;
  userText: string;
}): Promise<string> {
  const kinds = requestedCatalogKinds({ intent, userText });
  const sql = getSql();
  if (!sql || kinds.length === 0) return "";

  try {
    // Same visibility rule as the in-app recommendations: active catalog
    // items, and for program-backed items only published individual ones.
    const rows = await sql<CatalogRow[]>`
      SELECT
        item.kind,
        item.title,
        item.summary,
        item.href,
        item."sourceApp",
        program.price::int AS price
      FROM "ContentCatalogItem" item
      LEFT JOIN "Program" program ON program."catalogItemId" = item.id
      WHERE item.status = 'ACTIVE'
        AND (program.id IS NULL OR (program.status = 'PUBLISHED' AND program.audience = 'INDIVIDUAL'))
        AND item.kind = ANY(ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(kinds)}::text::jsonb)))
      ORDER BY item."createdAt" DESC, item.id ASC
      LIMIT ${CANDIDATE_LIMIT}
    `;

    const items: PlatformCatalogItem[] = rows.map((row) => ({
      kind: row.kind,
      title: row.title,
      summary: row.summary,
      href: resolveRecommendationHref(row),
      price: row.price,
    }));
    return boundPlatformCatalogContext(rankCatalogItems(items, userText));
  } catch {
    return "";
  }
}
