const WORKNET =
  "https://openapi.work.go.kr/opi/opi/opia/wantedApi.do";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" },
  });
}

function decodeXml(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
}

function tag(xml: string, names: string[]) {
  for (const name of names) {
    const m = xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, "i"));
    if (m) return decodeXml(m[1]);
  }
  return "";
}

function parseWanted(xml: string) {
  const blocks = xml.match(/<wanted\b[\s\S]*?<\/wanted>/gi) || [];
  return blocks.map((block, i) => {
    const id = tag(block, ["wantedAuthNo", "wantedauthno"]) || `job-${i + 1}`;
    const title = tag(block, ["empWantedTitle", "wantedTitle", "title"]);
    const org = tag(block, ["coNm", "company", "corpNm"]);
    const region = tag(block, ["workRegion", "region", "workArea"]);
    const deadline = tag(block, ["closeDt", "wantedCloseDt", "closeDate"]);
    return {
      id,
      title: title || "(제목 없음)",
      org: org || "(기관 없음)",
      region: region || "",
      deadline: deadline || "",
      link: id.startsWith("job-")
        ? "https://www.work24.go.kr/"
        : `https://www.work24.go.kr/wk/a/b/1500/retriveDtlWantedMain.do?wantedAuthNo=${encodeURIComponent(id)}`,
    };
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "GET") return json(405, { error: "GET만 지원합니다." });

  const key = Deno.env.get("WORKNET_API_KEY")?.trim() || "";
  if (!key) {
    return json(503, {
      error:
        "WORKNET_API_KEY가 없습니다. Supabase Dashboard → Edge Functions → Secrets에 워크넷 OpenAPI 인증키를 넣으세요.",
      jobs: [],
      source: "워크넷 미연결",
    });
  }

  const params = new URLSearchParams({
    authKey: key,
    callTp: "L",
    returnType: "XML",
    startPage: "1",
    display: "10",
    keyword: "행정",
  });

  try {
    const res = await fetch(`${WORKNET}?${params.toString()}`);
    const xml = await res.text();
    const code = tag(xml, ["messageCd", "messagecd"]);
    if (code && code !== "000" && code !== "200") {
      const message = tag(xml, ["message", "messageCn"]) || `워크넷 오류 코드 ${code}`;
      return json(502, { error: message, jobs: [], source: "워크넷 OpenAPI" });
    }
    const jobs = parseWanted(xml);
    return json(200, {
      jobs,
      source: jobs.length
        ? "워크넷 OpenAPI · keyword=행정 (키워드 미적용 시 최신 공고)"
        : "워크넷 응답에 공고가 없습니다.",
      total: tag(xml, ["total", "totalCount"]) || String(jobs.length),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return json(502, { error: "워크넷 호출 실패: " + message, jobs: [], source: "워크넷 OpenAPI" });
  }
});
