import { describe, expect, it } from "vitest";
import {
  boundSpecialistContext,
  formatSlotDay,
  formatSpecialist,
  rankSpecialists,
  SPECIALIST_CONTEXT_MAX_CHARS,
  SPECIALIST_MAX_PROFESSIONALS,
  type SpecialistRow,
  type SpecialistSlotRow,
  wantsSpecialistContext,
} from "./platform-specialist-format";

const BASE = "https://oyunsanaa.com";

const specialist = (overrides: Partial<SpecialistRow> = {}): SpecialistRow => ({
  id: "a1",
  name: "Б. Сараа",
  specialty: "Сэтгэл зүйч",
  experienceYears: 8,
  onlinePrice: 60_000,
  inPersonPrice: 80_000,
  ...overrides,
});

const slot = (
  overrides: Partial<SpecialistSlotRow> = {}
): SpecialistSlotRow => ({
  professionalId: "a1",
  day: "2026-12-09",
  startTime: "10:00",
  sessionType: "ONLINE",
  locationName: null,
  district: null,
  ...overrides,
});

describe("wantsSpecialistContext", () => {
  it("stays off for ordinary conversation", () => {
    for (const userText of [
      "Сайн уу, өнөөдөр ядарч байна",
      "Маргааш ажлын уулзалттай, сандарч байна",
      "Ямар сургалт байгаа вэ?",
    ]) {
      expect(wantsSpecialistContext({ intent: null, userText })).toBe(false);
    }
  });

  it("turns on for professional and booking questions", () => {
    for (const userText of [
      "Ямар сэтгэл зүйч байгаа вэ?",
      "Маргааш цаг авч болох уу",
      "Мэргэжилтэнтэй уулзмаар байна",
      "Сул цаг байна уу",
    ]) {
      expect(wantsSpecialistContext({ intent: null, userText })).toBe(true);
    }
  });

  it("follows the specialist intents on short follow-ups", () => {
    expect(
      wantsSpecialistContext({ intent: "specialist", userText: "тэгвэл хэзээ" })
    ).toBe(true);
    expect(
      wantsSpecialistContext({ intent: "programs", userText: "тэгвэл хэзээ" })
    ).toBe(false);
  });
});

describe("formatSlotDay", () => {
  it("adds the Mongolian weekday", () => {
    expect(formatSlotDay("2026-12-09")).toBe("12/09 (Лх)");
    expect(formatSlotDay("2026-12-13")).toBe("12/13 (Ня)");
  });
});

describe("formatSpecialist", () => {
  it("shows profile, prices, booking link and times grouped by place", () => {
    expect(
      formatSpecialist(
        specialist(),
        [
          slot(),
          slot({ startTime: "14:00" }),
          slot({ day: "2026-12-10", startTime: "09:00" }),
          slot({
            day: "2026-12-11",
            startTime: "15:00",
            sessionType: "IN_PERSON",
            locationName: "Төв оффис",
            district: "Сүхбаатар",
          }),
        ],
        BASE
      )
    ).toBe(
      [
        "- Б. Сараа — Сэтгэл зүйч, 8 жил — Онлайн 60,000₮, Биечлэн 80,000₮ — https://oyunsanaa.com/book?professional=a1",
        "  Онлайн: 12/09 (Лх) 10:00, 14:00; 12/10 (Пү) 09:00",
        "  Биечлэн (Сүхбаатар, Төв оффис): 12/11 (Ба) 15:00",
      ].join("\n")
    );
  });

  it("omits session types that are not offered and says when nothing is free", () => {
    const text = formatSpecialist(
      specialist({ inPersonPrice: null, experienceYears: null }),
      [],
      BASE
    );
    expect(text).not.toContain("Биечлэн");
    expect(text).toContain("сул цаг алга");
  });

  it("caps long days and long ranges without dropping the fact they exist", () => {
    const many = ["09", "10", "11", "12", "13", "14", "15"].map((hour) =>
      slot({ startTime: `${hour}:00` })
    );
    const days = ["10", "11", "12", "13"].map((day) =>
      slot({ day: `2026-12-${day}` })
    );
    const text = formatSpecialist(specialist(), [...many, ...days], BASE);
    expect(text).toContain("13:00 (+2)");
    expect(text).not.toContain("12/12");
    expect(text).toContain("дараагийн 2 өдөрт ч цаг бий");
  });
});

describe("rankSpecialists", () => {
  const people = [
    specialist({ id: "none", name: "Д. Болд" }),
    specialist({ id: "late", name: "Г. Нараа" }),
    specialist({ id: "early", name: "Б. Сараа" }),
  ];
  const slots = [
    slot({ professionalId: "late", day: "2026-12-12" }),
    slot({ professionalId: "early", day: "2026-12-09" }),
  ];

  it("orders by earliest free time, with no-slot professionals last", () => {
    expect(
      rankSpecialists(people, slots, "сул цаг").map((entry) => entry.id)
    ).toEqual(["early", "late", "none"]);
  });

  it("puts a professional the user named first", () => {
    expect(
      rankSpecialists(people, slots, "Болд багшийн цаг").map(
        (entry) => entry.id
      )
    ).toEqual(["none", "early", "late"]);
  });
});

describe("boundSpecialistContext", () => {
  it("returns nothing when there are no professionals", () => {
    expect(
      boundSpecialistContext({
        bookingBaseUrl: BASE,
        nowLabel: "2026-12-08 12:00",
        slots: [],
        specialists: [],
      })
    ).toBe("");
  });

  it("includes the current time and the booking rules", () => {
    const context = boundSpecialistContext({
      bookingBaseUrl: BASE,
      nowLabel: "2026-12-08 12:00",
      slots: [slot()],
      specialists: [specialist()],
    });
    expect(context).toContain("Одоо Улаанбаатарт: 2026-12-08 12:00");
    expect(context).toContain("Б. Сараа");
    expect(context).toContain("бүү зохио");
    expect(context).toContain("захиалж, баталгаажуулж чадахгүй");
  });

  it("stays within budget and keeps each professional whole", () => {
    const specialists = Array.from({ length: 40 }, (_, index) =>
      specialist({ id: `p${index}`, name: `Мэргэжилтэн ${index}` })
    );
    const slots = specialists.flatMap((person) =>
      ["09", "10", "11"].flatMap((day) =>
        ["09:00", "10:00", "11:00", "12:00"].map((startTime) =>
          slot({ professionalId: person.id, day: `2026-12-${day}`, startTime })
        )
      )
    );
    const context = boundSpecialistContext({
      bookingBaseUrl: BASE,
      nowLabel: "2026-12-08 12:00",
      slots,
      specialists,
    });
    expect(context.length).toBeLessThanOrEqual(SPECIALIST_CONTEXT_MAX_CHARS);
    const heads = context
      .split("\n")
      .filter((line) => line.startsWith("- Мэргэжилтэн "));
    expect(heads.length).toBeGreaterThan(0);
    expect(heads.length).toBeLessThanOrEqual(SPECIALIST_MAX_PROFESSIONALS);
    // Every listed professional is followed by their own slot line.
    expect(context.match(/^ {2}Онлайн: /gmu)?.length).toBe(heads.length);
    expect(context).toContain(`Өөр ${40 - heads.length} мэргэжилтэн бий`);
  });
});
