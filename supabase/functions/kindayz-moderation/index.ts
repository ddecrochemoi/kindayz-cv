// Kindayz — modération par l'éditeur du site.
//   POST {hook, cv_id, kind}      appelé par la base à chaque publication, modification, voix ou fichier :
//                                 envoie une alerte par e-mail à l'éditeur, avec un lien secret propre au CV.
//   GET  ?jeton=<lien secret>     ce que l'éditeur voit : textes, voix, fichiers nets, état.
//   POST {jeton, action}          'hide' retire le CV du site, 'show' le remet, 'remove_piece' supprime un fichier.
// Le lien ne fait rien tout seul : chaque action demande un clic sur la page (les messageries ouvrent les liens d'avance).
import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = "https://kindayz.app";
const ALLOWED_ORIGINS = [SITE, "https://www.kindayz.app"];
const ADMIN = "contact@kindayz.app";
const BUCKET = "kindayz-pieces";
const TOKEN_RE = /^[a-f0-9]{64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const FIELDS = "id,owner_id,status,is_hidden,livemode,validation_status,intention,relation,genre,caractere,passions,souvenir,defaut,gabarit,created_at,moderation_token";
const KINDS: Record<string, string> = {
  cv: "Nouveau CV publié",
  edit: "Texte d’un CV modifié",
  voice: "Une voix ajoutée à un CV",
  piece: "Un fichier joint à un CV",
};

// deno-lint-ignore no-explicit-any
type Db = any;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// deno-lint-ignore no-explicit-any
async function alert(db: Db, cv: any, kind: string) {
  const key = Deno.env.get("KINDAYZ_BREVO_API_KEY") ?? Deno.env.get("BREVO_API_KEY") ?? "";
  if (!key) return false;
  const [{ data: voices }, { data: files }] = await Promise.all([
    db.from("kindayz_contributions").select("relation,body").eq("cv_id", cv.id).eq("status", "approved").order("created_at", { ascending: true }),
    db.from("kindayz_pieces").select("kind,name").eq("cv_id", cv.id).order("created_at", { ascending: true }),
  ]);
  const link = `${SITE}/moderation.html?jeton=${cv.moderation_token}`;
  const rows: [string, string][] = [["Intention", cv.intention], ["Présenté par", cv.relation], ["Son caractère", cv.caractere], ["Ce qu’il ou elle aime", cv.passions]];
  if (cv.souvenir) rows.push(["Un souvenir", cv.souvenir]);
  if (cv.defaut) rows.push(["Son petit défaut", cv.defaut]);
  for (const v of voices ?? []) rows.push([`${v.relation} ajoute`, v.body]);
  if (files?.length) rows.push(["Fichiers joints", files.map((f: { kind: string; name: string }) => `${f.kind} — ${f.name}`).join(" ; ")]);
  const title = KINDS[kind] ?? "Activité sur un CV";
  const test = cv.livemode === false ? " (mode test)" : "";
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: "Kindayz", email: ADMIN },
        to: [{ email: ADMIN }],
        // Pas de réécriture des liens par Brevo : le lien secret doit pointer directement vers kindayz.app.
        headers: { "X-Mailin-Track": "false", "X-Mailin-Track-Clicks": "false", "X-Mailin-Track-Opens": "false" },
        subject: `[Kindayz] ${title}${test}`,
        textContent: `${title}${test}\n\n${rows.map(([l, v]) => `${l} : ${v}`).join("\n\n")}\n\nLire, masquer ou retirer un fichier :\n${link}\n\nCe lien est réservé à l’éditeur du site : ne le transférez pas.`,
        htmlContent: `<div style="font-family:Georgia,serif;color:#381c29;max-width:560px;margin:auto;padding:24px;line-height:1.6"><h1 style="font-size:21px;color:#59263b">${esc(title)}${test}</h1>${rows.map(([l, v]) => `<p><strong>${esc(l)}</strong><br>${esc(v)}</p>`).join("")}<p><a href="${link}" style="display:inline-block;border-radius:50px;padding:13px 22px;background:#59263b;color:#fff;font-weight:700;text-decoration:none">Lire, masquer ou retirer un fichier</a></p><p style="font-size:13px;color:#6e4d32">Ce lien est réservé à l’éditeur du site : ne le transférez pas.</p></div>`,
      }),
    });
    if (!res.ok) console.error("moderation mail failed", res.status);
    return res.ok;
  } catch (e) {
    console.error("moderation mail error", (e as Error).message);
    return false;
  }
}

// L'auteur est prévenu quand son CV est retiré du site ou remis en ligne par l'éditeur.
async function tellOwner(db: Db, ownerId: string | null, hidden: boolean) {
  const key = Deno.env.get("KINDAYZ_BREVO_API_KEY") ?? Deno.env.get("BREVO_API_KEY") ?? "";
  if (!key || !ownerId) return;
  const { data } = await db.auth.admin.getUserById(ownerId);
  const to = data?.user?.email;
  if (!to) return;
  const title = hidden ? "Votre CV Kindayz a été retiré du site" : "Votre CV Kindayz est de nouveau en ligne";
  const body = hidden
    ? "Après relecture, l’équipe Kindayz a retiré du site l’un de vos CV : il ne respecte pas nos règles (par exemple un élément permettant d’identifier la personne, ou un contenu inapproprié). Rien n’est supprimé : vous le retrouvez dans votre espace, où vous pouvez le corriger. Pour toute question ou pour demander sa remise en ligne, répondez à cet e-mail."
    : "Après relecture, l’équipe Kindayz a remis en ligne votre CV. Il est de nouveau visible sur le site.";
  const link = `${SITE}/compte.html`;
  try {
    await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: "Kindayz", email: ADMIN },
        replyTo: { email: ADMIN },
        to: [{ email: to }],
        subject: title,
        textContent: `Bonjour,\n\n${body}\n\nVotre espace : ${link}\n\nL’équipe Kindayz`,
        htmlContent: `<div style="font-family:Georgia,serif;color:#381c29;max-width:520px;margin:auto;padding:24px;line-height:1.6"><h1 style="font-size:22px;color:#59263b">${esc(title)}</h1><p>${esc(body)}</p><p><a href="${link}" style="display:inline-block;border-radius:50px;padding:14px 23px;background:#59263b;color:#fff;font-weight:700;text-decoration:none">Ouvrir mon espace</a></p></div>`,
      }),
    });
  } catch (e) {
    console.error("owner mail error", (e as Error).message);
  }
}

// deno-lint-ignore no-explicit-any
async function view(db: Db, cv: any) {
  const [{ data: voices }, { data: rows }] = await Promise.all([
    db.from("kindayz_contributions").select("relation,body,status").eq("cv_id", cv.id).neq("status", "rejected").order("created_at", { ascending: true }),
    db.from("kindayz_pieces").select("id,kind,name,path").eq("cv_id", cv.id).order("created_at", { ascending: true }),
  ]);
  // deno-lint-ignore no-explicit-any
  let pieces: any[] = [];
  if (rows?.length) {
    // deno-lint-ignore no-explicit-any
    const { data: signed } = await db.storage.from(BUCKET).createSignedUrls(rows.map((r: any) => r.path), 3600);
    // deno-lint-ignore no-explicit-any
    pieces = rows.map((r: any, i: number) => ({ id: r.id, kind: r.kind, name: r.name, url: signed?.[i]?.signedUrl ?? null }));
  }
  return {
    hidden: cv.is_hidden === true,
    published: cv.status === "paid",
    test: cv.livemode === false,
    validation: cv.validation_status,
    created_at: cv.created_at,
    cv: { intention: cv.intention, relation: cv.relation, genre: cv.genre, caractere: cv.caractere, passions: cv.passions, souvenir: cv.souvenir, defaut: cv.defaut, gabarit: cv.gabarit },
    voices: voices ?? [],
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
    "Access-Control-Allow-Headers": "content-type",
    "Vary": "Origin",
  };
  const out = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return out({ error: "origin_not_allowed" }, 403);
  if (req.method !== "GET" && req.method !== "POST") return out({ error: "method_not_allowed" }, 405);

  const db: Db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // deno-lint-ignore no-explicit-any
  let b: any = {};
  if (req.method === "POST") {
    try { b = await req.json(); } catch { return out({ error: "invalid_input" }, 400); }
  }

  // ---- Alerte déclenchée par la base ----
  if (typeof b.hook === "string") {
    const { data: cfg } = await db.from("kindayz_settings").select("secret").eq("name", "moderation_hook").maybeSingle();
    if (!cfg?.secret || !safeEqual(b.hook, cfg.secret)) return out({ error: "forbidden" }, 403);
    if (typeof b.cv_id !== "string" || !UUID_RE.test(b.cv_id)) return out({ error: "invalid_input" }, 400);
    const { data: cv } = await db.from("kindayz_cv").select(FIELDS).eq("id", b.cv_id).maybeSingle();
    if (!cv || cv.status !== "paid") return out({ ok: true, sent: false }, 200);
    if (!cv.moderation_token) {
      cv.moderation_token = [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, "0")).join("");
      const { error } = await db.from("kindayz_cv").update({ moderation_token: cv.moderation_token }).eq("id", cv.id);
      if (error) return out({ error: "storage_failed" }, 500);
    }
    return out({ ok: true, sent: await alert(db, cv, typeof b.kind === "string" ? b.kind : "") }, 200);
  }

  // ---- Page de l'éditeur ----
  const token = req.method === "GET" ? (new URL(req.url).searchParams.get("jeton") ?? "") : (typeof b.jeton === "string" ? b.jeton : "");
  if (!TOKEN_RE.test(token)) return out({ error: "not_found" }, 404);
  const { data: cv } = await db.from("kindayz_cv").select(FIELDS).eq("moderation_token", token).maybeSingle();
  if (!cv) return out({ error: "not_found" }, 404);
  if (req.method === "GET") return out(await view(db, cv), 200);

  if (b.action === "hide" || b.action === "show") {
    const { error } = await db.from("kindayz_cv").update({ is_hidden: b.action === "hide" }).eq("id", cv.id);
    if (error) return out({ error: "storage_failed" }, 500);
    const changed = cv.is_hidden !== (b.action === "hide");
    cv.is_hidden = b.action === "hide";
    if (changed) await tellOwner(db, cv.owner_id, cv.is_hidden);
    return out(await view(db, cv), 200);
  }
  if (b.action === "remove_piece") {
    if (typeof b.piece_id !== "string" || !UUID_RE.test(b.piece_id)) return out({ error: "invalid_input" }, 400);
    const { data: p } = await db.from("kindayz_pieces").select("id,path,blur_path").eq("id", b.piece_id).eq("cv_id", cv.id).maybeSingle();
    if (!p) return out({ error: "not_found" }, 404);
    await db.storage.from(BUCKET).remove([p.path, p.blur_path].filter(Boolean));
    const { error } = await db.from("kindayz_pieces").delete().eq("id", p.id);
    if (error) return out({ error: "storage_failed" }, 500);
    return out(await view(db, cv), 200);
  }
  return out({ error: "invalid_input" }, 400);
});
