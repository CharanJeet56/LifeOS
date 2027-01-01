// PHONE-LOG — takes one bank message from the owner's iPhone Shortcut and leaves it in a private inbox.
// The app reads the inbox and writes the expense. Nothing here can read LifeOS data.
// Codes (OTP) are never kept. Long numbers are hidden in anything that could not be understood.
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
const URL_ = Deno.env.get("SUPABASE_URL") || "", SVC = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const db = (path: string, init: RequestInit = {}) =>
  fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { apikey: SVC, Authorization: `Bearer ${SVC}`, "Content-Type": "application/json", ...(init.headers || {}) } });
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");

type Row = { kind: "out" | "in" | "raw"; amount: number | null; who: string; day: string | null; ref: string | null; raw: string | null };
function read(text: string): Row | null {
  const s = text.replace(/\s+/g, " ").trim();
  if (/\b(otp|one[- ]time password|verification code|do not share)\b/i.test(s)) return null;
  if (/\b(declined|failed|unsuccessful|will be (?:debited|credited)|is due|due on|requested|request from|reversed)\b/i.test(s)) return null;
  if (!/[x*•]\s?\d{3,6}\b/i.test(s)) return null; // real bank messages name the account or card, adverts do not
  const at = (re: RegExp) => { const i = s.search(re); return i < 0 ? 1e9 : i; };
  const out = at(/\b(sent|debited|spent|withdrawn|paid)\b/i), inn = at(/\b(received|credited)\b/i);
  const a = s.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d+)?)/i), amount = a ? parseFloat(a[1].replace(/,/g, "")) : 0;
  const hidden = s.replace(/\d{4,}/g, "••••").slice(0, 400);
  if (!(amount > 0 && amount < 1e7) || (out === 1e9 && inn === 1e9)) return /\d/.test(s) ? { kind: "raw", amount: null, who: "", day: null, ref: null, raw: hidden } : null;
  const kind = out < inn ? "out" : "in";
  const w = kind === "out"
    ? s.match(/\bto\s+(.+?)\s+on\s+\d/i) || s.match(/\b(?:at|towards)\s+(.+?)(?:\s+on\b|\.\s|\.?$)/i) || s.match(/;\s*([^;]+?)\s+credited/i)
    : s.match(/\bfrom\s+(.+?)\s+(?:in your|in a\/c|to your|on\s+\d)/i) || s.match(/\b(?:from|by)\s+(.+?)(?:\.\s|\.?$)/i);
  const d = s.match(/\bon\s+(\d{1,2})[-\/ ](\d{1,2}|[a-z]{3})[a-z]*[-\/ ](\d{2,4})\b/i);
  let day: string | null = null;
  if (d) { const mon = "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(d[2].toLowerCase()); if (/^[a-z]/i.test(d[2])) d[2] = mon >= 0 && mon % 3 === 0 ? String(mon / 3 + 1) : "00"; const y = d[3].length === 2 ? "20" + d[3] : d[3], iso = `${y}-${d[2].padStart(2, "0")}-${d[1].padStart(2, "0")}`; if (!isNaN(Date.parse(iso))) day = iso; }
  return { kind, amount, who: (/\bwithdrawn\b/i.test(s) ? "Cash withdrawal" : w ? w[1] : "").slice(0, 60), day, ref: (s.match(/\bref(?:erence)?\.?\s*(?:no|number)?[.:\s]*(\d{6,})/i) || [])[1] || null, raw: null };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Not here" }, 405);
  let b: { key?: unknown; text?: unknown };
  try { b = JSON.parse((await req.text()).slice(0, 6000)); } catch { return json({ error: "Bad message" }, 400); }
  const key = String(b?.key ?? "").trim();
  if (key.length < 32 || key.length > 200) return json({ error: "Wrong key" }, 401);
  const h = await sha(key), now = new Date().toISOString();
  const seen = await db(`phone_keys?hash=eq.${h}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ used_at: now }) });
  if (!seen.ok) return json({ error: "Try again" }, 500);
  if (!(await seen.json()).length) return json({ error: "Wrong key" }, 401);
  const text = typeof b.text === "string" ? b.text.slice(0, 2000) : "";
  if (!text.trim()) return json({ ok: true, message: "Your iPhone is connected to LifeOS." });
  const row = read(text);
  if (!row) return json({ ok: true, message: "Nothing to log in this message." });
  const day = await db(`phone_inbox?select=id&at=gt.${encodeURIComponent(new Date(Date.now() - 864e5).toISOString())}&limit=300`);
  if (day.ok && (await day.json()).length >= 300) return json({ error: "Too many messages today" }, 429);
  const id = (row.ref ? "r" + (await sha(row.kind + row.ref + row.amount)) : "t" + (await sha(text.replace(/\s+/g, " ").trim() + now.slice(0, 13)))).slice(0, 25);
  const put = await db("phone_inbox?on_conflict=id", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify({ id, ...row }) });
  if (!put.ok) return json({ error: "Could not save" }, 500);
  return json({ ok: true, message: row.kind === "raw" ? "Saved for a look." : `₹${row.amount} ${row.kind === "out" ? "to" : "from"} ${row.who || "someone"}` });
});
