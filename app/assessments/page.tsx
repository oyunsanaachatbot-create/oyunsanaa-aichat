import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { AppShell } from "@/components/mind/app-shell";
import { AssessmentParticipant } from "@/lib/assessment-bank/participant";

export default async function AssessmentsPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/assessments");
  }
  return (
    <AppShell title="Танин мэдэх, үнэлгээ" width="5xl">
      <div className="space-y-5">
        <nav
          aria-label="Үнэлгээний хэсгүүд"
          className="flex flex-wrap gap-x-5 gap-y-3 text-sm font-medium"
        >
          <Link className="underline" href="/mind/balance">
            Өөрийн үнэлгээ
          </Link>
          <a className="underline" href="#catalog">
            Найман чиглэлийн үнэлгээ
          </a>
          <Link className="underline" href="/mind/relations/tests">
            Танин мэдэх тестүүд
          </Link>
          <a className="underline" href="#history">
            Миний үнэлгээ, дүгнэлтүүд
          </a>
        </nav>
        <Link
          className="inline-block text-sm underline"
          href="/mind/emotional-education"
        >
          Сэтгэлийн боловсролын сэдвүүд
        </Link>
        <AssessmentParticipant />
      </div>
    </AppShell>
  );
}
