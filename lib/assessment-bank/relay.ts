import "server-only";

const SESSION_COOKIE = /^(?:__Secure-)?(?:authjs|oyunsanaa)\.session-token(?:\.\d+)?$/;
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);
const PATHS = new Set(["/api/assessment-catalog", "/api/assessments", "/api/baseline", "/api/assessment-reviews", "/api/conclusions", "/api/knowledge-references", "/api/practices"]);

function unavailable() {
  return Response.json({ error: "Үнэлгээний сан түр боломжгүй байна." }, { status: 503 });
}

export async function relay(request: Request) {
  try {
    const origin = new URL(process.env.MARKETING_URL ?? "https://oyunsanaa.com");
    if (origin.username || origin.password || (origin.protocol !== "https:" &&
        !(origin.protocol === "http:" && LOOPBACK.has(origin.hostname)))) {
      return unavailable();
    }
    const requested = new URL(request.url);
    if (!PATHS.has(requested.pathname)) return unavailable();
    const target = new URL(requested.pathname, origin);
    target.search = requested.search;
    const headers = new Headers();
    const cookies = (request.headers.get("cookie") ?? "").split(";").map(value => value.trim())
      .filter(value => SESSION_COOKIE.test(value.split("=")[0]));
    if (cookies.length) headers.set("cookie", cookies.join("; "));
    const input: RequestInit = { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000), headers };
    if (request.method === "POST") {
      if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
        return Response.json({ error: "JSON хүсэлт шаардлагатай." }, { status: 415 });
      }
      const reader = request.body?.getReader();
      if (!reader) return Response.json({ error: "JSON хүсэлт шаардлагатай." }, { status: 400 });
      const chunks: Uint8Array[] = [];
      let length = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          length += value.byteLength;
          if (length > 512_000) {
            await reader.cancel();
            return Response.json({ error: "Хүсэлт хэт том байна." }, { status: 413 });
          }
          chunks.push(value);
        }
      } finally {
        reader.releaseLock();
      }
      input.method = "POST";
      input.body = Buffer.concat(chunks, length);
      headers.set("content-type", "application/json");
    }
    const response = await fetch(target, input);
    return new Response(response.body, { status: response.status, headers: {
      "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store",
      ...(response.headers.get("Content-Disposition") ? { "Content-Disposition": response.headers.get("Content-Disposition")! } : {}),
    } });
  } catch {
    return unavailable();
  }
}
