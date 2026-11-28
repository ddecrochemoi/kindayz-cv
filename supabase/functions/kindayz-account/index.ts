// Kindayz — « Mon espace » : le rédacteur connecté liste et modifie ses propres CV,
// invite des proches à les compléter et valide leurs ajouts.
// Authentification : jeton Supabase Auth de l'utilisateur (Authorization: Bearer …).
// Ne renvoie jamais les données de paiement ni le jeton de validation.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = "https://kindayz.app";
const ALLOWED_ORIGINS = [SITE, "https://www.kindayz.app"];
const FIELDS = "id,created_at,updated_at,status,paid_at,livemode,validation_status,contact_mode,correction_request,author_name,invite_token,subject_email,initial,city,first_name,intention,relation,genre,caractere,passions,souvenir,defaut,gabarit";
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
function view(cv: any, contributions: unknown[] = [], pieces: unknown[] = []) {
  const { subject_email, livemode, invite_token, ...rest } = cv;
  return {
    ...rest,
    test: livemode === false,
    validation_email: subject_email ? subject_email.replace(/^(.).*(@.*)$/, "$1•••$2") : null,
    invite_url: invite_token ? `${SITE}/contribuer.html?jeton=${invite_token}` : null,
    contributions,
    pieces,
  };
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

  // Ajouts des proches (hors ajouts refusés) pour une liste de CV.
  async function contributionsFor(ids: string[]) {
    const map: Record<string, unknown[]> = {};
    if (!ids.length) return map;
    const { data } = await db.from("kindayz_contributions").select("id,cv_id,relation,body,status,created_at").in("cv_id", ids).neq("status", "rejected").order("created_at", { ascending: true });
    for (const c of data ?? []) (map[c.cv_id] ??= []).push({ id: c.id, relation: c.relation, body: c.body, status: c.status });
    return map;
  }

  // Pièces jointes : l'auteur voit ses propres fichiers nets, par des liens à durée courte.
  async function piecesFor(ids: string[]) {
    const map: Record<string, unknown[]> = {};
    if (!ids.length) return map;
    const { data } = await db.from("kindayz_pieces").select("id,cv_id,kind,name,path").in("cv_id", ids).order("created_at", { ascending: true });
    const rows = data ?? [];
    if (!rows.length) return map;
    const { data: signed } = await db.storage.from("kindayz-pieces").createSignedUrls(rows.map((r) => r.path), 3600);
    rows.forEach((r, i) => (map[r.cv_id] ??= []).push({ id: r.id, kind: r.kind, name: r.name, url: signed?.[i]?.signedUrl ?? null }));
    return map;
  }

  if (req.method === "GET") {
    const { data, error } = await db.from("kindayz_cv").select(FIELDS)
      .eq("owner_id", user.id).order("created_at", { ascending: false }).limit(50);
    if (error) return out({ error: "storage_failed" }, 500);
    const ids = (data ?? []).map((c) => c.id);
    const [map, files] = await Promise.all([contributionsFor(ids), piecesFor(ids)]);
    return out({ email: user.email ?? null, cvs: (data ?? []).map((c) => view(c, map[c.id] ?? [], files[c.id] ?? [])) }, 200);
  }

  // deno-lint-ignore no-explicit-any
  let b: any;
  try { b = await req.json(); } catch { return out({ error: "invalid_input" }, 400); }

  // Inviter un proche : crée (une fois) le lien d'invitation du CV. Avec renew, l'ancien lien cesse de fonctionner.
  if (b.action === "invite") {
    if (typeof b.id !== "string" || !UUID_RE.test(b.id)) return out({ error: "invalid_input" }, 400);
    const { data: cv } = await db.from("kindayz_cv").select("id,status,invite_token").eq("id", b.id).eq("owner_id", user.id).maybeSingle();
    if (!cv || cv.status !== "paid") return out({ error: "not_found" }, 404);
    let token = cv.invite_token;
    if (!token || b.renew === true) {
      token = [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, "0")).join("");
      const { error } = await db.from("kindayz_cv").update({ invite_token: token }).eq("id", cv.id);
      if (error) return out({ error: "storage_failed" }, 500);
    }
    return out({ invite_url: `${SITE}/contribuer.html?jeton=${token}` }, 200);
  }

  // Supprimer un de ses CV, pour de bon : texte, voix, fichiers et échanges. La raison nourrit un suivi anonyme.
  if (b.action === "delete") {
    if (typeof b.id !== "string" || !UUID_RE.test(b.id)) return out({ error: "invalid_input" }, 400);
    const reason = ["met_kindayz", "met_elsewhere", "break", "other"].includes(b.reason) ? b.reason : "other";
    const { data: cv } = await db.from("kindayz_cv").select("id,intention,status").eq("id", b.id).eq("owner_id", user.id).maybeSingle();
    if (!cv) return out({ error: "not_found" }, 404);
    const { data: files } = await db.from("kindayz_pieces").select("path,blur_path").eq("cv_id", cv.id);
    const paths = (files ?? []).flatMap((f) => [f.path, f.blur_path]).filter(Boolean);
    if (paths.length) await db.storage.from("kindayz-pieces").remove(paths);
    const { error } = await db.from("kindayz_cv").delete().eq("id", cv.id).eq("owner_id", user.id);
    if (error) return out({ error: "storage_failed" }, 500);
    if (cv.status === "paid" || cv.status === "paused") await db.from("kindayz_outcomes").insert({ kind: "delete", reason, intention: cv.intention });
    return out({ ok: true }, 200);
  }

  // Accepter ou refuser l'ajout d'un proche.
  if (b.action === "moderate") {
    if (typeof b.contribution_id !== "string" || !UUID_RE.test(b.contribution_id) || (b.decision !== "approve" && b.decision !== "reject")) return out({ error: "invalid_input" }, 400);
    const { data: c } = await db.from("kindayz_contributions").select("id,cv_id,kindayz_cv(owner_id,validation_status)").eq("id", b.contribution_id).maybeSingle();
    // deno-lint-ignore no-explicit-any
    const cv = (c as any)?.kindayz_cv;
    if (!c || !cv || cv.owner_id !== user.id) return out({ error: "not_found" }, 404);
    const { error } = await db.from("kindayz_contributions").update({ status: b.decision === "approve" ? "approved" : "rejected", decided_at: new Date().toISOString() }).eq("id", c.id);
    if (error) return out({ error: "storage_failed" }, 500);
    // Un texte ajouté après validation doit être relu par la personne : la validation repasse en attente.
    if (b.decision === "approve" && cv.validation_status === "validated") {
      await db.from("kindayz_cv").update({ validation_status: "pending", validation_decided_at: null }).eq("id", c.cv_id);
    }
    return out({ ok: true }, 200);
  }

  // Par défaut : modification du texte d'un de ses CV.
  let id = "";
  let patch: Record<string, unknown>;
  try {
    id = typeof b.id === "string" ? b.id : "";
    if (!UUID_RE.test(id)) throw new Error("identifiant invalide");
    patch = {
      caractere: text(b.caractere, 500, true),
      passions: text(b.passions, 500, true),
      souvenir: text(b.souvenir, 500, false),
      defaut: text(b.defaut, 120, false),
      updated_at: new Date().toISOString(),
    };
    // Ville et initiale : facultatives ici, pour compléter un CV créé avant qu'elles existent.
    if (b.ville !== undefined) patch.city = text(b.ville, 60, false);
    if (b.initiale !== undefined) patch.initial = (text(b.initiale, 40, false) ?? "").replace(/[^\p{L}]/gu, "").slice(0, 1).toUpperCase() || null;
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
  const [map, files] = await Promise.all([contributionsFor([id]), piecesFor([id])]);
  return out({ cv: view(upd, map[id] ?? [], files[id] ?? []) }, 200);
});
