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

async function searchDuckDuckGoHtml(query: string): Promise<ResearchSource[]> {
  const html = await fetchText(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, 9000);
  if (/anomaly-modal/i.test(html)) return [];
  const rows: ResearchSource[] = [];
  const re = /<a[^>]+class="[^"]*result__a[^"]*"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    let href = decode(m[1]);
    const uddg = href.match(/uddg=([^&]+)/);
    if (uddg) href = decodeURIComponent(uddg[1]);
    rows.push({ url: href, title: stripTags(m[2]), snippet: "" });
  }
  return uniqSources(rows);
}

async function searchDuckDuckGoInstant(query: string): Promise<ResearchSource[]> {
  const raw = await fetchText(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`, 8000);
  const j = JSON.parse(raw) as {
    AbstractURL?: string;
    AbstractText?: string;
    Heading?: string;
    RelatedTopics?: Array<{ FirstURL?: string; Text?: string }>;
    Results?: Array<{ FirstURL?: string; Text?: string }>;
  };
  const rows: ResearchSource[] = [];
  if (j.AbstractURL) rows.push({ url: j.AbstractURL, title: j.Heading || query, snippet: j.AbstractText || "" });
  for (const t of [...(j.Results ?? []), ...(j.RelatedTopics ?? [])].slice(0, 6)) {
    if (t.FirstURL) rows.push({ url: t.FirstURL, title: (t.Text || query).slice(0, 120), snippet: t.Text || "" });
  }
  return uniqSources(rows);
}

async function searchWikipedia(query: string): Promise<ResearchSource[]> {
  const raw = await fetchText(
    `https://en.wikipedia.org/w/api.php?action=query&list=search&utf8=1&format=json&origin=*&srlimit=5&srsearch=${encodeURIComponent(query)}`,
    8000,
  );
  const parsed = JSON.parse(raw) as { query?: { search?: Array<{ title: string; snippet: string }> } };
  return uniqSources(
    (parsed.query?.search ?? []).map((hit) => ({
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /g, "_"))}`,
      title: hit.title,
      snippet: stripTags(hit.snippet),
    })),
  );
}

async function searchReddit(query: string): Promise<ResearchSource[]> {
  const raw = await fetchText(`https://www.reddit.com/search.json?q=${encodeURIComponent(query)}&limit=5&sort=relevance`, 8000);
  const parsed = JSON.parse(raw) as { data?: { children?: Array<{ data?: { title?: string; permalink?: string; selftext?: string } }> } };
  return uniqSources(
    (parsed.data?.children ?? []).map((c) => ({
      url: `https://www.reddit.com${c.data?.permalink ?? ""}`,
      title: c.data?.title || "Reddit",
      snippet: (c.data?.selftext || "").slice(0, 400),
    })),
  );
}

async function searchHn(query: string): Promise<ResearchSource[]> {
  const raw = await fetchText(`https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=4`, 8000);
  const parsed = JSON.parse(raw) as { hits?: Array<{ title?: string; url?: string; story_text?: string; objectID?: string }> };
  return uniqSources(
    (parsed.hits ?? []).map((h) => ({
      url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
      title: h.title || "HN",
      snippet: (h.story_text || "").slice(0, 400),
    })),
  );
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
  const jobs = await Promise.allSettled([
    searchDuckDuckGoHtml(query),
    searchDuckDuckGoInstant(query),
    searchWikipedia(query),
    searchWikipedia(`${company.idea.slice(0, 60)} ${company.targetCustomer ?? ""}`),
    searchReddit(query),
    searchHn(query),
  ]);
  for (const job of jobs) {
    if (job.status === "fulfilled") found.push(...job.value);
  }
  const top = uniqSources(found).slice(0, 5);
  const enriched = await Promise.all(top.slice(0, 3).map((s) => enrich(s)));
  const rest = top.slice(3);
  const sources = uniqSources([...enriched, ...rest]);
  return { query, sources, brief: formatResearchBrief({ query, sources }) };
}
