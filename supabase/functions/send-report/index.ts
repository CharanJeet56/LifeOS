// LifeOS — send-report. Daily 11 PM, weekly Sunday 9 PM, monthly on the 1st (IST), or on demand.
// Secrets needed: GMAIL_USER, GMAIL_APP_PASSWORD, GEMINI_API_KEY. Optional: REPORT_TO, APP_URL
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, x-client-info, apikey" };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
const TO = Deno.env.get("REPORT_TO") || Deno.env.get("GMAIL_USER") || "", APP = Deno.env.get("APP_URL") || "https://lifeos56.netlify.app";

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

// Only the scheduled jobs (they send a secret key) and the signed-in owner may ask for a report
async function allowed(req: Request): Promise<boolean> {
  const url = Deno.env.get("SUPABASE_URL")!, cron = req.headers.get("x-cron-key");
  if (cron) {
    const { data } = await createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!).rpc("check_cron_key", { k: cron });
    return data === true;
  }
  const auth = req.headers.get("authorization");
  if (!auth) return false;
  const { data } = await createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } }).from("lifeos_data").select("id").eq("id", "main");
  return !!data?.length;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!await allowed(req)) return json({ error: "Please sign in first" }, 401);
  try {
    const { type } = await req.json() as { type?: string };
    if (!type || !["daily", "weekly", "monthly", "test"].includes(type)) throw new Error("Unknown report type");
    const user = Deno.env.get("GMAIL_USER"), pass = (Deno.env.get("GMAIL_APP_PASSWORD") || "").replace(/\s/g, "");
    if (!user || pass.length !== 16) throw new Error("Gmail is not set up. Check GMAIL_USER and the 16-character app password.");
    const mail = nodemailer.createTransport({ host: "smtp.gmail.com", port: 587, secure: false, auth: { user, pass } });
    if (type === "test") {
      await mail.sendMail({ from: `LifeOS <${user}>`, to: TO, subject: "LifeOS email is working", html: shell("Connected", "Your reports can reach you.", card(p("Daily at 11 PM, weekly on Sunday night, monthly on the 1st."))) });
      return json({ success: true });
    }
    const supa = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data, error } = await supa.from("lifeos_data").select("data").eq("id", "main").single();
    if (error || !data?.data) throw new Error("Could not read your data");
    const { subject, html } = await build(type, data.data);
    await mail.sendMail({ from: `LifeOS <${user}>`, to: TO, subject, html });
    return json({ success: true, type });
  } catch (e) {
    const m = String((e as Error)?.message || e);
    console.error("[send-report]", m);
    return json({ error: /Invalid login|Username/.test(m) ? "Gmail refused the sign-in. Make a new app password." : m }, 400);
  }
});

// ── Dates in India, numbers ──
const ist = (back = 0) => new Date(Date.now() + 5.5 * 36e5 - back * 864e5).toISOString().slice(0, 10);
const shift = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const nice = (d: string, o: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) => new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { ...o, timeZone: "UTC" });
const span = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;
const inr = (n: number) => (n < 0 ? "−" : "") + "₹" + Math.abs(Math.round(n || 0)).toLocaleString("en-IN");
const hm = (m: number) => { m = Math.round(m); return Math.floor(m / 60) + "h" + (m % 60 ? " " + (m % 60) + "m" : ""); };
const sum = (l: any[], f = (x: any) => x.amount) => (l || []).reduce((a, x) => a + (+f(x) || 0), 0);
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const group = (l: any[], k: string, f = (x: any) => x.amount) => { const o: Record<string, number> = {}; l.forEach((x) => o[x[k] || "Other"] = (o[x[k] || "Other"] || 0) + (+f(x) || 0)); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
const kind = (v: any) => v?.type || (typeof v === "string" ? v : ""), mins = (v: any) => v?.mins ?? (v?.hrs || 0) * 60;

// ── Building blocks (tables, so every mail app draws them the same) ──
const C = { bg: "#150c24", card: "#1f1433", line: "#3a2960", gold: "#e9c46a", ink: "#f7f0e3", soft: "#cdbfda", dim: "#a391b8", good: "#4fd6a0", bad: "#ff7d8c" };
const SERIF = "Georgia,'Times New Roman',serif", SANS = "-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const p = (t: string, s = "") => `<p style="margin:0 0 10px;font:15px/1.55 ${SANS};color:${C.soft};${s}">${t}</p>`;
const card = (inner: string, title = "") => inner ? `<tr><td style="padding:0 0 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.card};border:1px solid ${C.line};border-radius:14px"><tr><td style="padding:20px 22px">${title ? `<div style="font:20px/1.2 ${SERIF};color:${C.ink};padding-bottom:12px">${title}</div>` : ""}${inner}</td></tr></table></td></tr>` : "";
const tiles = (l: [string, string, string?, string?][]) => {
  let o = "";
  for (let i = 0; i < l.length; i += 2) {
    o += "<tr>" + [l[i], l[i + 1]].map((x, j) => `<td width="50%" valign="top" style="padding:${i ? 14 : 0}px ${j ? 0 : 10}px 0 ${j ? 10 : 0}px">${x ? `<div style="font:13px ${SANS};color:${C.dim}">${x[0]}</div><div style="font:26px/1.25 ${SERIF};color:${x[3] || C.ink}">${x[1]}</div>${x[2] ? `<div style="font:13px/1.4 ${SANS};color:${C.dim}">${x[2]}</div>` : ""}` : ""}</td>`).join("") + "</tr>";
  }
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${o}</table>`;
};
const bars = (l: [string, number, string][], max = 0) => {
  const top = max || Math.max(1, ...l.map((x) => x[1]));
  return l.map(([n, v, t]) => { const w = Math.max(2, Math.min(100, Math.round(v / top * 100))); return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:11px"><tr><td style="font:15px ${SANS};color:${C.ink}">${esc(n)}</td><td align="right" style="font:600 15px ${SANS};color:${C.ink}">${t}</td></tr><tr><td colspan="2" style="padding-top:5px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.line};border-radius:6px"><tr><td width="${w}%" style="background:${C.gold};height:7px;font-size:1px;line-height:7px;border-radius:6px">&nbsp;</td>${w < 100 ? `<td style="font-size:1px;line-height:7px">&nbsp;</td>` : ""}</tr></table></td></tr></table>`; }).join("");
};
const rows = (l: [string, string, string?][]) => l.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${l.map(([a, b, c], i) => `<tr><td style="padding:9px 10px 9px 0;font:15px/1.4 ${SANS};color:${C.ink};${i ? `border-top:1px solid ${C.line}` : ""}">${a}</td><td align="right" style="padding:9px 0;font:600 15px ${SANS};color:${c || C.gold};white-space:nowrap;${i ? `border-top:1px solid ${C.line}` : ""}">${b}</td></tr>`).join("")}</table>` : "";
function shell(title: string, sub: string, body: string, hero = "") {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"></head><body style="margin:0;background:${C.bg}"><div style="display:none;max-height:0;overflow:hidden">${sub}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.bg}" style="background:${C.bg}"><tr><td align="center" style="padding:26px 12px"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">
<tr><td style="padding:0 4px 16px;font:22px ${SERIF};color:${C.gold}">&#9819; LifeOS</td></tr>
<tr><td style="padding:0 0 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.gold}" style="background:${C.gold};background:linear-gradient(105deg,#f3d98f,#dcae4b);border-radius:14px"><tr><td style="padding:8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #8a6420;border-radius:9px"><tr><td style="padding:20px 20px 22px"><div style="font:31px/1.15 ${SERIF};color:#231400">${title}</div><div style="font:15px/1.5 ${SANS};color:#4b3200;padding-top:5px">${sub}</div>${hero}</td></tr></table></td></tr></table></td></tr>
${body}
<tr><td align="center" style="padding:8px 0 20px"><a href="${APP}" style="display:inline-block;background:${C.gold};color:#231400;font:600 16px ${SANS};text-decoration:none;padding:13px 30px;border-radius:10px">Open LifeOS</a><div style="font:13px ${SANS};color:${C.dim};padding-top:16px">Sent by your own LifeOS.</div></td></tr></table></td></tr></table></body></html>`;
}

// ── The report ──
async function build(type: string, DB: any) {
  const t = ist(), day = +t.slice(8);
  let a = t, b = t;
  if (type === "weekly") a = shift(t, -6);
  if (type === "monthly") { if (day <= 3) { b = shift(t.slice(0, 8) + "01", -1); a = b.slice(0, 8) + "01"; } else a = t.slice(0, 8) + "01"; }
  const n = span(a, b), pa = type === "monthly" ? shift(a, -1).slice(0, 8) + "01" : shift(a, -n), pb = type === "monthly" ? [shift(pa, n - 1), shift(a, -1)].sort()[0] : shift(a, -1);
  const label = type === "daily" ? nice(t) : type === "weekly" ? nice(a, { day: "numeric", month: "short" }) + " to " + nice(b, { day: "numeric", month: "short" }) : nice(a, { month: "long", year: "numeric" });

  // Lender and loan names stay out of the inbox
  const pv = DB.settings?.privacy || {}, hide = pv.mask !== false, words = [...(pv.words || ["loan", "emi", "lender", "borrowed"]), ...(DB.debts || []).map((d: any) => d.label)].map((w: any) => String(w || "").trim()).filter((w) => w.length > 2).sort((x, y) => y.length - x.length);
  const re = words.length ? new RegExp("(" + words.map((w) => (/^\w/.test(w) ? "\\b" : "") + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")s?(?!\\w)", "gi") : null;
  const mask = (s: unknown) => hide && re ? String(s ?? "").replace(re, "a commitment").replace(/(a commitment)(\s+a commitment)+/gi, "$1").replace(/^a c/, "A c") : String(s ?? ""), M = (s: unknown) => esc(mask(s));
  const cat = (c: string) => hide && c === "EMI" ? "Commitments" : c;

  const pick = (x: string, y: string) => {
    const I = (l: any[]) => (l || []).filter((e) => e.date && e.date >= x && e.date <= y), at = Object.entries(DB.corpAttendance || {}).filter(([d]) => d >= x && d <= y) as [string, any][], ex = I(DB.expenses), days = Object.entries(DB.work?.days || {}).filter(([d]) => d >= x && d <= y) as [string, any][];
    return { ex, inc: I(DB.income), st: I(DB.studyLog), at, out: sum(ex), waste: sum(ex.filter((e) => e.tag === "Waste")), hrs: sum(I(DB.studyLog), (s) => s.hrs), wfo: at.filter((v) => kind(v[1]) === "wfo"), wfh: at.filter((v) => kind(v[1]) === "wfh"),
      tk: (DB.tasks || []).filter((k: any) => k.done && k.doneDate >= x && k.doneDate <= y), lg: I(DB.corpLogs), ps: I(DB.posts).filter((q) => !q.archived && !q.private), wo: new Set(I(DB.gym?.workouts).map((w) => w.date)).size, routine: days };
  };
  const N = pick(a, b), P = pick(pa, pb), earned = sum(N.inc), was = sum(P.inc), dim = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7), 0)).getUTCDate(), budget = DB.settings?.budget || 0, limit = DB.settings?.dailyBudget > 0 ? DB.settings.dailyBudget : Math.round(budget / dim);
  const vs = (x: number, y: number, more = true) => { if (!y) return undefined; const q = Math.round((x - y) / y * 100); return q ? `<span style="color:${(q > 0) === more ? C.good : C.bad}">${q > 0 ? "+" : "−"}${Math.abs(q)}%</span> on the ${type === "daily" ? "day" : type === "weekly" ? "week" : "month"} before` : "Same as before"; };
  const mo = pick(t.slice(0, 8) + "01", t), hab = (DB.habits || []).map((h: any) => [h.name, (h.log || []).filter((d: string) => d >= a && d <= b).length] as [string, number]);

  const money: any[] = [["Spent", inr(N.out), type === "daily" && limit ? (N.out <= limit ? inr(limit - N.out) + " under your limit" : inr(N.out - limit) + " over your limit") : vs(N.out, P.out, false), type === "daily" && limit ? (N.out <= limit ? C.good : C.bad) : undefined]];
  if (type === "daily") money.push(["Left this month", inr(budget - mo.out), "of " + inr(budget), budget - mo.out < 0 ? C.bad : undefined]);
  else money.push(["Earned", inr(earned), vs(earned, was)], ["Saved", inr(earned - N.out), earned ? Math.round((earned - N.out) / earned * 100) + "% of income" : undefined, earned - N.out < 0 ? C.bad : C.good]);
  money.push(["Wasted", inr(N.waste), N.out ? Math.round(N.waste / N.out * 100) + "% of spending" : undefined]);
  let body = card(tiles(money), "Money");
  if (N.ex.length) body += type === "daily" ? card(rows([...N.ex].sort((x, y) => y.amount - x.amount).slice(0, 8).map((e) => [M(e.desc), inr(e.amount), e.tag === "Waste" ? C.bad : C.gold])), "What you bought")
    : card(bars(group(N.ex, "cat").slice(0, 6).map(([c, v]) => [cat(c), v, inr(v)])), "Where it went") + card(rows([...N.ex].filter((e) => e.cat !== "EMI").sort((x, y) => y.amount - x.amount).slice(0, 5).map((e) => [M(e.desc) + `<br><span style="font-size:13px;color:${C.dim}">${nice(e.date, { day: "numeric", month: "short" })}</span>`, inr(e.amount)])), "Biggest purchases");

  const off = sum(N.wfo, (v) => mins(v[1])), rt = (DB.work?.routine || []).map((r: any) => { const v = N.routine.map(([, d]) => d.v?.[r.id]).filter(Boolean); return v.length ? [esc(r.name), r.kind === "check" ? (n === 1 ? "Done" : v.length + (v.length > 1 ? " days" : " day")) : String(sum(v, (x) => x))] : null; }).filter(Boolean) as [string, string][];
  const work = (N.at.length ? tiles(type === "daily" ? [["Today", ({ wfo: "Office", wfh: "Home", leave: "Leave", holiday: "Holiday" } as any)[kind(N.at[0][1])] || "Marked"], ["Hours", mins(N.at[0][1]) ? hm(mins(N.at[0][1])) : "Not timed"]] : [["Office days", String(N.wfo.length), vs(N.wfo.length, P.wfo.length)], ["Home days", String(N.wfh.length)], ["Office hours", hm(off)], ["Average day", N.wfo.length ? hm(off / N.wfo.length) : "None"]]) : "")
    + (rt.length ? `<div style="height:12px"></div>` + rows(rt) : "") + (N.lg.length ? `<div style="height:12px"></div>` + N.lg.slice(-(type === "daily" ? 6 : 10)).map((l) => p("• " + esc(l.text), "margin-bottom:5px")).join("") : "");
  if (work) body += card(work, "Work");

  const g: any[] = [["Study", N.hrs.toFixed(1) + "h", type === "daily" ? undefined : vs(N.hrs, P.hrs)], ["Tasks done", String(N.tk.length), type === "daily" ? undefined : vs(N.tk.length, P.tk.length)]];
  if (N.wo || type !== "daily") g.push(["Workout days", String(N.wo)]);
  body += card(tiles(g) + (hab.length ? `<div style="height:16px"></div>` + (type === "daily" ? rows(hab.map(([h, c]: [string, number]) => [esc(h), c ? "Done" : "Missed", c ? C.good : C.dim])) : bars(hab.map(([h, c]: [string, number]) => [h, c, c + " of " + n]), n)) : ""), "Growth");

  if (type !== "daily") {
    const gl = (DB.goals || []).filter((x: any) => x.target).slice(0, 5);
    if (gl.length) body += card(bars([...gl.map((x: any) => [x.name, x.saved / x.target * 100, Math.round(x.saved / x.target * 100) + "%"])] as any, 100), "Goals");
    const ds = DB.debts || [];
    if (type === "monthly" && ds.length) body += card(tiles([["Cleared so far", Math.round(sum(ds, (d) => d.paid) / Math.max(1, sum(ds, (d) => d.total)) * 100) + "%"], ["Left", inr(sum(ds, (d) => Math.max(0, d.total - d.paid)))]]), "Commitments");
    if (N.ps.length) body += card(N.ps.slice(0, 3).map((q) => p("“" + M(String(q.text).slice(0, 200)) + "”", `font-family:${SERIF};color:${C.ink}`)).join(""), "In your words");
  }
  // What is coming
  const until = shift(t, type === "daily" ? 1 : 7), due = (dd: number, last: string, off2: boolean, name: string, amt: number) => { if (off2 || !dd) return null; for (const m of [t.slice(0, 7), shift(t.slice(0, 8) + "28", 7).slice(0, 7)]) { const x = m + "-" + String(Math.min(dd, new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate())).padStart(2, "0"); if (x > t && x <= until && last < m) return [x, name, inr(amt)]; } return null; };
  const next = [...(DB.bills || []).map((x: any) => due(x.day, x.last || "", x.off, mask(x.desc), x.amount)), ...(DB.debts || []).filter((d: any) => d.paid < d.total).map((d: any) => due(+d.dueDay || 0, "", false, "A commitment is due", d.emi)), ...(DB.tasks || []).filter((k: any) => !k.done && k.due && k.due <= until).map((k: any) => [k.due, mask(k.title), k.due < t ? "Overdue" : ""])].filter(Boolean).sort((x: any, y: any) => x[0].localeCompare(y[0])) as string[][];
  if (next.length) body += card(rows(next.slice(0, 8).map(([d, w, v]) => [esc(w) + `<br><span style="font-size:13px;color:${C.dim}">${nice(d, { weekday: "short", day: "numeric", month: "short" })}</span>`, v, v === "Overdue" ? C.bad : C.gold])), type === "daily" ? "Tomorrow" : "The week ahead");

  // Mommo's letter
  const facts = (d: any) => ({ spent: d.out, earned: sum(d.inc), wasted: d.waste, studyHours: +d.hrs.toFixed(1), tasksDone: d.tk.length, officeDays: d.wfo.length, homeDays: d.wfh.length, workoutDays: d.wo });
  try {
    const { text } = await gemini(`You are Mommo, a sharp and caring coach writing to Charan, a software engineer in Hyderabad. Write ${type === "daily" ? "2 to 3" : "4 to 6"} sentences in plain text, no greeting, no sign-off, no markdown. Use only the numbers given. Say what stood out, one honest observation, and one specific thing to do next. Never mention loans, EMIs or lenders. Use ₹.`,
      [{ role: "user", parts: [{ text: JSON.stringify({ report: type, period: label, now: facts(N), before: facts(P), dailyLimit: limit, monthlyBudget: budget, spentThisMonth: mo.out, topCategories: group(N.ex.filter((e) => e.cat !== "EMI"), "cat").slice(0, 4), habits: hab, daysInPeriod: n }) }] }], { temperature: 0.8, maxOutputTokens: 2048 }, 15000);
    body = card(p(M(text.replace(/[*`#]/g, "")).replace(/\n+/g, "<br>"), `font:17px/1.6 ${SERIF};color:${C.ink};margin:0`), "Mommo’s note") + body;
  } catch (e) { console.warn("note skipped", String(e)); }

  const head = type === "daily" ? (N.out ? inr(N.out) + " spent" : "No spending logged") + (N.hrs ? ", " + N.hrs.toFixed(1) + "h studied" : "") : inr(N.out) + " spent, " + N.hrs.toFixed(1) + "h studied, " + N.tk.length + " tasks done";
  return { subject: (type === "daily" ? "Your day: " : type === "weekly" ? "Your week: " : label + ": ") + head, html: shell(label, head + (type === "monthly" && a.slice(0, 7) === t.slice(0, 7) ? ", so far" : ""), body) };
}
