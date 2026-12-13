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

import { assessmentSuggestions } from "./assessment-catalog";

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
  if (!kinds.length) return "";
  const tests = kinds.includes("TEST") ? await assessmentSuggestions().catch(() => null) : [];
  const guidance = tests === null
    ? "\nҮнэлгээний санг шалгах боломжгүй байна. Тест зохиож санал болгохгүй."
    : kinds.includes("TEST")
      ? "\nЗөвхөн TEST жагсаалтаас тохирох тестийг санал болго. Тохирох тест байхгүй бол байхгүйг хэл. Стандарт тест бүү зохио."
      : "";
  const context = (items: PlatformCatalogItem[]) => boundPlatformCatalogContext(
    rankCatalogItems([...(tests ?? []), ...items], userText)
  ) + guidance;
  if (!sql || kinds.every(kind=>kind==="TEST")) return context([]);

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
      WHERE item.status = 'ACTIVE' AND item.kind <> 'TEST'
        AND item."sourceType" NOT IN ('RELATION_TEST','EMOTIONAL_EDUCATION')
        AND (program.id IS NULL OR (program.status = 'PUBLISHED' AND program.audience = 'INDIVIDUAL'))
        AND NOT EXISTS (
          SELECT 1 FROM (
            SELECT definition FROM "ProgramVersion" WHERE "programId" = program.id
            AND status = 'PUBLISHED' ORDER BY version DESC LIMIT 1
          ) latest WHERE definition->>'contentType' = 'EMOTIONAL_EDUCATION'
            OR (coalesce(definition->>'contentType','PROGRAM') = 'PROGRAM'
              AND jsonb_path_exists(definition, '$.sections[*]')
              AND NOT jsonb_path_exists(definition, '$.sections[*] ? (!exists(@.type) || @.type != "ASSESSMENT")'))
        )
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
    return context(items);
  } catch {
    return context([]);
  }
}
