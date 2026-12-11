import "server-only";
import { z } from "zod";

const approvedCompetency = z.object({
  id: z.string().uuid(),
  code: z.string(),
  version: z.number().int().positive(),
  title: z.string(),
  description: z.string().nullable(),
  categoryCode: z.string(),
  subcategoryCode: z.string(),
  relatedDirections: z.array(z.string()),
  tagKeys: z.array(z.string()),
});
const approvedPage = z.object({
  items: z.array(approvedCompetency),
  next: z.string().nullable(),
});

export type ApprovedCompetency = z.infer<typeof approvedCompetency>;

/** The website owns writes, migrations and published-version selection. */
export async function readApprovedCompetencies(
  options: { after?: string; limit?: number } = {}
) {
  const url = new URL(
    "/api/competencies",
    process.env.MARKETING_URL ?? "https://oyunsanaa.com"
  );
  if (options.after) {
    url.searchParams.set("after", options.after);
  }
  if (options.limit !== undefined) {
    url.searchParams.set("limit", String(options.limit));
  }
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    throw new Error(`Competency catalog returned ${response.status}`);
  }
  return approvedPage.parse(await response.json());
}
