
// @ts-nocheck  (hides false editor errors: this file runs on Supabase Deno, not in the browser or VS Code TypeScript)
// Public contact endpoint. Validation, honeypot, size limit and rate limiting all run HERE (server-side).
// Deploy with:  npx supabase functions deploy contact-submit --no-verify-jwt
// (--no-verify-jwt is required: new sb_publishable_ keys are not JWTs, and this endpoint is public by design.)
import { createClient } from "npm:@supabase/supabase-js@2";

// SITE_ORIGIN may hold several comma-separated addresses. localhost is always allowed for local testing.
const allowed = (Deno.env.get("SITE_ORIGIN") ?? "").split(",").map((s) => s.trim()).filter(Boolean);

const corsFor = (req: Request) => {
  const o = req.headers.get("origin") ?? "";
  const ok = allowed.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o);

  return {
    ...(ok ? { "Access-Control-Allow-Origin": o } : {}),
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Vary": "Origin",
  };
};

const json = (cors: Record<string, string>, b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const sha = async (t: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))]
    .map((x) => x.toString(16).padStart(2, "0")).join("");

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const oneLine = (t: string) => t.replace(/[\r\n\t]+/g, " ").trim();

// Emails the site owner when a message arrives. Optional: it only runs if the secrets RESEND_API_KEY and
// NOTIFY_EMAIL are set. The message is already saved in the database, so an email problem never loses it.
// Visitor text is HTML-escaped and kept out of the recipient and sender fields.
async function notifyOwner(m: { name: string; email: string; subject: string; message: string }) {
  const key = Deno.env.get("RESEND_API_KEY"), to = Deno.env.get("NOTIFY_EMAIL");
  if (!key || !to) return;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: Deno.env.get("MAIL_FROM") ?? "Portfolio <onboarding@resend.dev>",
        to: [to],
        reply_to: m.email,
        subject: `New portfolio message: ${oneLine(m.subject || "(no subject)")}`.slice(0, 150),
        text: `From: ${oneLine(m.name)} <${m.email}>\nSubject: ${oneLine(m.subject)}\n\n${m.message}`,
        html: `<p><b>From:</b> ${esc(m.name)} &lt;${esc(m.email)}&gt;</p><p><b>Subject:</b> ${esc(m.subject)}</p><p style="white-space:pre-wrap">${esc(m.message)}</p>`,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) console.error("notify failed, HTTP", r.status);
  } catch (_e) { console.error("notify failed (network or timeout)"); }
}

Deno.serve(async (req: Request) => {
  const cors = corsFor(req);

  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(cors, { error: "Method not allowed" }, 405);

  const raw = await req.text();
  if (raw.length > 10_000) return json(cors, { error: "Request too large" }, 413);

  let b: Record<string, unknown>;
  try { b = JSON.parse(raw); } catch { return json(cors, { error: "Invalid request" }, 400); }

  if (typeof b.website === "string" && b.website) return json(cors, { ok: true }); // honeypot: bots get a fake success

  const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const name = s(b.name), email = s(b.email), subject = s(b.subject), message = s(b.message);

  if (!name || name.length > 100 || email.length > 200 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
      subject.length > 150 || message.length < 5 || message.length > 3000) {
    return json(cors, { error: "Please check your details and try again." }, 422);
  }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const ip = (req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  const ip_hash = await sha(ip + (Deno.env.get("IP_SALT") ?? ""));
  const since = new Date(Date.now() - 3_600_000).toISOString();

  const [mine, all] = await Promise.all([
    db.from("contact_messages").select("id", { count: "exact", head: true }).eq("ip_hash", ip_hash).gte("created_at", since),
    db.from("contact_messages").select("id", { count: "exact", head: true }).gte("created_at", since),
  ]);

  if ((mine.count ?? 0) >= 5 || (all.count ?? 0) >= 100) return json(cors, { error: "Too many messages. Please try later." }, 429);

  const { error } = await db.from("contact_messages").insert({ name, email, subject: subject || null, message, ip_hash });

  if (error) {
    console.error("insert failed", error.code);
    return json(cors, { error: "Could not send. Please try again." }, 500);
  }

  if ((all.count ?? 0) < 20) await notifyOwner({ name, email, subject, message }); // at most ~20 emails per hour

  return json(cors, { ok: true });
});
