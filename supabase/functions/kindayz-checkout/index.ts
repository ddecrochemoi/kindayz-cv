// Kindayz — crée le CV en attente de paiement puis une session Stripe Checkout.
// La clé Stripe reste côté serveur (secret KINDAYZ_STRIPE_SECRET_KEY).
// Le rédacteur doit être connecté (Supabase Auth) : le CV est rattaché à son compte.
import { createClient } from "jsr:@supabase/supabase-js@2";

const PRICE_ID = "price_1UgShIGmb3FMCszJ5t9FkIoi"; // CV du lien Kindayz — 4,99 € TTC
const SITE = "https://kindayz.app";
const ALLOWED_ORIGINS = [SITE, "https://www.kindayz.app"];

const INTENTIONS = ["Rencontre amoureuse", "Rencontre amicale"];
const GENRES = ["Une femme", "Un homme"];

function cors(origin: string | null) {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : SITE;
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Vary": "Origin",
  };
}

function json(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...cors(origin) },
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

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, origin);
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return json({ error: "origin_not_allowed" }, 403, origin);

  const stripeKey = Deno.env.get("KINDAYZ_STRIPE_SECRET_KEY") ?? "";
  if (!stripeKey) return json({ error: "payment_not_configured" }, 503, origin);
  // Garde-fou : tant que le parcours n'est pas validé, seules les clés de test sont acceptées.
  if (!stripeKey.startsWith("sk_test_") && !stripeKey.startsWith("rk_test_")) {
    return json({ error: "live_mode_disabled" }, 503, origin);
  }

  let row: Record<string, unknown>;
  try {
    const b = await req.json();
    const intention = text(b.intention, 60, true)!;
    const genre = text(b.genre, 60, true)!;
    if (!INTENTIONS.includes(intention) || !GENRES.includes(genre)) throw new Error("valeur invalide");
    // E-mail facultatif : seulement si le rédacteur veut proposer la validation à la personne.
    const email = text(b.courriel, 254, false);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("e-mail invalide");
    if (b.anonyme !== true) throw new Error("confirmation d'anonymat manquante");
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

  const { data: cv, error: insErr } = await db.from("kindayz_cv").insert(row).select("id").single();
  if (insErr || !cv) {
    console.error("insert failed", insErr);
    return json({ error: "storage_failed" }, 500, origin);
  }

  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("locale", "fr");
  params.set("line_items[0][price]", PRICE_ID);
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
  if (session.livemode) {
    return json({ error: "live_mode_disabled" }, 503, origin);
  }

  await db.from("kindayz_cv").update({ stripe_session_id: session.id, livemode: session.livemode }).eq("id", cv.id);
  return json({ url: session.url }, 200, origin);
});
