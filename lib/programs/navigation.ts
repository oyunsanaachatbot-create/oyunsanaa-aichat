import type { ProgramDefinition } from "./definition";

export const learningSections = {
  PROGRAM: { title: "Хөтөлбөр", href: "/mind/programs/active", result: "Хөтөлбөрийн үр дүн" },
  TRAINING: { title: "Сургалт", href: "/mind/training", result: "Сургалтын үр дүн" },
  EMOTIONAL_EDUCATION: { title: "Сэтгэлийн боловсрол", href: "/mind/emotional-education", result: "Сэтгэлийн боловсролын үр дүн" },
  ORGANIZATION_PROGRAM: { title: "Байгууллагын хөтөлбөр", href: "/mind/organization", result: "Байгууллагын хөтөлбөрийн үр дүн" },
} satisfies Record<ProgramDefinition["contentType"], { title: string; href: string; result: string }>;

export function archiveHref(type: ProgramDefinition["contentType"]) {
  return type === "ORGANIZATION_PROGRAM" ? "/mind/organization" : `/mind/programs/archive?type=${type}`;
}
