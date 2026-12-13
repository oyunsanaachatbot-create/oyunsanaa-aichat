import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { AppShell } from "@/components/mind/app-shell";
import {
  getActiveIndividualProgramIds,
  getPublishedPrograms,
} from "@/lib/db/queries";

export default async function PracticePage() {
  const session = await auth();
  if (!session?.user?.id)
    redirect("/login?callbackUrl=/mind/emotional-education/practice");

  const [activeIds, programs] = await Promise.all([
    getActiveIndividualProgramIds(session.user.id),
    getPublishedPrograms("PROGRAM"),
  ]);
  const active = programs.filter((program) => activeIds.includes(program.id));

  return (
    <AppShell title="Сэтгэлийн боловсрол" backHref="/" width="4xl">
      <section className="rounded-xl border bg-white p-4 text-slate-900 sm:p-6">
        <h2 className="text-lg font-semibold">Хэрэгжүүлж буй хөтөлбөрүүд</h2>
        {active.length ? (
          <ul className="mt-2 divide-y">
            {active.map((program) => (
              <li key={program.id}>
                <Link
                  className="flex items-center justify-between gap-3 py-3 text-sm hover:underline"
                  href={`/mind/programs/${program.slug}`}
                >
                  {program.definition.title}
                  <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-slate-600">
            Хэрэгжүүлж буй нийтлэгдсэн хөтөлбөр алга.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-3 text-sm">
          <Link className="underline" href="/mind/programs/active">
            Хөтөлбөр сонгох
          </Link>
          <Link className="underline" href="/mind/programs/archive">
            Дууссан хөтөлбөр, үр дүн
          </Link>
        </div>
      </section>
    </AppShell>
  );
}
