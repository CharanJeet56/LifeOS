// NEWS — real headlines for the dashboard, straight from publishers' public RSS feeds.
// Nothing is rewritten: title, source, time, picture and link only.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function signedIn(req: Request): Promise<boolean> {
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
    headers: { Authorization: req.headers.get("Authorization") || "", apikey: Deno.env.get("SUPABASE_ANON_KEY") || "" },
  });
  return r.ok;
}

type Item = { t: string; u: string; s: string; at: number; img: string; hot?: number };
const HINDU = "https://www.thehindu.com/";
const FEEDS: [string, string, string][] = [
  ["hyderabad", "The Hindu", HINDU + "news/cities/Hyderabad/feeder/default.rss"],
  ["hyderabad", "The Hindu", HINDU + "news/national/telangana/feeder/default.rss"],
  ["politics", "The Hindu", HINDU + "news/national/feeder/default.rss"],
  ["cricket", "ESPNcricinfo", "https://www.espncricinfo.com/rss/content/story/feeds/0.xml"],
  ["cricket", "The Hindu", HINDU + "sport/cricket/feeder/default.rss"],
  ["world", "BBC News", "https://feeds.bbci.co.uk/news/world/rss.xml"],
  ["world", "The Hindu", HINDU + "news/international/feeder/default.rss"],
  ["trending", "NDTV", "https://feeds.feedburner.com/ndtvnews-top-stories"],
];
const POLITICS = /parliament|lok sabha|rajya sabha|assembly|election|poll|\bbjp\b|congress|\baap\b|\bbrs\b|\btdp\b|\bdmk\b|trinamool|shiv sena|modi|rahul|amit shah|minister|\bcm\b|\bpm\b|governor|cabinet|\bbill\b|opposition|\bmps?\b|\bmlas?\b|coalition|manifesto|party/i;

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const clean = (s: string) =>
  s.replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, n) => ENT[n])
    .replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
const tag = (x: string, n: string) => clean((x.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`, "i")) || [])[1] || "");
const https = (u: string) => { u = clean(u).replace(/^http:/, "https:"); return /^https:\/\/[^\s"'<>\\()]+$/.test(u) ? u : ""; };

function parse(xml: string, s: string): Item[] {
  return xml.split(/<item[\s>]/i).slice(1).map((x) => {
    const m = x.match(/<media:(?:content|thumbnail)[^>]*\burl="([^"]+)"/i);
    return { t: tag(x, "title"), u: https(tag(x, "link")), s, at: Date.parse(tag(x, "pubDate")) || 0, img: m ? https(m[1]) : "" };
  }).filter((i) => i.t && i.u && i.at);
}
const SKIP = new Set("with from after over that this says said will have been more than into against their about what when live updates india indian".split(" "));
const words = (t: string) => new Set(t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3 && !SKIP.has(w)));

async function build() {
  const got = await Promise.all(FEEDS.map(async ([topic, source, url]) => {
    try {
      const r = await fetch(url, { headers: { "User-Agent": "LifeOS/1.0 (personal news reader)" }, signal: AbortSignal.timeout(7000) });
      return r.ok ? parse(await r.text(), source).map((i) => ({ ...i, topic })) : [];
    } catch { return []; }
  }));
  const now = Date.now(), fresh = got.flat().filter((i) => now - i.at < 2 * 864e5 && i.at < now + 36e5).map((i) => ({ ...i, w: words(i.t) }));
  // A story is hot when other headlines are about the same thing, and when it is new.
  const freq = new Map<string, number>();
  fresh.forEach((i) => i.w.forEach((w) => freq.set(w, (freq.get(w) || 0) + 1)));
  const topics: Record<string, Item[]> = {}, used = new Set<string>();
  for (const topic of ["hyderabad", "politics", "cricket", "world", "trending"]) {
    const l = fresh.filter((i) => i.topic === topic && (topic !== "politics" || POLITICS.test(i.t)))
      .map((i) => ({ ...i, hot: [...i.w].reduce((a, w) => a + Math.min(6, freq.get(w)! - 1), 0) / Math.sqrt(i.w.size || 1) - (now - i.at) / 36e5 * .45 }))
      .sort((a, b) => b.hot - a.hot);
    const out: typeof l = [];
    for (const i of l) {
      if (out.length >= 6) break;
      if (used.has(i.u) || out.some((o) => [...i.w].filter((w) => o.w.has(w)).length >= Math.min(3, i.w.size * .5))) continue;
      out.push(i);
      used.add(i.u);
    }
    topics[topic] = out.map(({ t, u, s, at, img }) => ({ t: t.slice(0, 180), u, s, at, img }));
  }
  return { at: now, topics };
}

let memo: { at: number; topics: Record<string, Item[]> } | null = null;
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!(await signedIn(req))) return json({ error: "Sign in first" }, 401);
  if (!memo || Date.now() - memo.at > 10 * 6e4) {
    const n = await build();
    if (Object.values(n.topics).some((l) => l.length)) memo = n;
    else if (!memo) return json({ error: "No news source answered" }, 502);
  }
  return json(memo);
});
