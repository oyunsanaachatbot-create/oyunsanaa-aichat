import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { ConclusionParticipant } from "@/lib/conclusion-bank/participant";

export default async function ConclusionsPage({searchParams}:{searchParams:Promise<{id?:string;version?:string;source?:string}>}){
  const session=await auth();
  if(!session?.user?.id)redirect("/login?callbackUrl=/conclusions");
  const params=await searchParams;
  return <main className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6"><h1 className="text-3xl font-bold">Дүгнэлт</h1>
    <ConclusionParticipant initialId={typeof params.id==="string"?params.id:undefined}
      initialVersion={typeof params.version==="string"?params.version:undefined} initialSource={typeof params.source==="string"?params.source:undefined}/>
  </main>;
}
