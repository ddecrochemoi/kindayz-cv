// Kindayz — webhook Stripe : seule source de vérité pour passer un CV à « payé ».
// Vérifie la signature (secret KINDAYZ_STRIPE_WEBHOOK_SECRET), le montant et la
// correspondance entre la session Stripe et le CV enregistré.
import { createClient } from "jsr:@supabase/supabase-js@2";

const EXPECTED_AMOUNT = 499;
const EXPECTED_CURRENCY = "eur";
const TOLERANCE_SECONDS = 300;

function hex(buf: ArrayBuffer) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function verify(payload: string, header: string | null, secret: string) {
  if (!header) return false;
  let t = "";
  const sigs: string[] = [];
  for (const part of header.split(",")) {
    const [k, v] = part.split("=");
    if (k === "t") t = v;
    if (k === "v1") sigs.push(v);
  }
  if (!t || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > TOLERANCE_SECONDS) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${payload}`)));
  return sigs.some((s) => safeEqual(s, mac));
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("method not allowed", { status: 405 });
  const secret = Deno.env.get("KINDAYZ_STRIPE_WEBHOOK_SECRET") ?? "";
  if (!secret) return new Response("webhook not configured", { status: 503 });

  const payload = await req.text();
  if (!(await verify(payload, req.headers.get("stripe-signature"), secret))) {
    return new Response("invalid signature", { status: 400 });
  }

  const event = JSON.parse(payload);
  const type: string = event.type;
  if (!type.startsWith("checkout.session.")) return new Response("ignored", { status: 200 });

  const s = event.data.object;
  const cvId: string | undefined = s.metadata?.cv_id;
  if (!cvId) return new Response("ignored: not a kindayz cv", { status: 200 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: cv } = await db.from("kindayz_cv").select("id,status,stripe_session_id").eq("id", cvId).maybeSingle();
  if (!cv || cv.stripe_session_id !== s.id) {
    console.error("session/cv mismatch", s.id, cvId);
    return new Response("ignored: mismatch", { status: 200 });
  }
  if (cv.status === "paid") return new Response("already paid", { status: 200 });

  if (type === "checkout.session.completed" || type === "checkout.session.async_payment_succeeded") {
    if (s.payment_status !== "paid") return new Response("not paid yet", { status: 200 });
    if (s.amount_total !== EXPECTED_AMOUNT || s.currency !== EXPECTED_CURRENCY) {
      console.error("unexpected amount", s.id, s.amount_total, s.currency);
      await db.from("kindayz_cv").update({ status: "payment_failed" }).eq("id", cvId);
      return new Response("amount mismatch", { status: 200 });
    }
    const { error } = await db.from("kindayz_cv").update({
      status: "paid",
      paid_at: new Date().toISOString(),
      stripe_payment_intent: typeof s.payment_intent === "string" ? s.payment_intent : null,
      amount_total: s.amount_total,
      currency: s.currency,
      livemode: event.livemode,
    }).eq("id", cvId);
    if (error) return new Response("storage error", { status: 500 });
    return new Response("paid", { status: 200 });
  }

  if (type === "checkout.session.expired") {
    await db.from("kindayz_cv").update({ status: "expired" }).eq("id", cvId).eq("status", "pending_payment");
    return new Response("expired", { status: 200 });
  }

  if (type === "checkout.session.async_payment_failed") {
    await db.from("kindayz_cv").update({ status: "payment_failed" }).eq("id", cvId);
    return new Response("failed", { status: 200 });
  }

  return new Response("ignored", { status: 200 });
});
