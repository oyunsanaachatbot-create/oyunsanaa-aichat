import { oneLine, stemsOf } from "./platform-catalog-format";
import type { SpecializedPromptIntent } from "@/lib/ai/prompt-intent";

/**
 * Pure helpers for the "psychologists and their free times" block appended to
 * the chat system prompt. The queries live in platform-specialist-context.ts.
 */

export type SpecialistRow = {
  id: string;
  name: string | null;
  specialty: string | null;
  experienceYears: number | null;
  /** null when that session type is not offered. */
  onlinePrice: number | null;
  inPersonPrice: number | null;
};

export type SpecialistSlotRow = {
  professionalId: string;
  /** Mongolia wall-clock date, YYYY-MM-DD. */
  day: string;
  /** Mongolia wall-clock start time, HH:MM. */
  startTime: string;
  sessionType: string;
  locationName: string | null;
  district: string | null;
};

export const SPECIALIST_CONTEXT_MAX_CHARS = 3200;
export const SPECIALIST_MAX_PROFESSIONALS = 8;
export const SPECIALIST_MAX_DAYS_PER_PLACE = 3;
export const SPECIALIST_MAX_TIMES_PER_DAY = 5;

const SPECIALIST_PATTERN =
  /мэргэжилт|сэтгэл\s*зүйч|эмчилгээ\s*зүйч|(?:цаг|уулзалт)(?:ийг|ийн|ыг|ын|аа)?\s*(?:ав|захиал|товл)|зөвлөгөө\s*ав|сул\s*цаг|psycholog|therap|counsel|appointment/iu;

/** True only for turns that are about professionals or booking a session. */
export function wantsSpecialistContext({
  intent,
  userText,
}: {
  intent: SpecializedPromptIntent | null;
  userText: string;
}): boolean {
  return (
    intent === "specialist" ||
    intent === "onlinePsychologist" ||
    SPECIALIST_PATTERN.test(userText)
  );
}

const WEEKDAYS = ["Ня", "Да", "Мя", "Лх", "Пү", "Ба", "Бя"];

/** "2026-12-09" -> "12/09 (Лх)". Dates are wall-clock, so UTC math is safe. */
export function formatSlotDay(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  const weekday =
    WEEKDAYS[new Date(Date.UTC(year, month - 1, date)).getUTCDay()];
  return `${day.slice(5, 7)}/${day.slice(8, 10)} (${weekday})`;
}

function money(value: number): string {
  return value > 0 ? `${value.toLocaleString("en-US")}₮` : "үнэгүй";
}

function placeLabel(slot: SpecialistSlotRow): string {
  if (slot.sessionType === "ONLINE") return "Онлайн";
  const where = [slot.district, slot.locationName]
    .filter(Boolean)
    .map((part) => oneLine(String(part), 40))
    .join(", ");
  return where ? `Биечлэн (${where})` : "Биечлэн";
}

function formatSlotLines(slots: SpecialistSlotRow[]): string[] {
  // place -> day -> times, in the chronological order the query returns.
  const places = new Map<string, Map<string, string[]>>();
  for (const slot of slots) {
    const place = placeLabel(slot);
    const days = places.get(place) ?? new Map<string, string[]>();
    places.set(place, days);
    const times = days.get(slot.day) ?? [];
    days.set(slot.day, times);
    if (!times.includes(slot.startTime)) times.push(slot.startTime);
  }
  return [...places].map(([place, days]) => {
    const shown = [...days].slice(0, SPECIALIST_MAX_DAYS_PER_PLACE);
    const text = shown
      .map(([day, times]) => {
        const visible = times.slice(0, SPECIALIST_MAX_TIMES_PER_DAY);
        const extra = times.length - visible.length;
        return `${formatSlotDay(day)} ${visible.join(", ")}${extra > 0 ? ` (+${extra})` : ""}`;
      })
      .join("; ");
    const laterDays = days.size - shown.length;
    return `  ${place}: ${text}${laterDays > 0 ? `; дараагийн ${laterDays} өдөрт ч цаг бий` : ""}`;
  });
}

export function formatSpecialist(
  specialist: SpecialistRow,
  slots: SpecialistSlotRow[],
  bookingBaseUrl: string
): string {
  const about = [
    specialist.specialty ? oneLine(specialist.specialty, 60) : "",
    specialist.experienceYears ? `${specialist.experienceYears} жил` : "",
  ]
    .filter(Boolean)
    .join(", ");
  const prices = [
    specialist.onlinePrice === null
      ? ""
      : `Онлайн ${money(specialist.onlinePrice)}`,
    specialist.inPersonPrice === null
      ? ""
      : `Биечлэн ${money(specialist.inPersonPrice)}`,
  ]
    .filter(Boolean)
    .join(", ");
  const head = [
    oneLine(specialist.name || "Мэргэжилтэн", 60),
    about,
    prices,
    `${bookingBaseUrl}/book?professional=${specialist.id}`,
  ]
    .filter(Boolean)
    .join(" — ");
  const slotLines =
    slots.length > 0
      ? formatSlotLines(slots)
      : ["  Ойрын 14 хоногт нээлттэй сул цаг алга."];
  return [`- ${head}`, ...slotLines].join("\n");
}

/**
 * Professionals the user named (by name or specialty) come first, then those
 * with the earliest free time, then those with no free time.
 */
export function rankSpecialists(
  specialists: SpecialistRow[],
  slots: SpecialistSlotRow[],
  userText: string
): SpecialistRow[] {
  const queryStems = stemsOf(userText);
  const firstSlot = new Map<string, string>();
  for (const slot of slots) {
    const key = `${slot.day} ${slot.startTime}`;
    const current = firstSlot.get(slot.professionalId);
    if (!current || key < current) firstSlot.set(slot.professionalId, key);
  }
  const scored = specialists.map((specialist, index) => {
    let score = 0;
    const nameStems = stemsOf(specialist.name ?? "");
    const specialtyStems = stemsOf(specialist.specialty ?? "");
    for (const stem of queryStems) {
      if (nameStems.has(stem)) score += 3;
      else if (specialtyStems.has(stem)) score += 1;
    }
    return {
      first: firstSlot.get(specialist.id) ?? "9999",
      index,
      score,
      specialist,
    };
  });
  scored.sort(
    (a, b) =>
      b.score - a.score || a.first.localeCompare(b.first) || a.index - b.index
  );
  return scored.map((entry) => entry.specialist);
}

const INSTRUCTIONS = `

Заавар:
- Мэргэжилтэн, үнэ, сул цагийн талаар зөвхөн дээрх жагсаалтаас яг байгаагаар нь хэл. Жагсаалтад байхгүй нэр, үнэ, цагийг бүү зохио.
- Цагууд Улаанбаатарын цагаар. Сул цаг хурдан өөрчлөгддөг тул эцсийн боломжийг "Цаг захиалах" хуудас дээр баталгаажуулна гэдгийг хэл.
- Чи цаг захиалж, баталгаажуулж чадахгүй. Хэрэглэгч холбоосоор орж өөрөө захиална; холбоосыг markdown хэлбэрээр ([Цаг захиалах](холбоос)) өг.
- Хэрэглэгчийн өмнөөс мэргэжилтэн сонгохгүй. Боломжуудыг төвийг сахисан байдлаар танилцуулж, сонголтыг хэрэглэгчид үлдээ.
- Хэрэглэгч мэргэжилтэн, цагийн талаар асуугаагүй бол энэ жагсаалтыг бүү дурд.
`;

/**
 * Builds the bounded prompt block. A professional is included whole or not
 * at all, so a name is never shown with half of its times.
 */
export function boundSpecialistContext({
  bookingBaseUrl,
  nowLabel,
  slots,
  specialists,
}: {
  bookingBaseUrl: string;
  /** Current Ulaanbaatar date and time, so "tomorrow" can be resolved. */
  nowLabel: string;
  slots: SpecialistSlotRow[];
  specialists: SpecialistRow[];
}): string {
  if (specialists.length === 0) return "";
  const header = `\n\n[МЭРГЭЖИЛТНҮҮД БА СУЛ ЦАГ — БОДИТ ЖАГСААЛТ. Одоо Улаанбаатарт: ${nowLabel}]\n`;
  const reserve = 70;
  const budget =
    SPECIALIST_CONTEXT_MAX_CHARS -
    header.length -
    INSTRUCTIONS.length -
    reserve;
  const slotsById = new Map<string, SpecialistSlotRow[]>();
  for (const slot of slots) {
    const list = slotsById.get(slot.professionalId) ?? [];
    slotsById.set(slot.professionalId, list);
    list.push(slot);
  }
  const blocks: string[] = [];
  let used = 0;
  for (const specialist of specialists.slice(0, SPECIALIST_MAX_PROFESSIONALS)) {
    const block = formatSpecialist(
      specialist,
      slotsById.get(specialist.id) ?? [],
      bookingBaseUrl
    );
    if (used + block.length + 1 > budget) break;
    blocks.push(block);
    used += block.length + 1;
  }
  if (blocks.length === 0) return "";
  const omitted = specialists.length - blocks.length;
  const more =
    omitted > 0
      ? `\n(Өөр ${omitted} мэргэжилтэн бий: ${bookingBaseUrl}/book)`
      : "";
  return `${header}${blocks.join("\n")}${more}${INSTRUCTIONS}`;
}
