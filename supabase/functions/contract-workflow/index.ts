import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const site = Deno.env.get("CONTRACT_SITE_ORIGIN") ?? "";
const secret = Deno.env.get("CONTRACT_WORKFLOW_SECRET") ?? "";
const mailKey = Deno.env.get("CONTRACT_RESEND_KEY") ?? "";
const allowedRecipient = (Deno.env.get("CONTRACT_TEST_RECIPIENT") ?? "").trim().toLowerCase();
const documentVersion = Deno.env.get("CONTRACT_DOCUMENT_VERSION") ?? "";
const url = Deno.env.get("SUPABASE_URL") ?? "";
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ready = Boolean(url && service && mailKey && allowedRecipient && secret.length >= 32 && documentVersion && /^https:\/\/[^/]+$/.test(site));
const admin = ready ? createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } }) : null;

const encoder = new TextEncoder();
const hex = (b: ArrayBuffer | Uint8Array) => Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), x => x.toString(16).padStart(2, "0")).join("");
const hash = async (value: string) => hex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
const hmac = async (value: string) => {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
};
function otp() {
  let n: number;
  do n = crypto.getRandomValues(new Uint32Array(1))[0]; while (n >= 4294000000);
  return String(n % 1000000).padStart(6, "0");
}

const tokenPattern = /^[a-f0-9]{64}$/;
function fixedEqual(a: string, b: string) {
  const x = encoder.encode(a), y = encoder.encode(b);
  if (x.length !== y.length) return false;
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}
async function mail(to: string, subject: string, body: string, key: string) {
  if (to !== allowedRecipient) throw new Error("recipient_not_allowed");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + mailKey, "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify({ from: "پناه <info@panahpsych.ir>", to: [to], subject, text: body }),
  });
  if (!response.ok) throw new Error("mail_not_accepted");
}

async function bodyOf(req: Request): Promise<Record<string, unknown>> {
  const reader = req.body?.getReader();
  if (!reader) throw new Error("missing_body");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0, text = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 1500000) { await reader.cancel(); throw new Error("oversize"); }
    text += decoder.decode(value, { stream: true });
  }
  const b = JSON.parse(text + decoder.decode());
  if (!b || typeof b !== "object" || Array.isArray(b)) throw new Error("bad_body");
  return b;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const headers: Record<string, string> = { "Cache-Control": "no-store", "Content-Type": "application/json; charset=utf-8", "Vary": "Origin" };
  if (origin && origin === site) headers["Access-Control-Allow-Origin"] = site;
  const res = (status: number, data: object) => new Response(JSON.stringify(data), { status, headers });
  if (req.method === "OPTIONS") {
    if (!origin || origin !== site) return res(403, { ok: false });
    return new Response(null, { status: 204, headers: { ...headers, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" } });
  }
  if (req.method !== "POST") return res(405, { ok: false });
  if (!ready || !admin) return res(503, { ok: false });
  const action = new URL(req.url).pathname.split("/").pop();
  if (action === "invite") {
    if (origin || !fixedEqual(req.headers.get("X-Contract-Secret") ?? "", secret)) return res(403, { ok: false });
  } else if (origin !== site) return res(403, { ok: false });
  let b: Record<string, unknown>;
  try { b = await bodyOf(req); } catch { return res(400, { ok: false }); }
  const field = (name: string) => typeof b[name] === "string" ? (b[name] as string).trim() : "";
  try {
    if (action === "invite") {
      const sourceRef = field("source_ref"), email = field("email").toLowerCase(), fullName = field("full_name");
      if (!/^[\w:.-]{8,160}$/.test(sourceRef) || email !== allowedRecipient || !fullName || fullName.length > 200) return res(400, { ok: false });
      const token = await hmac("invite:" + sourceRef);
      const tokenDigest = await hash(token);
      const { error: writeError } = await admin.from("contract_invitations").upsert(
        { source_ref: sourceRef, email, full_name: fullName, token_digest: tokenDigest }, { onConflict: "source_ref", ignoreDuplicates: true });
      if (writeError) throw writeError;
      const { data: row, error } = await admin.from("contract_invitations").select("email,full_name,token_digest,expires_at,used_at,invite_accepted_at").eq("source_ref", sourceRef).single();
      if (error || !row) throw error ?? new Error("not_found");
      if (row.email !== email || row.full_name !== fullName || row.token_digest !== tokenDigest ||
          row.used_at || Date.parse(row.expires_at) <= Date.now()) return res(409, { ok: false });
      if (row.invite_accepted_at) return res(200, { ok: true });
      await mail(email, "دعوت به امضای قرارداد پناه", "برای مشاهده و امضا، این لینک اختصاصی را باز کنید و کد تأیید ایمیل را وارد کنید:\n" +
        site + "/#invite=" + token, "panah-invite-" + tokenDigest);
      const { error: ackError } = await admin.from("contract_invitations")
        .update({ invite_accepted_at: new Date().toISOString() }).eq("source_ref", sourceRef);
      if (ackError) throw ackError;
      return res(200, { ok: true });
    }
    const token = field("token");
    if (action === "code") {
      if (!tokenPattern.test(token)) return res(400, { ok: false });
      const code = otp();
      const p_token = await hash(token), p_digest = await hmac("otp:" + token + ":" + code);
      const { data: dest, error } = await admin.rpc("request_contract_code", { p_token, p_digest });
      if (error) throw error;
      if (!dest) return res(429, { ok: false });
      await mail(dest, "کد تأیید قرارداد پناه", "کد تأیید قرارداد شما: " + code + "\nاین کد ده دقیقه اعتبار دارد.", "panah-code-" + p_digest + "-" + crypto.randomUUID());
      return res(200, { ok: true });
    }
    if (action === "verify") {
      const code = field("code");
      if (!tokenPattern.test(token) || !/^\d{6}$/.test(code)) return res(400, { ok: false });
      const session = hex(crypto.getRandomValues(new Uint8Array(32)));
      const { data, error } = await admin.rpc("verify_contract_code", {
        p_token: await hash(token), p_digest: await hmac("otp:" + token + ":" + code), p_session: await hash(session),
      });
      if (error) throw error;
      const match = data?.[0];
      if (!match) return res(403, { ok: false });
      return res(200, { ok: true, session, name: match.invite_name, email: match.invite_email, version: documentVersion });
    }
    if (action === "sign") {
      const session = field("session");
      const fields = Object.fromEntries(["national_id", "phone", "father_name", "medical_id", "sheba", "address", "signature_data", "gender", "sign_date"].map(k => [k, field(k)]));
      if (!tokenPattern.test(session) || field("version") !== documentVersion || b.consent !== true ||
          !/^\d{10}$/.test(fields.national_id) || !/^[+\d]{8,16}$/.test(fields.phone) || !/^\d{24}$/.test(fields.sheba) ||
          !fields.father_name || fields.father_name.length > 200 || !fields.medical_id || fields.medical_id.length > 100 ||
          !fields.address || fields.address.length > 1200 || !["خانم", "آقا"].includes(fields.gender) ||
          !/^\d{4}\/\d{2}\/\d{2}$/.test(fields.sign_date) ||
          fields.signature_data.length > 1400000 ||
          !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(fields.signature_data)) return res(400, { ok: false });
      const { data: contractId, error } = await admin.rpc("record_invited_contract", {
        p_session: await hash(session), p_fields: fields, p_version: documentVersion,
      });
      if (error) throw error;
      if (!contractId) return res(409, { ok: false });
      return res(200, { ok: true, contract_id: contractId });
    }
    return res(404, { ok: false });
  } catch {
    return res(502, { ok: false });
  }
});
