import type { SpecializedPromptIntent } from "@/lib/ai/prompt-intent";

/**
 * Pure helpers for the live platform catalog block that is appended to the
 * chat system prompt. Kept free of database imports so they can be unit
 * tested; the query lives in platform-catalog-context.ts.
 */

export const PLATFORM_CATALOG_KINDS = [
  "PROGRAM",
  "TRAINING",
  "TEST",
  "RESEARCH",
  "ARTICLE",
  "SPECIALIST",
  "SERVICE",
] as const;
export type PlatformCatalogKind = (typeof PLATFORM_CATALOG_KINDS)[number];

export type PlatformCatalogItem = {
  kind: string;
  title: string;
  summary: string | null;
  /** Already resolved to a usable link (in-app path or absolute URL). */
  href: string;
  /** null when the item has no priced program behind it. */
  price: number | null;
};

export const PLATFORM_CATALOG_CONTEXT_MAX_CHARS = 3000;
export const PLATFORM_CATALOG_MAX_ITEMS = 25;
const SUMMARY_MAX_CHARS = 110;
// Room kept for the trailing "N more items exist" note.
const OMITTED_NOTE_RESERVE = 70;

const KIND_LABELS: Record<PlatformCatalogKind, string> = {
  PROGRAM: "Хөтөлбөр",
  TRAINING: "Сургалт",
  TEST: "Тест",
  RESEARCH: "Судалгаа",
  ARTICLE: "Нийтлэл",
  SPECIALIST: "Мэргэжилтэн",
  SERVICE: "Үйлчилгээ",
};

const INTENT_KINDS: Partial<
  Record<SpecializedPromptIntent, PlatformCatalogKind[]>
> = {
  programs: ["PROGRAM", "TRAINING"],
  tests: ["TEST"],
  specialist: ["SPECIALIST", "SERVICE"],
  onlinePsychologist: ["SPECIALIST", "SERVICE"],
};

const KIND_PATTERNS: [RegExp, PlatformCatalogKind[]][] = [
  [
    /хөтөлбөр|сургалт|курс|хичээл|вебинар|семинар|лекц|program|training|course/iu,
    ["PROGRAM", "TRAINING"],
  ],
  [/үнэлгээ|тест|тэст|сорил|асуумж|test/iu, ["TEST"]],
  [/судалгаа|research/iu, ["RESEARCH"]],
  [/нийтлэл|article/iu, ["ARTICLE"]],
  [
    /мэргэжилт|сэтгэл\s*зүйч|зөвлөгөө\s*ав|үйлчилгээ|specialist|psycholog/iu,
    ["SPECIALIST", "SERVICE"],
  ],
];

// "What do you offer?" style questions that name no specific content kind.
const GENERAL_OFFERING_PATTERN =
  /юу\s*(?:санал\s*болго|байдаг|байна\s*вэ|хийж\s*болох)|ямар\s*(?:боломж|контент|зүйлс?)\s*(?:байдаг|байна)|платформ(?:ын|д|оос)?|оюунсанаа(?:гийн|д)\s*(?:юу|ямар)|what\s+do\s+you\s+offer/iu;

/**
 * Decides which catalog kinds the current turn needs. Returns an empty list
 * for ordinary conversation so no query runs and no tokens are spent.
 */
export function requestedCatalogKinds({
  intent,
  userText,
}: {
  intent: SpecializedPromptIntent | null;
  userText: string;
}): PlatformCatalogKind[] {
  const kinds = new Set<PlatformCatalogKind>(
    intent ? (INTENT_KINDS[intent] ?? []) : []
  );
  for (const [pattern, patternKinds] of KIND_PATTERNS) {
    if (pattern.test(userText)) {
      for (const kind of patternKinds) kinds.add(kind);
    }
  }
  if (kinds.size === 0 && GENERAL_OFFERING_PATTERN.test(userText)) {
    return [...PLATFORM_CATALOG_KINDS];
  }
  return PLATFORM_CATALOG_KINDS.filter((kind) => kinds.has(kind));
}

const WORD_SPLIT = /[^\p{L}\p{N}]+/u;
const STEM_LENGTH = 5;

/** Mongolian is suffix-heavy, so compare word stems instead of whole words. */
export function stemsOf(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .normalize("NFC")
      .split(WORD_SPLIT)
      .filter((word) => word.length >= 4)
      .map((word) => word.slice(0, STEM_LENGTH))
  );
}

/**
 * Puts the items that share words with the user's message first. Order among
 * equally relevant items is preserved (the query returns newest first).
 */
export function rankCatalogItems<T extends PlatformCatalogItem>(
  items: T[],
  userText: string
): T[] {
  const queryStems = stemsOf(userText);
  if (queryStems.size === 0) return items;
  const scored = items.map((item, index) => {
    const titleStems = stemsOf(item.title);
    const summaryStems = stemsOf(item.summary ?? "");
    let score = 0;
    for (const stem of queryStems) {
      if (titleStems.has(stem)) score += 2;
      else if (summaryStems.has(stem)) score += 1;
    }
    return { index, item, score };
  });
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.map((entry) => entry.item);
}

export function oneLine(value: string, max: number): string {
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function formatPrice(price: number | null): string {
  if (price === null) return "";
  return price > 0 ? ` — ${price.toLocaleString("en-US")}₮` : " — үнэгүй";
}

export function formatCatalogItem(item: PlatformCatalogItem): string {
  const label = KIND_LABELS[item.kind as PlatformCatalogKind] ?? item.kind;
  const summary = item.summary
    ? ` — ${oneLine(item.summary, SUMMARY_MAX_CHARS)}`
    : "";
  return `- [${label}] ${oneLine(item.title, 120)}${formatPrice(item.price)}${summary} (${item.href})`;
}

const HEADER =
  "\n\n[ОЮУНСАНАА ПЛАТФОРМД ОДОО НИЙТЛЭГДСЭН КОНТЕНТ — БОДИТ ЖАГСААЛТ]\n";
const INSTRUCTIONS = `

Заавар:
- Хэрэглэгч платформын хөтөлбөр, сургалт, тест, нийтлэл, үйлчилгээний талаар асуувал зөвхөн дээрх жагсаалтаас нэр, үнэ, холбоосыг яг байгаагаар нь ашигла.
- Жагсаалтад байхгүй нэр, үнэ, хугацаа, холбоосыг бүү зохио. Тохирох зүйл байхгүй бол одоогоор байхгүй гэдгийг шууд хэл.
- Хэрэглэгчийн хэрэгцээнд тохирох 1–3 зүйлийг товч шалтгаантай нь санал болго; бүх жагсаалтыг бүү хуул.
- Холбоосыг markdown хэлбэрээр ([нэр](холбоос)) өг.
`;

/**
 * Builds the bounded prompt block. Items are dropped whole (never cut
 * mid-line) once the character budget or the item cap is reached.
 */
export function boundPlatformCatalogContext(
  items: PlatformCatalogItem[]
): string {
  if (items.length === 0) return "";
  const budget =
    PLATFORM_CATALOG_CONTEXT_MAX_CHARS -
    HEADER.length -
    INSTRUCTIONS.length -
    OMITTED_NOTE_RESERVE;
  const lines: string[] = [];
  let used = 0;
  for (const item of items.slice(0, PLATFORM_CATALOG_MAX_ITEMS)) {
    const line = formatCatalogItem(item);
    if (used + line.length + 1 > budget) break;
    lines.push(line);
    used += line.length + 1;
  }
  if (lines.length === 0) return "";
  const omitted = items.length - lines.length;
  const more =
    omitted > 0
      ? `\n(Жагсаалтад багтаагүй өөр ${omitted} зүйл платформд бий.)`
      : "";
  return `${HEADER}${lines.join("\n")}${more}${INSTRUCTIONS}`;
}
