import { describe, expect, it } from "vitest";
import {
  boundPlatformCatalogContext,
  formatCatalogItem,
  PLATFORM_CATALOG_CONTEXT_MAX_CHARS,
  PLATFORM_CATALOG_KINDS,
  PLATFORM_CATALOG_MAX_ITEMS,
  type PlatformCatalogItem,
  rankCatalogItems,
  requestedCatalogKinds,
} from "./platform-catalog-format";

const item = (
  overrides: Partial<PlatformCatalogItem> = {}
): PlatformCatalogItem => ({
  kind: "TRAINING",
  title: "Стресс удирдах сургалт",
  summary: "Өдөр тутмын стрессээ таньж, зохицуулах арга.",
  href: "https://oyunsanaa.com/trainings/stress",
  price: 45_000,
  ...overrides,
});

describe("requestedCatalogKinds", () => {
  it("loads nothing for ordinary conversation", () => {
    expect(
      requestedCatalogKinds({
        intent: null,
        userText: "Сайн уу, өнөөдөр жаахан ядарч байна",
      })
    ).toEqual([]);
  });

  it("maps the programs intent to programs and trainings", () => {
    expect(
      requestedCatalogKinds({ intent: "programs", userText: "тэгвэл яах вэ" })
    ).toEqual(["PROGRAM", "TRAINING"]);
  });

  it("adds kinds named in the message on top of the intent", () => {
    expect(
      requestedCatalogKinds({
        intent: "programs",
        userText: "Ямар сургалт, тест байгаа вэ?",
      })
    ).toEqual(["PROGRAM", "TRAINING", "TEST"]);
  });

  it("detects kinds without a specialized intent", () => {
    expect(
      requestedCatalogKinds({
        intent: null,
        userText: "Нойрны тухай нийтлэл байна уу?",
      })
    ).toEqual(["ARTICLE"]);
  });

  it("returns every kind for a general 'what do you offer' question", () => {
    expect(
      requestedCatalogKinds({
        intent: null,
        userText: "Оюунсанаад юу байдаг вэ?",
      })
    ).toEqual([...PLATFORM_CATALOG_KINDS]);
  });
});

describe("rankCatalogItems", () => {
  it("moves items matching the user's words first, ignoring suffixes", () => {
    const ranked = rankCatalogItems(
      [
        item({ title: "Харилцааны ур чадвар", summary: null }),
        item({ title: "Санхүүгийн суурь", summary: "Стрессгүй төсөв" }),
        item({ title: "Стресс удирдах сургалт" }),
      ],
      "Стрессээ яаж бууруулах вэ"
    );
    expect(ranked.map((entry) => entry.title)).toEqual([
      "Стресс удирдах сургалт",
      "Санхүүгийн суурь",
      "Харилцааны ур чадвар",
    ]);
  });

  it("keeps the original order when nothing matches", () => {
    const items = [
      item({ title: "А хөтөлбөр" }),
      item({ title: "Б хөтөлбөр" }),
    ];
    expect(rankCatalogItems(items, "за")).toEqual(items);
  });
});

describe("formatCatalogItem", () => {
  it("shows label, price, summary and link", () => {
    expect(formatCatalogItem(item())).toBe(
      "- [Сургалт] Стресс удирдах сургалт — 45,000₮ — Өдөр тутмын стрессээ таньж, зохицуулах арга. (https://oyunsanaa.com/trainings/stress)"
    );
  });

  it("marks zero-priced programs free and omits unknown prices", () => {
    expect(formatCatalogItem(item({ price: 0 }))).toContain("— үнэгүй");
    const noPrice = formatCatalogItem(item({ price: null, summary: null }));
    expect(noPrice).toBe(
      "- [Сургалт] Стресс удирдах сургалт (https://oyunsanaa.com/trainings/stress)"
    );
  });

  it("flattens multi-line summaries", () => {
    expect(
      formatCatalogItem(item({ summary: "Нэг\n\nхоёр" })).split("\n")
    ).toHaveLength(1);
  });
});

describe("boundPlatformCatalogContext", () => {
  it("returns nothing for an empty catalog", () => {
    expect(boundPlatformCatalogContext([])).toBe("");
  });

  it("includes the items and the no-invention rule", () => {
    const context = boundPlatformCatalogContext([item()]);
    expect(context).toContain("Стресс удирдах сургалт");
    expect(context).toContain("бүү зохио");
  });

  it("stays within budget and never cuts an item mid-line", () => {
    const many = Array.from({ length: 150 }, (_, index) =>
      item({ title: `Сургалт ${index}`, summary: "ө".repeat(400) })
    );
    const context = boundPlatformCatalogContext(many);
    expect(context.length).toBeLessThanOrEqual(
      PLATFORM_CATALOG_CONTEXT_MAX_CHARS
    );
    const lines = context.split("\n").filter((line) => line.startsWith("- ["));
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.length).toBeLessThanOrEqual(PLATFORM_CATALOG_MAX_ITEMS);
    for (const line of lines)
      expect(line.endsWith("/trainings/stress)")).toBe(true);
    expect(context).toContain(`өөр ${150 - lines.length} зүйл`);
  });
});
