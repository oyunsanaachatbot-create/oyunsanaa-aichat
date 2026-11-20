import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { AppShell } from "@/components/mind/app-shell";
import { CatalogLibrary } from "@/components/mind/catalog-library";
import { CONTENT_AUDIENCES, PACKAGE_AUDIENCES, PACKAGE_TOPICS } from "@/lib/content-audiences";
import { PROFESSIONAL_TAXONOMY } from "@/lib/taxonomy";
import {
  getCategoryContent,
  resolveRecommendationHref,
} from "@/lib/taxonomy/recommendations";

export const dynamic = "force-dynamic";
const ages = [
  ["CHILD", "Хүүхэд (эцэг эх сонгоно)"],
  ["ADOLESCENT", "Өсвөр үе"],
  ["ADULT", "Насанд хүрэгчид"],
  ["SENIOR", "Ахмад настан"],
] as const;
const kinds = [
  ["TRAINING", "Сургалт"],
  ["PROGRAM", "Хөтөлбөр"],
  ["TEST", "Сэтгэлийн боловсрол"],
] as const;

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const query = await searchParams;
  const scalar = (key: string) =>
    typeof query[key] === "string" ? (query[key] as string) : "";
  const code = scalar("direction"),
    subject = scalar("subject"),
    age = scalar("age"),
    kind = scalar("kind"),
    requestedPackage = scalar("package"),
    requestedTopic = scalar("topic");
  const direction = PROFESSIONAL_TAXONOMY.find((item) => item.code === code);
  const packageAudience = PACKAGE_AUDIENCES.find(value => value === requestedPackage);
  const topics = packageAudience ? PACKAGE_TOPICS[packageAudience] : [];
  const packageTopic = topics.includes(requestedTopic) ? requestedTopic : "";
  if (
    (code && !direction) ||
    (subject &&
      !direction?.subcategories.some((item) => item.code === subject)) ||
    (age && !ages.some(([value]) => value === age)) ||
    (kind && !kinds.some(([value]) => value === kind)) ||
    (requestedPackage && !packageAudience)
  )
    notFound();
  const groups = direction || packageAudience
    ? await getCategoryContent({
        categoryCode: code,
        subcategoryCode: subject,
        audience: age,
        packageAudience,
        packageTopic,
        kind,
        userId: session.user.id,
      })
    : [];
  const items = groups.flatMap((group) =>
    group.items.map((item) => ({
      ...item,
      href: resolveRecommendationHref(item),
      kindLabel: group.label,
      storageId: item.programId
        ? `program:${item.programId}`
        : item.externalKey,
    }))
  );
  const field =
    "min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm";
  const filterKey = [code, subject, age, kind, packageAudience, packageTopic].join(":");
  return (
    <AppShell title="Экосистем" width="5xl">
      <nav
        aria-label="Үндсэн чиглэл"
        className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4"
      >
        {PROFESSIONAL_TAXONOMY.map((item) => (
          <Link
            key={item.code}
            href={`/mind/explore?direction=${item.code}`}
            aria-current={item.code === code ? "page" : undefined}
            className={`flex min-h-16 items-center rounded-2xl border p-4 font-semibold text-sm ${item.code === code ? "border-blue-400 bg-blue-50 text-blue-900" : "border-slate-200 bg-white text-slate-700 hover:bg-sky-50"}`}
          >
            {item.name}
          </Link>
        ))}
      </nav>
      <nav aria-label="Багцууд" className="mb-6 flex flex-wrap gap-2">
        {PACKAGE_AUDIENCES.map(value => (
          <Link
            key={value}
            href={`/mind/explore?package=${value}`}
            aria-current={!code && packageAudience === value ? "page" : undefined}
            className={`rounded-xl border px-4 py-3 text-sm font-semibold ${packageAudience === value ? "border-blue-400 bg-blue-50 text-blue-900" : "border-slate-200 bg-white text-slate-700 hover:bg-sky-50"}`}
          >
            {CONTENT_AUDIENCES[value]}
          </Link>
        ))}
      </nav>
      {direction || packageAudience ? (
        <>
          <h2 className="mb-4 font-semibold text-lg">
            {direction?.name ?? (packageAudience && CONTENT_AUDIENCES[packageAudience])}
          </h2>
          <form
            key={filterKey}
            action="/mind/explore"
            aria-label={direction ? "Чиглэлийн шүүлтүүр" : "Багцын шүүлтүүр"}
            className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            <input type="hidden" name="direction" value={code} />
            {direction && <label className="space-y-1 text-sm">
              <span>Дэд ангилал</span>
              <select
                aria-label="Дэд ангилал"
                name="subject"
                defaultValue={subject}
                className={field}
              >
                <option value="">Бүх дэд ангилал</option>
                {direction.subcategories.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>}
            <label className="space-y-1 text-sm">
              <span>Насны бүлэг</span>
              <select
                aria-label="Насны бүлэг"
                name="age"
                defaultValue={age}
                className={field}
              >
                <option value="">Бүх нас</option>
                {ages.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span>Контентын төрөл</span>
              <select
                aria-label="Контентын төрөл"
                name="kind"
                defaultValue={kind}
                className={field}
              >
                <option value="">Бүх төрөл</option>
                {kinds.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span>Багц</span>
              <select
                aria-label="Багц"
                name="package"
                defaultValue={packageAudience}
                className={field}
                required={!direction}
              >
                {direction && <option value="">Бүх багц</option>}
                {PACKAGE_AUDIENCES.map((value) => (
                  <option key={value} value={value}>
                    {CONTENT_AUDIENCES[value]}
                  </option>
                ))}
              </select>
            </label>
            {topics.length > 0 && <label className="space-y-1 text-sm">
              <span>Багцын хэрэгцээ</span>
              <select aria-label="Багцын хэрэгцээ" name="topic" defaultValue={packageTopic} className={field}>
                <option value="">Бүх хэрэгцээ</option>
                {topics.map(value => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>}
            <button
              type="submit"
              className="min-h-11 self-end rounded-xl bg-blue-700 px-4 py-3 font-semibold text-sm text-white"
            >
              Шүүх
            </button>
          </form>
          <CatalogLibrary
            key={filterKey}
            items={items}
            emptyText="Сонгосон шүүлтүүрт тохирох нийтэлсэн контент одоогоор алга байна."
          />
        </>
      ) : (
        <p className="rounded-2xl bg-sky-50 p-5 text-slate-700 text-sm leading-6">
          Чиглэл эсвэл багц сонгож сургалт, хөтөлбөр, сэтгэлийн боловсролын агуулгыг үзээрэй.
        </p>
      )}
    </AppShell>
  );
}
