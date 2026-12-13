import { readApprovedCompetencies } from "@/lib/competencies/catalog";

const CURSOR = /^[A-Z][A-Z0-9-]{1,63}$/;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const after = params.get("after") ?? "";
  if (after && !CURSOR.test(after)) {
    return Response.json({ error: "Invalid cursor" }, { status: 400 });
  }
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(params.get("limit") ?? "", 10) || 50)
  );
  try {
    const page = await readApprovedCompetencies({ after, limit });
    return Response.json(page, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json(
      { error: "Competency catalog unavailable" },
      { status: 503 }
    );
  }
}
