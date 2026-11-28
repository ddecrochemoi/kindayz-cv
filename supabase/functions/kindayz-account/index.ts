// Kindayz — « Mon espace » : le rédacteur connecté liste et modifie ses propres CV.
// Authentification : jeton Supabase Auth de l'utilisateur (Authorization: Bearer …).
// Ne renvoie jamais les données de paiement ni le jeton de validation.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = "https://kindayz.app";
const ALLOWED_ORIGINS = [SITE, "https://www.kindayz.app"];
const FIELDS = "id,created_at,updated_at,status,paid_at,livemode,validation_status,contact_mode,correction_request,author_name,subject_email,intention,relation,genre,caractere,passions,souvenir,defaut,gabarit";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function text(v: unknown, max: number, required: boolean): string | null {
  if (typeof v !== "string" || !v.trim()) {
    if (required) throw new Error("champ manquant");
    return null;
  }
  const s = v.trim();
  if (s.length > max) throw new Error("champ trop long");
  return s;
}

// deno-lint-ignore no-explicit-any
function view(cv: any) {
  const { subject_email, livemode, ...rest } = cv;
  return { ...rest, test: livemode === false, validation_email: subject_email ? subject_email.replace(/^(.).*(@.*)$/, "$1•••$2") : null };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.includes(origin) ? origin : SITE,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Vary": "Origin",
  };
  const out = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return out({ error: "origin_not_allowed" }, 403);
  if (req.method !== "GET" && req.method !== "POST") return out({ error: "method_not_allowed" }, 405);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth } = jwt ? await db.auth.getUser(jwt) : { data: { user: null } };
  const user = auth?.user;
  if (!user) return out({ error: "auth_required" }, 401);

  if (req.method === "GET") {
    const { data, error } = await db.from("kindayz_cv").select(FIELDS)
      .eq("owner_id", user.id).order("created_at", { ascending: false }).limit(50);
    if (error) return out({ error: "storage_failed" }, 500);
    return out({ email: user.email ?? null, cvs: (data ?? []).map(view) }, 200);
  }

  // POST : modification du texte d'un de ses CV.
  let id = "";
  let patch: Record<string, unknown>;
  try {
    const b = await req.json();
    id = typeof b.id === "string" ? b.id : "";
    if (!UUID_RE.test(id)) throw new Error("identifiant invalide");
    patch = {
      caractere: text(b.caractere, 500, true),
      passions: text(b.passions, 500, true),
      souvenir: text(b.souvenir, 500, false),
      defaut: text(b.defaut, 120, false),
      updated_at: new Date().toISOString(),
    };
  } catch (e) {
    return out({ error: "invalid_input", detail: (e as Error).message }, 400);
  }

  const { data: cv } = await db.from("kindayz_cv").select("id,validation_status").eq("id", id).eq("owner_id", user.id).maybeSingle();
  if (!cv) return out({ error: "not_found" }, 404);
  // Un texte modifié après validation doit être relu par la personne : la validation repasse en attente.
  if (cv.validation_status === "validated") {
    patch.validation_status = "pending";
    patch.validation_decided_at = null;
  }
  // Le texte a été retouché : la demande de correction est considérée comme traitée.
  patch.correction_request = null;
  patch.correction_requested_at = null;
  const { data: upd, error } = await db.from("kindayz_cv").update(patch).eq("id", id).eq("owner_id", user.id).select(FIELDS).single();
  if (error || !upd) return out({ error: "storage_failed" }, 500);
  return out({ cv: view(upd) }, 200);
});
