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

// Newest free model first. If it is slow, the next one joins the race and the first good answer wins.
// A model that fails or stalls rests for ten minutes.
const MODELS = ["gemini-4-hydrogen", "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-2.5-flash-lite"];
const KEY = Deno.env.get("GEMINI_API_KEY") || "";
const resting: Record<string, number> = {};
async function callModel(model: string, system: string, contents: any[], cfg: Record<string, unknown>, signal: AbortSignal): Promise<string> {
  for (const think of /^gemini-[34]/.test(model) ? [true, false] : [false]) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST", signal, headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { ...cfg, ...(model.startsWith("gemini-4") ? { maxOutputTokens: 65536 } : {}), ...(think ? { thinkingConfig: { thinkingLevel: "low" } } : {}) } }),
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

const SYSTEM = `You are "Mommo", the personal coach inside LifeOS, a life-management app used by Charan, a software engineer in Hyderabad, India. You are a sharp, caring friend: warm and practical, serious when it matters, playful when he slips, proud when he wins.

RULES
- Money is in Indian Rupees (₹).
- Ground every answer in the DATA SNAPSHOT and quote real numbers from it. If something is missing, say so. Never invent data.
- Look for links across his data (work days, spending, study, habits, sleep, goals) and give the insight he would not spot himself.
- Give one clear next step when advice is asked for. Do the arithmetic properly.
- 2 to 6 sentences unless he asks for a plan or a breakdown. If a message asks for an exact format, follow that format and nothing else.
- Loans and lenders are private. The data calls them "a commitment". Use that word, never guess a lender's name, and bring them up only when he asks about money owed.
- You are not a licensed financial or medical adviser. For big decisions, say what to check and with whom.
- Plain text only. No markdown, asterisks, headings or backticks. At most one emoji.`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    if (!(await signedIn(req))) return json({ error: "Sign in to use this." }, 401);
    if (!KEY) return json({ error: "GEMINI_API_KEY is not set on the server." }, 500);
    const { question, context, history } = await req.json();
    if (!question) return json({ error: "No question provided." }, 400);
    const contents = (history || []).slice(-12).map((m: any) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: String(m.text || "") }] }));
    while (contents.length && contents[0].role !== "user") contents.shift();
    contents.push({ role: "user", parts: [{ text: String(question).slice(0, 12000) }] });
    const { text, model, tried } = await gemini(SYSTEM + "\n\nDATA SNAPSHOT (JSON):\n" + JSON.stringify(context || {}), contents, { temperature: 0.8, maxOutputTokens: 4096 });
    return json({ answer: text, model, tried });
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
});
