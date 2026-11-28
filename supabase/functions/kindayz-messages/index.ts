// Kindayz — messagerie entre un visiteur et le rédacteur d'un CV publié.
// Authentification : jeton Supabase Auth (Authorization: Bearer …). Un échange par (CV, visiteur).
// Les adresses e-mail ne sont jamais renvoyées ; l'alerte e-mail ne contient pas le texte du message.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = "https://kindayz.app";
const ALLOWED_ORIGINS = [SITE, "https://www.kindayz.app"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAIL_FROM = "contact@kindayz.app";
const NOTIFY_EVERY_MS = 30 * 60 * 1000;
const MAX_NEW_PER_DAY = 10;
const MAX_MSG_PER_10MIN = 30;

class Failure extends Error {
  constructor(public status: number, public code: string) { super(code); }
}

function clean(v: unknown, max: number, code: string): string {
  if (typeof v !== "string") throw new Failure(400, code);
  const s = v.replace(/\s+\n/g, "\n").trim();
  if (!s || s.length > max) throw new Failure(400, code);
  return s;
}

// deno-lint-ignore no-explicit-any
type Db = any;

async function notify(db: Db, userId: string) {
  const key = Deno.env.get("KINDAYZ_BREVO_API_KEY") ?? Deno.env.get("BREVO_API_KEY") ?? "";
  if (!key) return false;
  const { data } = await db.auth.admin.getUserById(userId);
  const to = data?.user?.email;
  if (!to) return false;
  const link = `${SITE}/compte.html#messages`;
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: "Kindayz", email: MAIL_FROM },
        to: [{ email: to }],
        subject: "Vous avez un nouveau message sur Kindayz",
        textContent: `Bonjour,\n\nQuelqu’un vous a écrit sur Kindayz. Pour lire et répondre, connectez-vous à votre espace :\n${link}\n\nPour votre confidentialité, le contenu du message n’est pas repris dans cet e-mail.\n\nL’équipe Kindayz`,
        htmlContent: `<div style="font-family:Georgia,serif;color:#381c29;max-width:520px;margin:auto;padding:24px;line-height:1.6"><h1 style="font-size:22px;color:#59263b">Vous avez un nouveau message</h1><p>Quelqu’un vous a écrit sur Kindayz.</p><p><a href="${link}" style="display:inline-block;border-radius:50px;padding:14px 23px;background:#59263b;color:#fff;font-weight:700;text-decoration:none">Lire et répondre</a></p><p style="font-size:13px;color:#6e4d32">Pour votre confidentialité, le contenu du message n’est pas repris dans cet e-mail.</p></div>`,
      }),
    });
    if (!r.ok) console.error("message alert failed", r.status);
    return r.ok;
  } catch (e) {
    console.error("message alert error", (e as Error).message);
    return false;
  }
}

// deno-lint-ignore no-explicit-any
function summary(c: any, me: string, extra?: { preview: string | null; unread: number }) {
  const mine = c.owner_id === me ? "owner" : "visitor";
  const readAt = mine === "owner" ? c.owner_read_at : c.visitor_read_at;
  return {
    id: c.id,
    role: mine,
    with: mine === "owner" ? c.visitor_name : (c.owner_name ?? (c.to_subject ? "La personne présentée" : "Le proche qui présente ce portrait")),
    to_subject: !!c.to_subject,
    my_name: mine === "owner" ? c.owner_name : c.visitor_name,
    cv: c.kindayz_cv ? { intention: c.kindayz_cv.intention, relation: c.kindayz_cv.relation, genre: c.kindayz_cv.genre } : null,
    last_message_at: c.last_message_at,
    unread: extra ? extra.unread > 0 : (!!c.last_sender_id && c.last_sender_id !== me && (!readAt || readAt < c.last_message_at)),
    unread_count: extra?.unread ?? 0,
    preview: extra?.preview ?? null,
    closed: !!c.closed_at,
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

  const db: Db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth } = jwt ? await db.auth.getUser(jwt) : { data: { user: null } };
  const me: string | undefined = auth?.user?.id;
  if (!me) return out({ error: "auth_required" }, 401);

  const SELECT = "*, kindayz_cv(intention,relation,genre)";
  const mineOnly = `visitor_id.eq.${me},owner_id.eq.${me}`;

  try {
    if (req.method === "GET") {
      const convId = new URL(req.url).searchParams.get("conversation");
      if (!convId) {
        const { data, error } = await db.from("kindayz_conversations").select(SELECT).or(mineOnly).order("last_message_at", { ascending: false }).limit(100);
        if (error) throw new Failure(500, "storage_failed");
        // deno-lint-ignore no-explicit-any
        const convs: any[] = data ?? [];
        // Aperçu du dernier message et nombre de non-lus, calculés en une seule lecture.
        const extra: Record<string, { preview: string | null; unread: number }> = {};
        if (convs.length) {
          const { data: ms } = await db.from("kindayz_messages").select("conversation_id,sender_id,kind,body,created_at")
            .in("conversation_id", convs.map((c) => c.id)).order("id", { ascending: false }).limit(1000);
          const byId = new Map(convs.map((c) => [c.id, c]));
          // deno-lint-ignore no-explicit-any
          for (const m of (ms ?? []) as any[]) {
            const c = byId.get(m.conversation_id);
            const x = extra[m.conversation_id] ??= { preview: null, unread: 0 };
            if (x.preview === null) x.preview = (m.sender_id === me ? "Vous : " : "") + (m.kind === "contact" ? "Numéro partagé" : m.body.slice(0, 90));
            const readAt = c.owner_id === me ? c.owner_read_at : c.visitor_read_at;
            if (m.sender_id !== me && (!readAt || new Date(m.created_at) > new Date(readAt))) x.unread++;
          }
        }
        return out({ conversations: convs.map((c) => summary(c, me, extra[c.id] ?? { preview: null, unread: 0 })) }, 200);
      }
      if (!UUID_RE.test(convId)) throw new Failure(400, "invalid_input");
      const { data: c } = await db.from("kindayz_conversations").select(SELECT).eq("id", convId).or(mineOnly).maybeSingle();
      if (!c) throw new Failure(404, "not_found");
      const { data: msgs, error } = await db.from("kindayz_messages").select("id,sender_id,kind,body,created_at").eq("conversation_id", convId).order("id", { ascending: true }).limit(500);
      if (error) throw new Failure(500, "storage_failed");
      await db.from("kindayz_conversations").update(c.owner_id === me ? { owner_read_at: new Date().toISOString() } : { visitor_read_at: new Date().toISOString() }).eq("id", convId);
      return out({
        conversation: summary({ ...c, last_sender_id: null }, me),
        // deno-lint-ignore no-explicit-any
        messages: (msgs ?? []).map((m: any) => ({ id: m.id, mine: m.sender_id === me, kind: m.kind, body: m.body, at: m.created_at })),
      }, 200);
    }

    if (req.method !== "POST") throw new Failure(405, "method_not_allowed");
    const b = await req.json().catch(() => { throw new Failure(400, "invalid_input"); });
    const now = new Date();

    const since10 = new Date(now.getTime() - 10 * 60 * 1000).toISOString();
    const { count: recent } = await db.from("kindayz_messages").select("id", { count: "exact", head: true }).eq("sender_id", me).gte("created_at", since10);
    if ((recent ?? 0) >= MAX_MSG_PER_10MIN) throw new Failure(429, "too_many_messages");

    if (b.action === "start") {
      if (typeof b.cv_id !== "string" || !UUID_RE.test(b.cv_id)) throw new Failure(400, "invalid_input");
      const name = clean(b.name, 40, "invalid_name");
      const body = clean(b.body, 1000, "invalid_message");
      const { data: cv } = await db.from("kindayz_cv").select("id,owner_id,status,is_hidden,validation_status,contact_mode,subject_user_id").eq("id", b.cv_id).maybeSingle();
      if (!cv || cv.status !== "paid" || cv.is_hidden || cv.validation_status === "declined") throw new Failure(404, "cv_not_found");
      // Contact direct choisi par la personne présentée : c'est elle qui reçoit. Sinon, son proche fait l'intermédiaire.
      const direct = cv.contact_mode === "direct" && !!cv.subject_user_id;
      const recipient: string | null = direct ? cv.subject_user_id : cv.owner_id;
      if (!recipient) throw new Failure(409, "no_recipient");
      if (cv.owner_id === me || recipient === me) throw new Failure(409, "own_cv");

      let { data: conv } = await db.from("kindayz_conversations").select("id,closed_at").eq("cv_id", cv.id).eq("visitor_id", me).maybeSingle();
      if (conv?.closed_at) throw new Failure(409, "closed");
      if (!conv) {
        const dayAgo = new Date(now.getTime() - 86400000).toISOString();
        const { count } = await db.from("kindayz_conversations").select("id", { count: "exact", head: true }).eq("visitor_id", me).gte("created_at", dayAgo);
        if ((count ?? 0) >= MAX_NEW_PER_DAY) throw new Failure(429, "too_many_conversations");
        const ins = await db.from("kindayz_conversations").insert({ cv_id: cv.id, visitor_id: me, owner_id: recipient, visitor_name: name, to_subject: direct }).select("id,closed_at").single();
        if (ins.error || !ins.data) throw new Failure(500, "storage_failed");
        conv = ins.data;
      }
      b.conversation_id = conv.id;
      b.body = body;
      b.kind = "text";
    } else if (b.action === "close") {
      if (typeof b.conversation_id !== "string" || !UUID_RE.test(b.conversation_id)) throw new Failure(400, "invalid_input");
      const { data: upd } = await db.from("kindayz_conversations").update({ closed_at: now.toISOString(), closed_by: me }).eq("id", b.conversation_id).or(mineOnly).is("closed_at", null).select("id");
      if (!upd?.length) throw new Failure(404, "not_found");
      return out({ closed: true }, 200);
    } else if (b.action !== "send") {
      throw new Failure(400, "invalid_input");
    }

    if (typeof b.conversation_id !== "string" || !UUID_RE.test(b.conversation_id)) throw new Failure(400, "invalid_input");
    const { data: c } = await db.from("kindayz_conversations").select("*").eq("id", b.conversation_id).or(mineOnly).maybeSingle();
    if (!c) throw new Failure(404, "not_found");
    if (c.closed_at) throw new Failure(409, "closed");

    const kind = b.kind === "contact" ? "contact" : "text";
    let body: string;
    if (kind === "contact") {
      // Partage volontaire du numéro : confirmation explicite exigée, numéro vérifié sommairement.
      if (b.confirm_share !== true) throw new Failure(400, "confirm_share_required");
      body = clean(b.body, 20, "invalid_phone").replace(/[\s.\-()]/g, "");
      if (!/^\+?[0-9]{8,15}$/.test(body)) throw new Failure(400, "invalid_phone");
    } else {
      body = clean(b.body, 1000, "invalid_message");
    }

    const isOwner = c.owner_id === me;
    const patch: Record<string, unknown> = { last_message_at: now.toISOString(), last_sender_id: me };
    patch[isOwner ? "owner_read_at" : "visitor_read_at"] = now.toISOString();
    if (isOwner && !c.owner_name && typeof b.name === "string" && b.name.trim()) patch.owner_name = clean(b.name, 40, "invalid_name");

    const { data: msg, error } = await db.from("kindayz_messages").insert({ conversation_id: c.id, sender_id: me, kind, body }).select("id,created_at").single();
    if (error || !msg) throw new Failure(500, "storage_failed");

    // Alerte e-mail au destinataire, au plus une toutes les 30 minutes par échange.
    const otherId = isOwner ? c.visitor_id : c.owner_id;
    const notifiedCol = isOwner ? "visitor_notified_at" : "owner_notified_at";
    const last = c[notifiedCol] ? new Date(c[notifiedCol]).getTime() : 0;
    if (now.getTime() - last > NOTIFY_EVERY_MS && await notify(db, otherId)) patch[notifiedCol] = now.toISOString();
    await db.from("kindayz_conversations").update(patch).eq("id", c.id);

    return out({ conversation_id: c.id, message: { id: msg.id, mine: true, kind, body, at: msg.created_at } }, 200);
  } catch (e) {
    if (e instanceof Failure) return out({ error: e.code }, e.status);
    console.error("messages error", (e as Error).message);
    return out({ error: "server_error" }, 500);
  }
});
