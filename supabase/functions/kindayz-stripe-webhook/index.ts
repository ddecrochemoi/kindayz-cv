// Kindayz — webhook Stripe : seule source de vérité pour passer un CV à « payé ».
// Vérifie la signature (secret KINDAYZ_STRIPE_WEBHOOK_SECRET), le montant et la
// correspondance entre la session Stripe et le CV enregistré.
import { createClient } from "jsr:@supabase/supabase-js@2";

const EXPECTED_AMOUNT = 499;
const EXPECTED_CURRENCY = "eur";
const TOLERANCE_SECONDS = 300;

// E-mail de validation facultative envoyé à la personne présentée (via Brevo).
// Domaine kindayz.app authentifié chez Brevo (DKIM + DMARC) le 28/11/2026.
const SITE = "https://kindayz.app";
const MAIL_FROM = "contact@kindayz.app";

// Le lien de l'auteur, dit du point de vue de la personne présentée.
const REL: Record<string, string> = {
  "Son ami": "votre ami", "Son amie": "votre amie", "Sa sœur": "votre sœur", "Son frère": "votre frère", "Sa mère": "votre mère", "Son père": "votre père",
  "Sa cousine": "votre cousine", "Son cousin": "votre cousin", "Sa collègue": "votre collègue", "Son collègue": "votre collègue", "Un autre proche": "un de vos proches",
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

// E-mail à la personne présentée : il dit qui a écrit le portrait (prénom et lien), jamais au public.
async function sendValidationEmail(to: string, token: string, authorName: string | null, relation: string): Promise<boolean> {
  const apiKey = Deno.env.get("KINDAYZ_BREVO_API_KEY") ?? Deno.env.get("BREVO_API_KEY") ?? "";
  if (!apiKey) return false;
  const link = `${SITE}/validation.html?token=${token}`;
  const rel = REL[relation] ?? "un de vos proches";
  const who = authorName ? `${authorName}, ${rel},` : rel.charAt(0).toUpperCase() + rel.slice(1);
  const explain = "Vous pouvez le lire, dire s’il vous convient, demander une correction, et choisir si l’on peut vous écrire directement ou si votre proche fait l’intermédiaire. Vous pourrez changer d’avis à tout moment avec ce même lien.";
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: "Kindayz", email: MAIL_FROM },
        to: [{ email: to }],
        subject: authorName ? `${authorName} a écrit un portrait de vous sur Kindayz` : "Un proche a écrit un portrait de vous sur Kindayz",
        textContent: `Bonjour,\n\n${who} a écrit un portrait de vous sur Kindayz. Le texte est anonyme : il ne contient ni votre nom, ni vos coordonnées. Si des photos y sont jointes, elles restent floutées tant que vous n’avez pas dit oui.\n\nLisez-le ici :\n${link}\n\n${explain}\n\nCe lien est personnel, ne le transférez pas.\n\nL'équipe Kindayz`,
        htmlContent: `<div style="font-family:Georgia,serif;color:#381c29;max-width:520px;margin:auto;padding:24px;line-height:1.6"><h1 style="font-size:22px;color:#59263b">${esc(who)} a écrit un portrait de vous</h1><p>Le texte est anonyme : il ne contient ni votre nom, ni vos coordonnées. Si des photos y sont jointes, elles restent floutées tant que vous n’avez pas dit oui.</p><p><a href="${link}" style="display:inline-block;border-radius:50px;padding:14px 23px;background:#59263b;color:#fff;font-weight:700;text-decoration:none">Lire mon portrait</a></p><p>${explain}</p><p style="font-size:13px;color:#6e4d32">Ce lien est personnel, ne le transférez pas.</p></div>`,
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
  const { data: cv } = await db.from("kindayz_cv").select("id,status,stripe_session_id,subject_email,author_name,relation").eq("id", cvId).maybeSingle();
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
      if (!vErr && await sendValidationEmail(cv.subject_email, token, cv.author_name, cv.relation)) {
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
