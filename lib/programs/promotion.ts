import { z } from "zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
});

export const programPromotionSchema = z.object({
  price: z.number().int().positive().max(1_000_000_000),
  startsOn: date,
  endsOn: date,
}).strict().refine(promotion => promotion.startsOn <= promotion.endsOn, {
  message: "Урамшууллын дуусах өдөр эхлэх өдрөөс өмнө байна.",
  path: ["endsOn"],
});

export type ProgramPromotion = z.infer<typeof programPromotionSchema>;

export function publishedProgramPrice(fallback: number, stored: unknown) {
  return typeof stored === "number" && Number.isSafeInteger(stored) && stored >= 0 && stored <= 1_000_000_000
    ? stored
    : fallback;
}

export function programSalePrice(basePrice: number, promotion: unknown, now = new Date()) {
  const parsed = programPromotionSchema.safeParse(promotion);
  if (!parsed.success || parsed.data.price >= basePrice) return basePrice;
  const { startsOn, endsOn, price } = parsed.data;
  const start = Date.parse(`${startsOn}T00:00:00+08:00`);
  const end = Date.parse(`${endsOn}T00:00:00+08:00`) + 86_400_000;
  return now.getTime() >= start && now.getTime() < end ? price : basePrice;
}
