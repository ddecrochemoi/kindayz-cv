// Kindayz — page de la personne présentée, ouverte par un lien secret reçu par e-mail.
// Deux décisions indépendantes, modifiables à tout moment :
//   - le portrait : il lui convient, ou elle ne veut pas qu'il soit publié ;
//   - le contact : on peut lui écrire directement (il faut alors un compte), ou son proche fait l'intermédiaire.
// Elle peut aussi demander une correction à l'auteur. Ne renvoie jamais d'e-mail ni de donnée de paiement.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = "https://kindayz.app";
const ALLOWED_ORIGINS = [SITE, "https://www.kindayz.app"];
const TOKEN_RE = /^[a-f0-9]{64}$/;
const MAIL_FROM = "contact@kindayz.app";
const FIELDS = "id,owner_id,initial,city,first_name,status,validation_status,contact_mode,subject_user_id,author_name,correction_request,intention,relation,genre,caractere,passions,souvenir,defaut,gabarit,livemode";
// Le lien de l'auteur, dit du point de vue de la personne présentée.
const REL: Record<string, string> = {
  "Son ami": "votre ami", "Son amie": "votre amie", "Sa sœur": "votre sœur", "Son frère": "votre frère", "Sa mère": "votre mère", "Son père": "votre père",
  "Sa cousine": "votre cousine", "Son cousin": "votre cousin", "Sa collègue": "votre collègue", "Son collègue": "votre collègue", "Un autre proche": "un de vos proches",
};

// deno-lint-ignore no-explicit-any
type Db = any;

async function mailAuthor(db: Db, ownerId: string) {
  const key = Deno.env.get("KINDAYZ_BREVO_API_KEY") ?? Deno.env.get("BREVO_API_KEY") ?? "";
  if (!key || !ownerId) return;
  const { data } = await db.auth.admin.getUserById(ownerId);
  const to = data?.user?.email;
  if (!to) return;
  const link = `${SITE}/compte.html`;
  try {
    await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: "Kindayz", email: MAIL_FROM },
        to: [{ email: to }],
        subject: "Une correction est demandée sur votre CV Kindayz",
        textContent: `Bonjour,\n\nLa personne que vous avez présentée a lu son portrait et souhaite une correction. Vous trouverez sa demande dans votre espace :\n${link}\n\nL’équipe Kindayz`,
        htmlContent: `<div style="font-family:Georgia,serif;color:#381c29;max-width:520px;margin:auto;padding:24px;line-height:1.6"><h1 style="font-size:22px;color:#59263b">Une correction est demandée</h1><p>La personne que vous avez présentée a lu son portrait et souhaite une correction.</p><p><a href="${link}" style="display:inline-block;border-radius:50px;padding:14px 23px;background:#59263b;color:#fff;font-weight:700;text-decoration:none">Voir sa demande</a></p></div>`,
      }),
    });
  } catch (e) {
    console.error("correction mail error", (e as Error).message);
  }
}

// deno-lint-ignore no-explicit-any
function view(cv: any, contributions: unknown[] = [], pieces: unknown[] = []) {
  return {
    contributions,
    pieces,
    paused: cv.status === "paused",
    first_name: cv.first_name ?? null,
    initial: cv.initial ?? null,
    city: cv.city ?? null,
    validation: cv.validation_status,
    contact: cv.contact_mode,
    linked: !!cv.subject_user_id,
    author: { name: cv.author_name ?? null, relation: REL[cv.relation] ?? "un de vos proches" },
    correction: cv.correction_request ?? null,
    test: cv.livemode === false,
    cv: { intention: cv.intention, relation: cv.relation, genre: cv.genre, caractere: cv.caractere, passions: cv.passions, souvenir: cv.souvenir, defaut: cv.defaut, gabarit: cv.gabarit },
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

  // deno-lint-ignore no-explicit-any
  let b: any = {};
  let token = "";
  if (req.method === "GET") token = new URL(req.url).searchParams.get("token") ?? "";
  else {
    try { b = await req.json(); } catch { return out({ error: "invalid_input" }, 400); }
    token = typeof b.token === "string" ? b.token : "";
  }
  if (!TOKEN_RE.test(token)) return out({ error: "not_found" }, 404);

  const db: Db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: cv } = await db.from("kindayz_cv").select(FIELDS).eq("validation_token", token).maybeSingle();
  if (!cv || (cv.status !== "paid" && cv.status !== "paused")) return out({ error: "not_found" }, 404);
  // La personne voit aussi les ajouts des autres proches, une fois acceptés par l'auteur.
  const { data: adds } = await db.from("kindayz_contributions").select("relation,body").eq("cv_id", cv.id).eq("status", "approved").order("created_at", { ascending: true });
  const contributions = (adds ?? []).map((a: { relation: string; body: string }) => ({ relation: REL[a.relation] ?? "un de vos proches", body: a.body }));
  // Elle voit les photos et documents nets, pour décider en connaissance de cause (liens à durée courte).
  const { data: rows } = await db.from("kindayz_pieces").select("id,kind,name,path").eq("cv_id", cv.id).order("created_at", { ascending: true });
  // deno-lint-ignore no-explicit-any
  let pieces: any[] = [];
  if (rows?.length) {
    // deno-lint-ignore no-explicit-any
    const { data: signed } = await db.storage.from("kindayz-pieces").createSignedUrls(rows.map((r: any) => r.path), 3600);
    // deno-lint-ignore no-explicit-any
    pieces = rows.map((r: any, i: number) => ({ id: r.id, kind: r.kind, name: r.name, url: signed?.[i]?.signedUrl ?? null }));
  }
  if (req.method === "GET") return out(view(cv, contributions, pieces), 200);

  const patch: Record<string, unknown> = {};
  let correction = false;

  if (b.portrait !== undefined) {
    if (b.portrait !== "approve" && b.portrait !== "refuse") return out({ error: "invalid_input" }, 400);
    patch.validation_status = b.portrait === "approve" ? "validated" : "declined";
    patch.validation_decided_at = new Date().toISOString();
  }
  if (b.contact !== undefined) {
    if (b.contact === "via_author") patch.contact_mode = "via_author";
    else if (b.contact === "direct") {
      // Recevoir les messages demande un compte : on rattache celui de la personne connectée.
      const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
      const { data: auth } = jwt ? await db.auth.getUser(jwt) : { data: { user: null } };
      if (!auth?.user) return out({ error: "auth_required" }, 401);
      patch.contact_mode = "direct";
      patch.subject_user_id = auth.user.id;
    } else return out({ error: "invalid_input" }, 400);
  }
  // Elle seule met son portrait en pause (il disparaît du site, rien n'est supprimé) ou le remet en ligne.
  if (b.pause !== undefined) {
    if (typeof b.pause !== "boolean") return out({ error: "invalid_input" }, 400);
    patch.status = b.pause ? "paused" : "paid";
    patch.paused_at = b.pause ? new Date().toISOString() : null;
    if (b.pause && cv.status === "paid") {
      const reason = ["met_kindayz", "met_elsewhere", "break", "other"].includes(b.reason) ? b.reason : "other";
      await db.from("kindayz_outcomes").insert({ kind: "pause", reason, intention: cv.intention });
    }
  }
  // Elle seule décide d'afficher son prénom à la place de son initiale (chaîne vide : on revient à l'initiale).
  if (b.prenom !== undefined) {
    const p = typeof b.prenom === "string" ? b.prenom.trim() : "";
    if (p.length > 30) return out({ error: "invalid_input" }, 400);
    patch.first_name = p || null;
  }
  if (b.correction !== undefined) {
    const t = typeof b.correction === "string" ? b.correction.trim() : "";
    if (!t || t.length > 600) return out({ error: "invalid_correction" }, 400);
    patch.correction_request = t;
    patch.correction_requested_at = new Date().toISOString();
    correction = true;
  }
  if (!Object.keys(patch).length) return out({ error: "invalid_input" }, 400);

  const { data: upd, error } = await db.from("kindayz_cv").update(patch).eq("id", cv.id).select(FIELDS).single();
  if (error || !upd) return out({ error: "storage_failed" }, 500);
  if (correction) await mailAuthor(db, cv.owner_id);
  return out(view(upd, contributions, pieces), 200);
});
