// Kindayz — un proche invité complète un CV (anecdote ou avis), par un lien d'invitation donné par l'auteur.
// Deux ajouts au plus par CV (trois voix avec l'auteur). Chaque ajout attend l'accord de l'auteur avant d'apparaître.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = "https://kindayz.app";
const ALLOWED_ORIGINS = [SITE, "https://www.kindayz.app"];
const TOKEN_RE = /^[a-f0-9]{64}$/;
const MAIL_FROM = "contact@kindayz.app";
const MAX_CONTRIBUTIONS = 2;
const RELATIONS = ["Son ami", "Son amie", "Sa sœur", "Son frère", "Sa mère", "Son père", "Sa cousine", "Son cousin", "Sa collègue", "Son collègue", "Un autre proche"];

// deno-lint-ignore no-explicit-any
type Db = any;

function hook(text: string) {
  const first = (text.match(/^.*?[.!?…](?=\s|$)/) ?? [text])[0].trim();
  return first.length > 120 ? first.slice(0, 117).trimEnd() + "…" : first;
}

async function mailOwner(db: Db, ownerId: string | null) {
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
        subject: "Un proche a complété votre CV Kindayz",
        textContent: `Bonjour,\n\nUn proche que vous avez invité a ajouté sa voix à votre CV. Son texte n’apparaîtra qu’après votre accord :\n${link}\n\nL’équipe Kindayz`,
        htmlContent: `<div style="font-family:Georgia,serif;color:#381c29;max-width:520px;margin:auto;padding:24px;line-height:1.6"><h1 style="font-size:22px;color:#59263b">Un proche a complété votre CV</h1><p>Son texte n’apparaîtra qu’après votre accord.</p><p><a href="${link}" style="display:inline-block;border-radius:50px;padding:14px 23px;background:#59263b;color:#fff;font-weight:700;text-decoration:none">Lire et valider</a></p></div>`,
      }),
    });
  } catch (e) {
    console.error("contribution mail error", (e as Error).message);
  }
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
  if (req.method === "GET") token = new URL(req.url).searchParams.get("jeton") ?? "";
  else {
    try { b = await req.json(); } catch { return out({ error: "invalid_input" }, 400); }
    token = typeof b.jeton === "string" ? b.jeton : "";
  }
  if (!TOKEN_RE.test(token)) return out({ error: "not_found" }, 404);

  const db: Db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: cv } = await db.from("kindayz_cv").select("id,owner_id,subject_user_id,status,is_hidden,validation_status,intention,genre,relation,caractere").eq("invite_token", token).maybeSingle();
  if (!cv || cv.status !== "paid" || cv.is_hidden || cv.validation_status === "declined") return out({ error: "not_found" }, 404);
  const { count } = await db.from("kindayz_contributions").select("id", { count: "exact", head: true }).eq("cv_id", cv.id).neq("status", "rejected");
  const places = Math.max(0, MAX_CONTRIBUTIONS - (count ?? 0));

  if (req.method === "GET") {
    return out({ places, cv: { intention: cv.intention, genre: cv.genre === "Une femme" ? "f" : "m", relation: cv.relation, hook: hook(cv.caractere) } }, 200);
  }

  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth } = jwt ? await db.auth.getUser(jwt) : { data: { user: null } };
  const me: string | undefined = auth?.user?.id;
  if (!me) return out({ error: "auth_required" }, 401);
  if (me === cv.owner_id || me === cv.subject_user_id) return out({ error: "own_cv" }, 409);

  const relation = typeof b.relation === "string" ? b.relation.trim() : "";
  const body = typeof b.body === "string" ? b.body.trim() : "";
  if (!RELATIONS.includes(relation)) return out({ error: "invalid_relation" }, 400);
  if (body.length < 10 || body.length > 500) return out({ error: "invalid_body" }, 400);
  if (b.anonyme !== true) return out({ error: "confirmation_required" }, 400);

  const { data: mine } = await db.from("kindayz_contributions").select("id").eq("cv_id", cv.id).eq("contributor_id", me).maybeSingle();
  if (mine) return out({ error: "already_contributed" }, 409);
  if (places <= 0) return out({ error: "full" }, 409);

  const { error } = await db.from("kindayz_contributions").insert({ cv_id: cv.id, contributor_id: me, relation, body });
  if (error) return out({ error: "storage_failed" }, 500);
  await mailOwner(db, cv.owner_id);
  return out({ ok: true }, 200);
});
