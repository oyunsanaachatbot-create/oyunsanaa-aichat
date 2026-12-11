import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { AssessmentParticipant } from "@/lib/assessment-bank/participant";

export default async function AssessmentsPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/assessments");
  }
  return (
    <main className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <h1 className="text-3xl font-bold">Үнэлгээ</h1>
      <AssessmentParticipant />
    </main>
  );
}
