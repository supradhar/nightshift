export interface ResearchSource {
  url: string;
  title: string;
  snippet: string;
}

export interface ResearchPack {
  query: string;
  sources: ResearchSource[];
  brief: string;
}

const UA = "NightshiftResearch/1.0 (+https://nightshift.local)";

function decode(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x2F;/g, "/");
}

function stripTags(html: string) {
  return decode(html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchText(url: string, timeoutMs: number): Promise<string> {
  const ctrl = AbortSignal.timeout(timeoutMs);
  const res = await fetch(url, {
    signal: ctrl,
    headers: { accept: "text/html,application/json,text/plain;q=0.9", "user-agent": UA },
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function uniqSources(rows: ResearchSource[]) {
  const seen = new Set<string>();
  const out: ResearchSource[] = [];
  for (const row of rows) {
    let host = row.url;
    try {
      host = new URL(row.url).hostname.replace(/^www\./, "");
    } catch {
      /* keep */
    }
    if (!row.url.startsWith("http") || seen.has(host + row.title.slice(0, 40))) continue;
    if (/duckduckgo|bing\.com\/aclick|google\.com\/search/i.test(row.url)) continue;
    seen.add(host + row.title.slice(0, 40));
    out.push({
      url: row.url.slice(0, 400),
      title: row.title.slice(0, 160) || host,
      snippet: row.snippet.slice(0, 400),
    });
    if (out.length >= 8) break;
  }
  return out;
}

async function searchDuckDuckGo(query: string): Promise<ResearchSource[]> {
  const html = await fetchText(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, 9000);
  const rows: ResearchSource[] = [];
  const re = /<a[^>]+class="[^"]*result__a[^"]*"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a[^>]+class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    let href = decode(m[1]);
    const uddg = href.match(/uddg=([^&]+)/);
    if (uddg) href = decodeURIComponent(uddg[1]);
    rows.push({ url: href, title: stripTags(m[2]), snippet: stripTags(m[3]) });
  }
  if (!rows.length) {
    const loose = /<a[^>]+href="(https?:\/\/[^"]+)"[^>]*class="[^"]*result__a[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
    while ((m = loose.exec(html))) {
      rows.push({ url: decode(m[1]), title: stripTags(m[2]), snippet: "" });
    }
  }
  return uniqSources(rows);
}

async function searchWikipedia(query: string): Promise<ResearchSource[]> {
  const raw = await fetchText(
    `https://en.wikipedia.org/w/api.php?action=opensearch&limit=4&namespace=0&format=json&origin=*&search=${encodeURIComponent(query)}`,
    8000,
  );
  const parsed = JSON.parse(raw) as [string, string[], string[], string[]];
  const titles = parsed[1] ?? [];
  const snippets = parsed[2] ?? [];
  const urls = parsed[3] ?? [];
  return uniqSources(titles.map((title, i) => ({ url: urls[i] ?? "", title, snippet: snippets[i] ?? "" })));
}

async function enrich(source: ResearchSource): Promise<ResearchSource> {
  try {
    const html = await fetchText(source.url, 7000);
    const text = stripTags(html).slice(0, 900);
    if (text.length > (source.snippet?.length ?? 0)) source.snippet = text;
  } catch {
    /* keep snippet */
  }
  return source;
}

export function formatResearchBrief(pack: Pick<ResearchPack, "query" | "sources">) {
  if (!pack.sources.length) {
    return `Live web research query: ${pack.query}\nNo pages could be fetched this cycle (network or block). Do not invent URLs or competitor names. Label guesses as assumptions.`;
  }
  const lines = pack.sources.map((s, i) => `${i + 1}. ${s.title}\n   ${s.url}\n   ${s.snippet}`);
  return `LIVE WEB SOURCES (fetched this cycle for query “${pack.query}”). Cite these. Do not invent other URLs.\n\n${lines.join("\n\n")}`;
}

export async function liveResearch(company: { name: string; idea: string; targetCustomer?: string }, kind: "market" | "competitors"): Promise<ResearchPack> {
  const focus = kind === "competitors" ? "competitors alternatives pricing reviews" : "market customers pricing software";
  const query = `${company.name} ${company.idea.slice(0, 120)} ${company.targetCustomer ?? ""} ${focus}`.replace(/\s+/g, " ").trim();
  const found: ResearchSource[] = [];
  const jobs = await Promise.allSettled([searchDuckDuckGo(query), searchWikipedia(`${company.idea.slice(0, 80)} ${company.targetCustomer ?? ""}`)]);
  for (const job of jobs) {
    if (job.status === "fulfilled") found.push(...job.value);
  }
  const top = uniqSources(found).slice(0, 5);
  const enriched = await Promise.all(top.slice(0, 3).map((s) => enrich(s)));
  const rest = top.slice(3);
  const sources = uniqSources([...enriched, ...rest]);
  return { query, sources, brief: formatResearchBrief({ query, sources }) };
}
