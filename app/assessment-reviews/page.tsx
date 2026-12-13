import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { getUserRoleById } from "@/lib/db/queries";
import { SpecialistReview } from "@/lib/assessment-bank/reviews";

export default async function ReviewPage(){
  const session=await auth();
  if(!session?.user)redirect("/login");
  if(await getUserRoleById(session.user.id)!=="PSYCHOLOGIST")redirect("/assessments");
  return <main className="mx-auto max-w-4xl space-y-4"><h1 className="text-2xl font-bold">Шалгуурт үнэлэх хүсэлт</h1><SpecialistReview/></main>;
}
