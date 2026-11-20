import { programSalePrice, publishedProgramPrice } from "@/lib/programs/promotion";
import { getEducationCategory } from "@/lib/content/education-categories";
import "server-only";

import { getSql } from "@/lib/db/pgClient";
import { inferTaxonomyFromText, type TaxonomyAssignment } from "@/lib/taxonomy";

// Cast serialized JSON through text so postgres.js does not JSON-encode the string a second time.
const HTTPS_URL = /^https:\/\//;
const TRAILING_SLASH = /\/$/;

export const CONTENT_KIND_ORDER = [
  "PROGRAM",
  "TRAINING",
  "TEST",
  "RESEARCH",
  "ARTICLE",
  "NOTE",
  "FINANCE",
  "HEALTH",
  "SPECIALIST",
] as const;
export type ContentKind = (typeof CONTENT_KIND_ORDER)[number];
export const CONTENT_KIND_LABELS: Record<ContentKind, string> = {
  PROGRAM: "Хөтөлбөр",
  TRAINING: "Сургалт",
  TEST: "Тест",
  RESEARCH: "Судалгаа",
  ARTICLE: "Нийтлэл",
  NOTE: "Тэмдэглэл",
  FINANCE: "Санхүү",
  HEALTH: "Эрүүл мэнд",
  SPECIALIST: "Мэргэжилтэн",
};

export type RecommendationItem = {
  id: string;
  externalKey: string;
  sourceApp: "WEB" | "AICHAT";
  kind: ContentKind;
  title: string;
  summary: string | null;
  href: string;
  price: number;
  used: boolean;
  imageUrl?: string | null;
  programId?: string | null;
};
export type RecommendationGroup = {
  kind: ContentKind;
  label: string;
  items: RecommendationItem[];
};

type CatalogRow = RecommendationItem & { contentType: string | null; sourceType: string; promotion: unknown; publishedPrice: unknown };

function groupContentItems(rows: CatalogRow[]) {
  const classified = rows.map(({ contentType, sourceType, promotion, publishedPrice, ...item }) => {
    // The runner defaults older definitions without contentType to PROGRAM.
    const type = item.programId ? contentType ?? "PROGRAM" : sourceType === "EMOTIONAL_EDUCATION" ? sourceType : item.kind;
    return { ...item, price: programSalePrice(publishedProgramPrice(item.price, publishedPrice), promotion), kind: type === "EMOTIONAL_EDUCATION" ? "TEST" : type };
  });
  return CONTENT_KIND_ORDER.flatMap((kind) => {
    const items = classified.filter((item): item is RecommendationItem => item.kind === kind);
    const label = kind === "TEST" && items.every(item => item.programId) ? "Сэтгэлийн боловсрол" : CONTENT_KIND_LABELS[kind];
    return items.length > 0
      ? [{ kind, label, items }]
      : [];
  });
}

export async function getCategoryContent({
  categoryCode,
  userId,
  subcategoryCode = "",
  audience = "",
  packageAudience = "",
  packageTopic = "",
  kind = "",
}: {
  categoryCode: string;
  userId: string;
  subcategoryCode?: string;
  audience?: string;
  packageAudience?: string;
  packageTopic?: string;
  kind?: string;
}): Promise<RecommendationGroup[]> {
  const db = getSql();
  if (!db || (!categoryCode && !packageAudience)) return [];
  const section = getEducationCategory(categoryCode);
  const categoryCodes = section ? [section.code, ...section.legacyCodes] : [categoryCode];

  const rows = await db<CatalogRow[]>`
    SELECT
      item.id,
      item."externalKey",
      item."sourceApp",
      item.kind, item."sourceType", published.definition->>'contentType' AS "contentType",
      item.title,
      item.summary,
      item.href,
      program.id AS "programId",
      COALESCE(NULLIF(published.definition->>'coverImageUrl', ''),
        NULLIF(published.definition->>'imageUrl', '')) AS "imageUrl",
      COALESCE(program.price, 0)::int AS price, published.definition->'promotion' AS promotion, published.definition->'publishedPrice' AS "publishedPrice",
      EXISTS (
        SELECT 1 FROM "ContentUsage" usage
        WHERE usage."contentItemId" = item.id AND usage."userId" = ${userId}
      ) AS used
    FROM "ContentCatalogItem" item
    JOIN "Program" program ON program."catalogItemId" = item.id
    JOIN LATERAL (
      SELECT version.definition
      FROM "ProgramVersion" version
      WHERE version."programId" = program.id AND version.status = 'PUBLISHED'
      ORDER BY version.version DESC
      LIMIT 1
    ) published ON true
    WHERE item.status = 'ACTIVE'
      AND program.status = 'PUBLISHED'
      AND program.audience = 'INDIVIDUAL'
      AND (${subcategoryCode} = '' OR item."subcategoryCode" = ${subcategoryCode})
      AND (${kind} = '' OR COALESCE(published.definition->>'contentType', 'PROGRAM') = ${kind === "TEST" ? "EMOTIONAL_EDUCATION" : kind})
      AND (${audience} = '' OR published.definition->'targetAudiences' ? ${audience}
        OR published.definition->'targetAudiences' ? 'ALL_AGES')
      AND (${packageAudience} = '' OR published.definition->'targetAudiences' ? ${packageAudience})
      AND (${packageTopic} = '' OR published.definition->'audienceTopics'->>${packageAudience}::text = ${packageTopic})
      AND (${categoryCode} = '' OR item."categoryCode" = ANY(ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(categoryCodes)}::text::jsonb))))
    ORDER BY item."createdAt" ASC, item.id ASC
    LIMIT 500
  `;

  return groupContentItems(rows);
}

function tagKeysOf(taxonomy: TaxonomyAssignment) {
  return [...new Set([taxonomy.primaryTagKey, ...taxonomy.additionalTagKeys].filter(Boolean))];
}

export async function getContentRecommendations({
  excludeExternalKey,
  taxonomy,
  text,
  userId,
}: {
  excludeExternalKey?: string;
  taxonomy?: TaxonomyAssignment | null;
  text?: string;
  userId: string;
}): Promise<{
  taxonomy: TaxonomyAssignment | null;
  groups: RecommendationGroup[];
}> {
  const resolvedTaxonomy = taxonomy ?? inferTaxonomyFromText(text ?? "");
  if (!resolvedTaxonomy) return { taxonomy: null, groups: [] };
  const keys = tagKeysOf(resolvedTaxonomy);
  if (keys.length === 0) return { taxonomy: resolvedTaxonomy, groups: [] };
  const db = getSql();
  if (!db) return { taxonomy: resolvedTaxonomy, groups: [] };

  const rows = await db<CatalogRow[]>`
    SELECT
      item.id,
      item."externalKey",
      item."sourceApp",
      item.kind, item."sourceType", published.definition->>'contentType' AS "contentType",
      item.title,
      item.summary,
      item.href,
      program.id AS "programId",
      COALESCE(NULLIF(published.definition->>'coverImageUrl', ''), NULLIF(published.definition->>'imageUrl', '')) AS "imageUrl",
      COALESCE(program.price, 0)::int AS price, published.definition->'promotion' AS promotion, published.definition->'publishedPrice' AS "publishedPrice",
      EXISTS (
        SELECT 1 FROM "ContentUsage" usage
        WHERE usage."contentItemId" = item.id AND usage."userId" = ${userId}
      ) AS used
    FROM "ContentCatalogItem" item
    LEFT JOIN "Program" program ON program."catalogItemId" = item.id
    LEFT JOIN LATERAL (
      SELECT version.definition FROM "ProgramVersion" version
      WHERE version."programId" = program.id AND version.status = 'PUBLISHED'
      ORDER BY version.version DESC LIMIT 1
    ) published ON true
    WHERE item.status = 'ACTIVE'
      AND (program.id IS NULL OR (program.status = 'PUBLISHED' AND program.audience = 'INDIVIDUAL' AND published.definition IS NOT NULL))
      AND (${excludeExternalKey ?? null}::text IS NULL OR item."externalKey" <> ${excludeExternalKey ?? null})
      AND (
        item."primaryTagKey" = ANY(ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(keys)}::text::jsonb)))
        OR item."additionalTagKeys" && ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(keys)}::text::jsonb))
      )
    ORDER BY item."createdAt" ASC, item.id ASC
    LIMIT 300
  `;

  const groups = groupContentItems(rows);
  return { taxonomy: resolvedTaxonomy, groups };
}

export function resolveRecommendationHref(
  item: Pick<RecommendationItem, "sourceApp" | "href">
) {
  if (item.sourceApp === "AICHAT" || HTTPS_URL.test(item.href))
    return item.href;
  const base = (process.env.MARKETING_URL ?? "https://oyunsanaa.com").replace(
    TRAILING_SLASH,
    ""
  );
  return `${base}${item.href.startsWith("/") ? item.href : `/${item.href}`}`;
}

export async function recordContentUsage({
  completed = false,
  externalKey,
  sourceId,
  sourceType,
  state,
  userId,
}: {
  completed?: boolean;
  externalKey?: string;
  sourceId?: string;
  sourceType?: string;
  state: "VIEWED" | "STARTED" | "COMPLETED";
  userId: string;
}) {
  const db = getSql();
  if (!db || (!externalKey && !sourceId)) return;
  await db`
    INSERT INTO "ContentUsage" ("userId", "contentItemId", state, "completedAt")
    SELECT ${userId}::uuid, item.id, ${state}, ${completed || state === "COMPLETED" ? new Date() : null}
    FROM "ContentCatalogItem" item
    WHERE (${externalKey ?? null}::text IS NOT NULL AND item."externalKey" = ${externalKey ?? null})
       OR (
         ${sourceId ?? null}::text IS NOT NULL
         AND item."sourceId" = ${sourceId ?? null}
         AND (${sourceType ?? null}::text IS NULL OR item."sourceType" = ${sourceType ?? null})
       )
    LIMIT 1
    ON CONFLICT ("userId", "contentItemId") DO UPDATE SET
      state = CASE
        WHEN "ContentUsage".state = 'COMPLETED' THEN 'COMPLETED'
        WHEN "ContentUsage".state = 'STARTED' AND EXCLUDED.state = 'VIEWED' THEN 'STARTED'
        ELSE EXCLUDED.state
      END,
      "lastUsedAt" = now(),
      "completedAt" = COALESCE("ContentUsage"."completedAt", EXCLUDED."completedAt")
  `;
}
