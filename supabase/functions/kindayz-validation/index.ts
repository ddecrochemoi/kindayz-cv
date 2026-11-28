// Kindayz — validation facultative du portrait par la personne présentée.
// Accès par lien secret (jeton aléatoire envoyé par e-mail). GET : lire le portrait.
// POST : valider ou refuser. Ne renvoie jamais l'e-mail ni les données de paiement.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = "https://kindayz.app";
const ALLOWED_ORIGINS = [SITE, "https://www.kindayz.app"];
const TOKEN_RE = /^[a-f0-9]{64}$/;
const FIELDS = "id,status,validation_status,intention,relation,genre,caractere,passions,souvenir,defaut,gabarit,livemode";

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.includes(origin) ? origin : SITE,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Vary": "Origin",
  };
  const out = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return out({ error: "origin_not_allowed" }, 403);

  let token = "";
  let decision = "";
  if (req.method === "GET") {
    token = new URL(req.url).searchParams.get("token") ?? "";
  } else if (req.method === "POST") {
    try {
      const b = await req.json();
      token = typeof b.token === "string" ? b.token : "";
      decision = typeof b.decision === "string" ? b.decision : "";
    } catch {
      return out({ error: "invalid_input" }, 400);
    }
    if (decision !== "validate" && decision !== "decline") return out({ error: "invalid_input" }, 400);
  } else {
    return out({ error: "method_not_allowed" }, 405);
  }
  if (!TOKEN_RE.test(token)) return out({ error: "not_found" }, 404);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: cv } = await db.from("kindayz_cv").select(FIELDS).eq("validation_token", token).maybeSingle();
  if (!cv || cv.status !== "paid") return out({ error: "not_found" }, 404);

  let validation = cv.validation_status;
  if (req.method === "POST") {
    if (validation !== "pending") return out({ error: "already_decided", validation }, 409);
    validation = decision === "validate" ? "validated" : "declined";
    const { data: upd, error } = await db.from("kindayz_cv")
      .update({ validation_status: validation, validation_decided_at: new Date().toISOString() })
      .eq("id", cv.id).eq("validation_status", "pending").select("id");
    if (error) return out({ error: "storage_failed" }, 500);
    if (!upd?.length) return out({ error: "already_decided" }, 409);
  }

  return out({
    validation,
    test: cv.livemode === false,
    cv: {
      intention: cv.intention,
      relation: cv.relation,
      genre: cv.genre,
      caractere: cv.caractere,
      passions: cv.passions,
      souvenir: cv.souvenir,
      defaut: cv.defaut,
      gabarit: cv.gabarit,
    },
  }, 200);
});
