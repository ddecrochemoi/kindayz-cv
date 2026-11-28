// Kindayz — publication d'un CV : soit offerte par le code de lancement, soit payée par Stripe Checkout.
// La clé Stripe reste côté serveur (secret KINDAYZ_STRIPE_SECRET_KEY). Le mode (test ou réel) suit la clé installée.
// Le rédacteur doit être connecté (Supabase Auth) : le CV est rattaché à son compte.
import { createClient } from "jsr:@supabase/supabase-js@2";

const TEST_PRICE = "price_1UgShIGmb3FMCszJ5t9FkIoi"; // CV du lien Kindayz — 4,99 € TTC (mode test)
const LIVE_PRICE = "price_1UgsBEGmb3FMCszJVGj4Thpl"; // CV du lien Kindayz — 4,99 € TTC (réel, compte Stripe becool)
const SITE = "https://kindayz.app";
const ALLOWED_ORIGINS = [SITE, "https://www.kindayz.app"];
const MAIL_FROM = "contact@kindayz.app";

// Offre de lancement : première publication offerte avec le code, jusqu'au 31 décembre 2026 inclus (heure de Paris).
const PROMO_CODE = "KINDAYZ27";
const PROMO_END = Date.parse("2026-12-31T22:59:59Z");

const INTENTIONS = ["Rencontre amoureuse", "Rencontre amicale"];
const GENRES = ["Une femme", "Un homme"];

function cors(origin: string | null) {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : SITE;
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Vary": "Origin",
  };
}

function json(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(origin) },
  });
}

function text(v: unknown, max: number, required: boolean): string | null {
  if (typeof v !== "string") {
    if (required) throw new Error("champ manquant");
    return null;
  }
  const s = v.trim();
  if (!s) {
    if (required) throw new Error("champ manquant");
    return null;
  }
  if (s.length > max) throw new Error("champ trop long");
  return s;
}

function hex(buf: ArrayBuffer) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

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

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return json({ error: "origin_not_allowed" }, 403, origin);

  const stripeKey = Deno.env.get("KINDAYZ_STRIPE_SECRET_KEY") ?? "";
  const liveKey = stripeKey.startsWith("sk_live_") || stripeKey.startsWith("rk_live_");
  const testKey = stripeKey.startsWith("sk_test_") || stripeKey.startsWith("rk_test_");
  const promoActive = Date.now() <= PROMO_END;

  // État public du service : le site s'en sert pour afficher (ou non) le paiement et l'offre.
  if (req.method === "GET") {
    return json({ payment: liveKey && LIVE_PRICE ? "live" : testKey ? "test" : "off", promo_active: promoActive }, 200, origin);
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, origin);

  let row: Record<string, unknown>;
  let promo = "";
  let wantsTest = false;
  try {
    const b = await req.json();
    const intention = text(b.intention, 60, true)!;
    const genre = text(b.genre, 60, true)!;
    if (!INTENTIONS.includes(intention) || !GENRES.includes(genre)) throw new Error("valeur invalide");
    // E-mail facultatif : seulement si le rédacteur veut proposer la validation à la personne.
    const email = text(b.courriel, 254, false);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("e-mail invalide");
    if (b.anonyme !== true) throw new Error("confirmation d'anonymat manquante");
    promo = (text(b.code_promo, 40, false) ?? "").toUpperCase();
    wantsTest = b.test === true;
    row = {
      intention,
      genre,
      relation: text(b.relation, 60, true),
      caractere: text(b.caractere, 500, true),
      passions: text(b.passions, 500, true),
      souvenir: text(b.souvenir, 500, false),
      defaut: text(b.defaut, 120, false),
      gabarit: text(b.gabarit, 60, true),
      subject_email: email,
      author_name: text(b.prenom_auteur, 40, false),
      // Initiale du prénom (le mystère reste entier) et ville, pour les rencontres près de chez soi.
      initial: (text(b.initiale, 40, false) ?? "").replace(/[^\p{L}]/gu, "").slice(0, 1).toUpperCase() || null,
      city: text(b.ville, 60, false),
      no_identifying_details: true,
    };
  } catch (e) {
    return json({ error: "invalid_input", detail: (e as Error).message }, 400, origin);
  }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth } = jwt ? await db.auth.getUser(jwt) : { data: { user: null } };
  const user = auth?.user;
  if (!user) return json({ error: "auth_required" }, 401, origin);
  row.owner_id = user.id;

  // Anti-abus : au plus 20 CV créés par compte sur 24 heures (payés ou non).
  const dayAgo = new Date(Date.now() - 86400000).toISOString();
  const { count } = await db.from("kindayz_cv").select("id", { count: "exact", head: true }).eq("owner_id", user.id).gte("created_at", dayAgo);
  if ((count ?? 0) >= 20) return json({ error: "too_many_requests" }, 429, origin);

  // ---- Offre de lancement : première publication offerte, sans passer par Stripe ----
  if (promo) {
    if (promo !== PROMO_CODE) return json({ error: "invalid_promo" }, 400, origin);
    if (!promoActive) return json({ error: "promo_expired" }, 400, origin);
    const { count: published } = await db.from("kindayz_cv").select("id", { count: "exact", head: true })
      .eq("owner_id", user.id).in("status", ["paid", "paused"]).eq("livemode", true);
    if ((published ?? 0) > 0) return json({ error: "promo_already_used" }, 409, origin);

    const token = row.subject_email ? hex(crypto.getRandomValues(new Uint8Array(32)).buffer) : null;
    const { data: free, error: freeErr } = await db.from("kindayz_cv").insert({
      ...row,
      status: "paid",
      paid_at: new Date().toISOString(),
      amount_total: 0,
      currency: "eur",
      livemode: true,
      promo_code: PROMO_CODE,
      validation_status: token ? "pending" : "not_requested",
      validation_token: token,
    }).select("id").single();
    if (freeErr || !free) {
      console.error("free insert failed", freeErr);
      return json({ error: "storage_failed" }, 500, origin);
    }
    if (token && await sendValidationEmail(row.subject_email as string, token, row.author_name as string | null, row.relation as string)) {
      await db.from("kindayz_cv").update({ validation_email_sent_at: new Date().toISOString() }).eq("id", free.id);
    }
    return json({ url: `${SITE}/compte.html?offert=1`, free: true }, 200, origin);
  }

  // ---- Publication payante : Stripe Checkout ----
  // Paiement réel dès que la clé réelle et le prix réel sont en place ; sinon mode test, sur demande explicite.
  let priceId = "";
  if (liveKey && LIVE_PRICE) priceId = LIVE_PRICE;
  else if (testKey && wantsTest) priceId = TEST_PRICE;
  if (!priceId) return json({ error: "payment_not_available" }, 503, origin);

  const { data: cv, error: insErr } = await db.from("kindayz_cv").insert(row).select("id").single();
  if (insErr || !cv) {
    console.error("insert failed", insErr);
    return json({ error: "storage_failed" }, 500, origin);
  }

  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("locale", "fr");
  params.set("line_items[0][price]", priceId);
  params.set("line_items[0][quantity]", "1");
  params.set("client_reference_id", cv.id);
  params.set("metadata[cv_id]", cv.id);
  params.set("payment_intent_data[metadata][cv_id]", cv.id);
  if (user.email) params.set("customer_email", user.email);
  params.set("success_url", `${SITE}/compte.html?session_id={CHECKOUT_SESSION_ID}`);
  params.set("cancel_url", `${SITE}/paiement-annule.html`);

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${stripeKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Idempotency-Key": `kindayz-cv-${cv.id}`,
    },
    body: params,
  });
  const session = await res.json();
  if (!res.ok || !session.url) {
    console.error("stripe session failed", res.status, session?.error?.message);
    await db.from("kindayz_cv").update({ status: "payment_failed" }).eq("id", cv.id);
    return json({ error: "checkout_failed" }, 502, origin);
  }

  await db.from("kindayz_cv").update({ stripe_session_id: session.id, livemode: session.livemode }).eq("id", cv.id);
  return json({ url: session.url }, 200, origin);
});
