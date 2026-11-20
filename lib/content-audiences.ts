/** Demographic targeting is separate from a subject TAG and from account/payment roles. */
export const CONTENT_AUDIENCES = {
  ALL_AGES: "Бүх насныханд", CHILD: "Хүүхэд", ADOLESCENT: "Өсвөр үе",
  ADULT: "Насанд хүрэгчид", SENIOR: "Ахмад настан",
  ORGANIZATION: "Байгууллага", CLASS: "Анги, хамт олон",
  SPORTS: "Спортын баг, тамирчид", FAMILY: "Гэр бүл",
} as const;
export const CONTENT_AUDIENCE_CODES = ["ALL_AGES", "CHILD", "ADOLESCENT", "ADULT", "SENIOR", "ORGANIZATION", "CLASS", "SPORTS", "FAMILY"] as const;
export type ContentAudience = (typeof CONTENT_AUDIENCE_CODES)[number];
export const AGE_AUDIENCES = ["CHILD", "ADOLESCENT", "ADULT", "SENIOR"] as const;
export const PACKAGE_AUDIENCES = ["ORGANIZATION", "CLASS", "SPORTS", "FAMILY"] as const;
export type PackageAudience = (typeof PACKAGE_AUDIENCES)[number];
export const PACKAGE_TOPICS: Record<PackageAudience, readonly string[]> = {
  ORGANIZATION: [
    "Сэтгэл зүй, сайн сайхан байдал",
    "Эрүүл мэнд, урьдчилан сэргийлэлт",
    "Удирдлага, манлайлал",
    "Хүний нөөц, ажилтны хөгжил",
    "Харилцаа, багийн ажиллагаа",
    "Ажлын орчин, хөдөлмөрийн аюулгүй байдал",
    "Санхүү, эдийн засаг",
    "Хууль, эрх зүй",
    "Байгууллагын хөгжил, зөвлөх үйлчилгээ",
    "Технологи, дижитал хөгжил",
    "Хамтын үйл ажиллагаа, арга хэмжээ",
    "Бусад хэрэгцээ"
  ],
  CLASS: [
    "Сэтгэл зүй, өөрийгөө таних",
    "Найз нөхөд, ангийн харилцаа",
    "Эрүүл мэнд, зөв дадал",
    "Суралцах, ур чадвар",
    "Аюулгүй байдал, хүүхдийн эрх",
    "Багш, эцэг эхийн хамтын оролцоо",
    "Тоглоом, хамтын үйл ажиллагаа",
    "Спорт, хөдөлгөөн",
    "Урлаг, бүтээлч үйл ажиллагаа",
    "Дугуйлан, клуб",
    "Аялал, танин мэдэхүй",
    "Тусгай уулзалт, өдөрлөг"
  ],
  SPORTS: [
    "Спортын сэтгэл зүй",
    "Эрүүл мэнд, урьдчилан сэргийлэлт",
    "Спортын хооллолт",
    "Биеийн бэлтгэл, гүйцэтгэл",
    "Гэмтэл, сэргээн засах",
    "Нойр, амралт, сэргэлт",
    "Багийн харилцаа, уур амьсгал",
    "Дасгалжуулагч, манлайлал",
    "Спортын боловсрол, хөгжил",
    "Санхүү, эрх зүй",
    "Багийн үйл ажиллагаа, арга хэмжээ",
    "Бусад хэрэгцээ"
  ],
  FAMILY: [
    "Гэр бүлийн харилцаа, уур амьсгал",
    "Эцэг эх, хүүхдийн харилцаа",
    "Хосын харилцаа",
    "Сэтгэл зүй, сэтгэл санааны дэмжлэг",
    "Эрүүл мэнд, урьдчилан сэргийлэлт",
    "Гэр бүлийн санхүү",
    "Хүүхдийн хөгжил, боловсрол",
    "Эрүүл амьдралын хэв маяг",
    "Аюулгүй байдал, эрх зүй",
    "Дижитал хэрэглээ",
    "Хамтын цаг, амралт, үйл ажиллагаа",
    "Амьдралын өөрчлөлт, дэмжлэг"
  ]
};
export function readContentAudiences(value: unknown): ContentAudience[] {
  return Array.isArray(value) ? [...new Set(value.filter((code): code is ContentAudience => typeof code === "string" && Object.prototype.hasOwnProperty.call(CONTENT_AUDIENCES, code)))] : [];
}
export function toggleContentAudience(values: string[], code: string, checked: boolean): ContentAudience[] {
  let next = values.filter(value => value !== code);
  if (checked) {
    if (code === "ALL_AGES") next = next.filter(value => !(AGE_AUDIENCES as readonly string[]).includes(value));
    if ((AGE_AUDIENCES as readonly string[]).includes(code)) next = next.filter(value => value !== "ALL_AGES");
    next.push(code);
  }
  return readContentAudiences(next);
}
export function contentAudienceMatches(values: string[], selected: string): boolean {
  if (!selected) return true;
  if (selected === "ALL_AGES" || selected === "INDIVIDUAL") return values.some(value => value === "INDIVIDUAL" || value === "ALL_AGES" || (AGE_AUDIENCES as readonly string[]).includes(value));
  if ((AGE_AUDIENCES as readonly string[]).includes(selected)) return values.includes(selected) || values.includes("ALL_AGES");
  return values.includes(selected);
}

export function contentHasOnlyPackages(values: string[] | undefined) {
  return Boolean(values?.length && values.every(code => (PACKAGE_AUDIENCES as readonly string[]).includes(code)));
}
