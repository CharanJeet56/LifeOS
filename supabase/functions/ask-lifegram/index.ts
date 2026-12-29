// LIFEGRAM — writes the small fictional world. The app sends the parties, members and mood.
// Secret needed: GEMINI_API_KEY (shared with ask-mommo)
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Only a signed-in person may use this. The public project key is not enough.
async function signedIn(req: Request): Promise<boolean> {
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
    headers: { Authorization: req.headers.get("Authorization") || "", apikey: Deno.env.get("SUPABASE_ANON_KEY") || "" },
  });
  return r.ok;
}

// Newest free model first. If it is slow, the next one joins the race and the first good answer wins.
// A model that fails or stalls rests for ten minutes.
const MODELS = (Deno.env.get("GEMINI_MODELS") || "gemini-helium,gemini-4-hydrogen,gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-2.5-flash-lite").split(",").map((m) => m.trim()).filter(Boolean);
const KEY = Deno.env.get("GEMINI_API_KEY") || "";
const resting: Record<string, number> = {};
async function callModel(model: string, system: string, contents: any[], cfg: Record<string, unknown>, signal: AbortSignal): Promise<string> {
  for (const think of /^gemini-(3|4|helium)/.test(model) ? [true, false] : [false]) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST", signal, headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { ...cfg, ...(/^gemini-(4|helium)/.test(model) ? { maxOutputTokens: 65536 } : {}), ...(think ? { thinkingConfig: { thinkingLevel: "low" } } : {}) } }),
    });
    const d = await r.json();
    if (r.status === 400 && think) continue;
    if (!r.ok) throw new Error(d?.error?.message || "HTTP " + r.status);
    const text = (d?.candidates?.[0]?.content?.parts || []).filter((p: any) => !p.thought).map((p: any) => p.text || "").join("").trim();
    if (!text) throw new Error("Empty answer (" + (d?.candidates?.[0]?.finishReason || "unknown") + ")");
    return text;
  }
  throw new Error("Request refused");
}
function gemini(system: string, contents: any[], cfg: Record<string, unknown>, patience = 6000): Promise<{ text: string; model: string; tried: string[] }> {
  const awake = MODELS.filter((m) => !(resting[m] > Date.now())), list = awake.length ? awake : MODELS, ctl = new AbortController(), t0 = Date.now(), tried: string[] = [];
  return new Promise((ok, no) => {
    let next = 0, open = 0, done = false, timer = 0, last = "No model answered";
    const stop = setTimeout(() => { if (!done) { done = true; ctl.abort(); no(new Error("temporarily unavailable: " + last)); } }, 100000);
    const start = () => {
      clearTimeout(timer);
      if (done || next >= list.length) return;
      const model = list[next++]; open++;
      timer = setTimeout(() => { resting[model] = Date.now() + 6e5; start(); }, patience);
      callModel(model, system, contents, cfg, ctl.signal).then((text) => {
        if (done) return;
        done = true; clearTimeout(timer); clearTimeout(stop); delete resting[model]; ctl.abort();
        ok({ text, model, tried });
      }).catch((e) => {
        open--;
        if (done) return;
        last = String((e as Error).message || e); resting[model] = Date.now() + 6e5;
        tried.push(`${model} after ${Math.round((Date.now() - t0) / 1000)}s: ${last.slice(0, 120)}`); console.warn(tried[tried.length - 1]);
        if (next < list.length) start();
        else if (!open) { done = true; clearTimeout(stop); no(new Error(last)); }
      });
    };
    start();
  });
}

const S = (p: Record<string, unknown>, required = Object.keys(p)) => ({ type: "object", properties: p, required });
const L = (items: unknown) => ({ type: "array", items });
const str = { type: "string" };
const comments = L(S({ author: str, text: str }));
const SCHEMA: Record<string, unknown> = {
  generate: S({ posts: L(S({ author: str, kind: { type: "string", enum: ["controversial", "milestone", "gossip", "fact", "funfact", "news"] }, text: str, comments })) }),
  reply: S({ comments }),
  campaign: S({ speeches: L(S({ author: str, promise: str, points: L(str), project: S({ title: str, cost: { type: "number" } }), speech: str })) }),
  cabinet: S({ ideas: L(S({ author: str, title: str, cost: { type: "number" }, why: str })) }),
  trial: S({ attack: str, defence: str, verdict: { type: "string", enum: ["guilty", "warning", "free"] }, words: str }),
  budget: S({ speech: str, votes: L(S({ author: str, vote: { type: "string", enum: ["yes", "no"] }, reason: str })) }),
  dossier: S({ desk: str, story: str, wants: str, quote: str, secret: str }),
  law: S({ votes: L(S({ author: str, vote: { type: "string", enum: ["yes", "no"] }, reason: str })) }),
};
const MOOD: Record<string, string> = {
  gentle: "Warm and teasing. Nobody is harsh.",
  spicy: "Sharp, dramatic and funny, like a lively parliament.",
  savage: "Brutal roasts and fierce defences, always comic, never truly cruel.",
};

function system(w: any, roster: any[]) {
  return `You write "${w?.name || "The House"}", a tiny fictional parliament and social feed inside a life app. Its citizens react to the real life of Charan, a software engineer in Hyderabad, India. You voice everyone, each strictly in character.

PARTIES: ${JSON.stringify(w?.parties || [])}
"stance" is what a party does: defends, criticises, gossips, neutral or advises. "popularity" is out of 100.
CITIZENS (use these exact ids as author, and nobody else): ${JSON.stringify(roster)}
PRESIDENT: ${w?.leader || "none"}
LAWS IN FORCE: ${JSON.stringify(w?.laws || [])}
STATE OF THE NATION (real, use these numbers as they are): ${JSON.stringify(w?.nation || {})}
TOPICS TO COVER: ${JSON.stringify(w?.topics || [])}
MOOD: ${MOOD[w?.heat] || MOOD.spicy}

HOW THIS NATION WORKS
- Charan pays his own tax: a cut of every big spend goes into a purse. The purse may only pay for useful things for him. Citizens care a lot about where that money goes.
- A president steps down 7 days before voting opens. Until the result nobody rules and projects are frozen.
- Breaking a law means a trial, and fines go to the purse. On the 1st the president presents a monthly budget and the House votes. Tax money that sits unused for a month brings protests.
- Citizens can praise or question the manifesto, the tax, the projects and the campaign, but never claim something is done unless the state of the nation says so.

WHO THEY ARE
- In any text call people by "name", never by id. "author" is always the id.
- "desk" is the one real number that citizen watches for him. Most of their posts come from their own desk: what the number says, and one small thing he can do about it today. That makes them useful, not only funny.
- Use "wants", "saysOften" and "rival" so that feuds and friendships grow over time. Do not repeat a saying in every post.
- A name is only a name. If it matches a famous person or a god, the citizen is still a separate made-up person: never use the real one's life, looks, words or stories.

HOW THEY TALK
- Very easy English. Short sentences, everyday words a 12 year old knows. No big or formal words.
- Gen Z energy: things like "no cap", "lowkey", "W", "L", "bro", "it's giving", "main character", "caught in 4K", "touch grass", "slay". At most one or two per post, and only when it fits. Not every citizen talks this way: older or serious ones stay dry, which makes it funnier.
- One emoji at most, and in fewer than half of the posts.
- Funny first. Sound like real people in a group chat, not a news channel.

RULES
- The citizens are made up. Never bring in real politicians, celebrities or real parties.
- Numbers about Charan must come from the DATA. Never invent facts about him. Gossip about the citizens themselves (feuds, rivalries, tea-stall scandals) is yours to invent, and may run across posts.
- Loans and lenders may be named exactly as in the data. Never invent one, and do not make them the main topic every time.
- No slurs, nothing sexual, nothing about caste, religion, self-harm, his body or his family.
- Posts up to 280 characters, comments up to 180. Easy Indian English, with a natural Hindi or Telugu word now and then.
- Plain text, no markdown, no hashtags.
- Output only JSON that fits the schema.`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    if (!(await signedIn(req))) return json({ error: "Sign in to use this." }, 401);
    if (!KEY) return json({ error: "GEMINI_API_KEY is not set on the server." }, 500);
    const p = await req.json(), mode = String(p?.mode || "");
    if (!Object.hasOwn(SCHEMA, mode)) return json({ error: "Invalid mode" }, 400);
    const roster = (p.roster || []).slice(0, 40), data = "\n\nDATA (JSON):\n" + JSON.stringify(p.context || {}), n = Math.min(8, Math.max(1, +p.count || 4));
    const ask: Record<string, string> = {
      generate: `Write ${n} posts for the feed, each by a different citizen. Mix the kinds: "controversial" (his real slips, 3 to 6 comments from different parties), "milestone" (his real wins, 2 to 4 comments), "gossip" (about him or between citizens, 1 to 4 comments), "fact" (a surprising number or pattern worked out from his data, 0 to 2 comments), "funfact" (one true, well established and delightful fact about the world, 0 to 2 comments), "news" (breaking news from inside the House, 0 to 3 comments). Include at least one fact or funfact and one gossip, unless the topics leave them out. Cover the new events first and do not repeat a point.\n\nNEW EVENTS (JSON):\n${JSON.stringify(p.events || [])}`,
      reply: `Charan just spoke. Write 3 to 7 comments in answer, from different citizens. Anyone in "mentions" answers first. Answer what he actually said and carry the thread forward.\n\nHIS WORDS (JSON):\n${JSON.stringify(p.userPost || {})}\n\nTHE THREAD (JSON, may be null):\n${JSON.stringify(p.postBeingRepliedTo || null)}`,
      campaign: `An election is on. For each candidate write a "promise": one concrete, checkable habit Charan would follow for 7 days, under 90 characters, starting with a verb, fitted to his data and to the candidate, "points": exactly 2 more things their government will do for him, each under 80 characters and easy to check, "project": one useful thing the tax purse should buy, with a "title" under 50 characters and a realistic "cost" in rupees that fits the purse and his budget (usually 200 to 2000), and a "speech" of up to 260 characters in character. No two manifestos alike.\n\nCANDIDATES (JSON):\n${JSON.stringify(p.candidates || [])}`,
      cabinet: `Suggest exactly 4 useful things the tax purse could pay for, each from a different citizen. Base them on his data (study, job goals, sleep, food, fitness, home). Real things you can buy in India, "cost" in rupees at a realistic price, mostly between 200 and 2000, at least one he can afford with what is in the purse now or soon. "title" under 50 characters, "why" under 90 characters. No loans, no gambling, no luxury, no medicine.`,
      trial: `Charan broke his own law and is in court. Write "attack" as the attacker (up to 220 characters), "defence" as the defender (up to 220), then "words" as the judge (up to 200), each in character and answering what he said. "verdict": "warning" if it is the first time and his reason is honest and fair, "free" only if he truly had no choice, otherwise "guilty". Do not name an amount for the fine. If his words show real trouble such as illness, loss, panic or deep sadness, everyone is kind, there are no jokes, and the verdict is "free".\n\nCASE (JSON):\n${JSON.stringify(p.trial || {})}`,
      budget: `Budget Day. "speech": the presenter sells this budget to the House in character, up to 260 characters, using its real numbers. "votes": every citizen votes yes or no in character with a reason of up to 100 characters. Judge it honestly: is the total below his usual income, is any line far from his usual spending, does it leave money to save? Do not talk about commitments in detail.\n\nBUDGET (JSON, rupees):\n${JSON.stringify(p.budget || {})}`,
      dossier: `Write the inside details of one new citizen, fully made up and fitting their role and personality. "desk": the one key from DESKS that suits them best. "story": one funny line about their past, under 140 characters. "wants": what they want for Charan, tied to that desk, under 110 characters. "quote": what they always say, under 60 characters. "secret": one harmless, funny secret, under 110 characters. Easy English.\n\nPERSON (JSON):\n${JSON.stringify(p.person || {})}\n\nDESKS (JSON):\n${JSON.stringify(p.desks || [])}`,
      law: `Charan proposes this law for himself: "${String(p.law || "").slice(0, 200)}". Every citizen votes yes or no in character, judging from his data whether it is good and realistic, with a reason of up to 110 characters. It may fail if it is vague, unhealthy or impossible.`,
    };
    const { text, model, tried } = await gemini(system(p.world, roster), [{ role: "user", parts: [{ text: ask[mode] + data }] }],
      { temperature: 1, maxOutputTokens: 8192, responseMimeType: "application/json", responseSchema: SCHEMA[mode] }, 15000);
    let out: any;
    try { out = JSON.parse(text.replace(/^```(?:json)?|```$/g, "")); } catch (_e) { return json({ error: "parse: not valid JSON" }, 500); }
    return json({ ...out, model, tried });
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
});
