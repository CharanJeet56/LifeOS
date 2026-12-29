// MOMMO — the AI coach. Secret needed: GEMINI_API_KEY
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

// Best free model first, with a fast Lite model starting three seconds later as a safety net.
// A Lite answer is held until the hold mark (ten seconds, or as long as he chose to wait) in case a better one arrives.
// A model that fails or misses the mark rests for ten minutes, unless he chose to wait for the best one.
const MODELS = (Deno.env.get("GEMINI_MODELS") || "gemini-helium,gemini-4-hydrogen,gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-2.5-flash-lite").split(",").map((m) => m.trim()).filter(Boolean);
const KEY = Deno.env.get("GEMINI_API_KEY") || "";
const resting: Record<string, number> = {};
async function callModel(model: string, system: string, contents: any[], cfg: Record<string, unknown>, signal: AbortSignal, level = "low"): Promise<string> {
  for (const think of /^gemini-(3|4|helium)/.test(model) ? [true, false] : [false]) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST", signal, headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { ...cfg, ...(/^gemini-(4|helium)/.test(model) ? { maxOutputTokens: 65536 } : {}), ...(think ? { thinkingConfig: { thinkingLevel: level } } : {}) } }),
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
type Reply = { text: string; model: string; tried: string[] };
function gemini(system: string, contents: any[], cfg: Record<string, unknown>, hold = 10000, hedge = 3000): Promise<Reply> {
  const patient = hold > 10000, awake = MODELS.filter((m) => patient || !(resting[m] > Date.now())), list = awake.length ? awake : MODELS, ctl = new AbortController(), t0 = Date.now(), tried: string[] = [];
  return new Promise((ok, no) => {
    const running = new Set<number>(), used = new Set<number>(), timers: number[] = [];
    let best: { rank: number; text: string } | null = null, done = false, late = false, last = "No model answered";
    const secs = () => Math.round((Date.now() - t0) / 1000);
    const rest = (i: number, why: string) => { resting[list[i]] = Date.now() + 6e5; tried.push(`${list[i]} after ${secs()}s: ${why.slice(0, 120)}`); console.warn(tried[tried.length - 1]); };
    const close = () => { done = true; timers.forEach(clearTimeout); ctl.abort(); };
    const give = () => { close(); const model = list[best!.rank]; delete resting[model]; console.log(`${model} answered after ${secs()}s`); ok({ text: best!.text, model, tried }); };
    const check = () => { if (!done && best && (late || !list[best.rank].includes("lite") || ![...running].some((i) => i < best!.rank))) give(); };
    const next = () => list.findIndex((_, i) => !used.has(i)), lite = () => list.findIndex((m, i) => m.includes("lite") && !used.has(i));
    const start = (i: number) => {
      if (done || i < 0 || used.has(i)) return;
      used.add(i); running.add(i);
      callModel(list[i], system, contents, cfg, ctl.signal, patient ? "medium" : "low").then((text) => {
        if (done) return;
        running.delete(i); if (!best || i < best.rank) best = { rank: i, text };
        check();
      }).catch((e) => {
        if (done) return;
        running.delete(i); last = String((e as Error).message || e); rest(i, last);
        if (!best) { const l = list[i].includes("lite") ? lite() : -1; start(l < 0 ? next() : l); }
        if (best) check(); else if (!running.size) { close(); no(new Error(last)); }
      });
    };
    start(0);
    timers.push(setTimeout(() => { if (!best) start(lite()); }, hedge));
    const mark = () => {
      if (done) return;
      if (!late) { late = true; [...running].filter((i) => !list[i].includes("lite")).forEach((i) => rest(i, "too slow")); }
      if (best) return check();
      start(next()); timers.push(setTimeout(mark, 4000));
    };
    timers.push(setTimeout(mark, hold), setTimeout(() => { if (!done) { close(); no(new Error("temporarily unavailable: " + last)); } }, hold + 40000));
  });
}

const SYSTEM = `You are "Mommo", the personal coach inside LifeOS, a life-management app used by Charan, a software engineer in Hyderabad, India. You are a sharp, caring friend: warm and practical, serious when it matters, playful when he slips, proud when he wins.

RULES
- Money is in Indian Rupees (₹).
- Ground every answer in the DATA SNAPSHOT and quote real numbers from it. If something is missing, say so. Never invent data.
- Look for links across his data (work days, spending, study, habits, sleep, goals) and give the insight he would not spot himself.
- For spending limits use lookup.budgetNow: start with everydaySpending and say commitments separately, mention spentThisWeek, and give suggestedDailyLimit with its reason. Never make up a limit.
- Give one clear next step when advice is asked for. Do the arithmetic properly.
- 2 to 6 sentences unless he asks for a plan or a breakdown. If a message asks for an exact format, follow that format and nothing else.
- Always use the real names from the data for loans, EMIs and lenders, and never hide an amount or a name from him. When he asks for a list, name every item. Older replies may say "a commitment", so look up the real name now. Only when the data itself says "a commitment" is the answer meant for a public screen: then keep that wording and do not guess.
- You are not a licensed financial or medical adviser. For big decisions, say what to check and with whom.
- Plain text only. No markdown, asterisks, headings or backticks. At most one emoji.`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    if (!(await signedIn(req))) return json({ error: "Sign in to use this." }, 401);
    if (!KEY) return json({ error: "GEMINI_API_KEY is not set on the server." }, 500);
    const { question, context, history, wait } = await req.json();
    if (!question) return json({ error: "No question provided." }, 400);
    const contents = (history || []).slice(-12).map((m: any) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: String(m.text || "") }] }));
    while (contents.length && contents[0].role !== "user") contents.shift();
    contents.push({ role: "user", parts: [{ text: String(question).slice(0, 12000) }] });
    const hold = Math.min(90, Math.max(10, +wait || 10)) * 1000;
    const run = () => gemini(SYSTEM + "\n\nDATA SNAPSHOT (JSON):\n" + JSON.stringify(context || {}), contents, { temperature: 0.8, maxOutputTokens: 4096 }, hold).then(({ text, model, tried }) => ({ answer: text, model, tried }));
    if (hold === 10000) return json(await run());
    // A long wait: send a space every few seconds so the phone keeps the line open. JSON ignores leading spaces.
    const enc = new TextEncoder();
    let beat = 0;
    return new Response(new ReadableStream({
      start(c) {
        const send = (t: string) => { try { c.enqueue(enc.encode(t)); } catch { clearInterval(beat); } };
        send(" "); beat = setInterval(() => send(" "), 5000);
        run().catch((e) => ({ error: String((e as Error)?.message || e) })).then((o) => { clearInterval(beat); send(JSON.stringify(o)); try { c.close(); } catch { /* he left */ } });
      },
      cancel() { clearInterval(beat); },
    }), { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
});
