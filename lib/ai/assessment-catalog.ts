import "server-only";
import type { PlatformCatalogItem } from "./platform-catalog-format";

// Only public metadata is sent to the model. The participant routes enforce access.
export async function assessmentSuggestions(): Promise<PlatformCatalogItem[]> {
  const base = new URL(process.env.MARKETING_URL ?? "https://oyunsanaa.com");
  if (
    base.protocol !== "https:" &&
    !["localhost", "127.0.0.1"].includes(base.hostname)
  )
    return [];
  const response = await fetch(new URL("/api/assessment-catalog", base), {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(3500),
  });
  if (!response.ok) throw new Error("Catalog unavailable");
  const data = await response.json();
  return data.items.map((item: PlatformCatalogItem & { tags: string[] }) => ({
    title: item.title,
    kind: "TEST",
    price: item.price,
    summary: [item.summary, ...item.tags].filter(Boolean).join(" · "),
    href: item.href.startsWith("/assessments?")
      ? item.href
      : new URL(item.href).pathname,
  }));
}
