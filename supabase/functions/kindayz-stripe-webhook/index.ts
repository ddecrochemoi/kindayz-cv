// Kindayz — webhook Stripe : seule source de vérité pour passer un CV à « payé ».
// Vérifie la signature (secret KINDAYZ_STRIPE_WEBHOOK_SECRET), le montant et la
// correspondance entre la session Stripe et le CV enregistré.
import { createClient } from "jsr:@supabase/supabase-js@2";

const EXPECTED_AMOUNT = 499;
const EXPECTED_CURRENCY = "eur";
const TOLERANCE_SECONDS = 300;

// E-mail de validation facultative envoyé à la personne présentée (via Brevo).
// Tant que MAIL_FROM est vide, aucun e-mail ne part : la demande reste « pending ».
const SITE = "https://kindayz.app";
const MAIL_FROM = ""; // adresse d'expédition vérifiée chez Brevo, à définir avec Nass
const MAIL_FROM_NAME = "Kindayz";

async function sendValidationEmail(to: string, token: string, test: boolean): Promise<boolean> {
  const apiKey = Deno.env.get("KINDAYZ_BREVO_API_KEY") ?? Deno.env.get("BREVO_API_KEY") ?? "";
  if (!MAIL_FROM || !apiKey) {
    console.log("validation email not sent: mail not configured");
    return false;
  }
  const link = `${SITE}/validation.html?token=${token}`;
  const testLine = test ? "Ceci est un envoi de test : aucun portrait n'est publié." : "";
  const textContent = [
    "Bonjour,",
    "",
    "Un proche a écrit un portrait de vous sur Kindayz. Ce portrait est anonyme : il ne contient ni votre nom, ni photo, ni coordonnées.",
    "",
    "Vous pouvez le lire ici, puis le valider ou le refuser :",
    link,
    "",
    "Si vous le validez, vos photos et les détails ajoutés pourront être visibles, et les personnes intéressées pourront vous écrire directement. Sinon, les messages restent adressés à la personne qui a écrit le portrait.",
    "",
    "Ce lien est personnel, ne le transférez pas.",
    testLine,
    "",
    "L'équipe Kindayz",
  ].join("\n");
  const htmlContent = `<div style="font-family:Georgia,serif;color:#381c29;max-width:520px;margin:auto;padding:24px;line-height:1.6">
<h1 style="font-size:22px;color:#59263b">Un proche a écrit un portrait de vous</h1>
<p>Ce portrait est anonyme : il ne contient ni votre nom, ni photo, ni coordonnées.</p>
<p>Vous pouvez le lire, puis le valider ou le refuser.</p>
<p><a href="${link}" style="display:inline-block;border-radius:50px;padding:14px 23px;background:#59263b;color:#fff;font-weight:700;text-decoration:none">Lire mon portrait</a></p>
<p>Si vous le validez, vos photos et les détails ajoutés pourront être visibles, et les personnes intéressées pourront vous écrire directement. Sinon, les messages restent adressés à la personne qui a écrit le portrait.</p>
<p style="font-size:13px;color:#6e4d32">Ce lien est personnel, ne le transférez pas. ${testLine}</p></div>`;
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: MAIL_FROM_NAME, email: MAIL_FROM },
        to: [{ email: to }],
        subject: "Un proche a écrit un portrait de vous sur Kindayz",
        textContent,
        htmlContent,
      }),
    });
    if (!res.ok) console.error("validation email failed", res.status);
    return res.ok;
  } catch (e) {
    console.error("validation email error", (e as Error).message);
    return false;
  }
}

function randomToken() {
  return hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
}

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
  const { data: cv } = await db.from("kindayz_cv").select("id,status,stripe_session_id,subject_email").eq("id", cvId).maybeSingle();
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

    // Validation facultative : seulement si le rédacteur a fourni l'e-mail de la personne.
    // Un échec d'envoi ne doit jamais remettre en cause le paiement.
    if (cv.subject_email) {
      const token = randomToken();
      const { error: vErr } = await db.from("kindayz_cv")
        .update({ validation_status: "pending", validation_token: token })
        .eq("id", cvId).is("validation_token", null);
      if (!vErr && await sendValidationEmail(cv.subject_email, token, event.livemode === false)) {
        await db.from("kindayz_cv").update({ validation_email_sent_at: new Date().toISOString() }).eq("id", cvId);
      }
    }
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
