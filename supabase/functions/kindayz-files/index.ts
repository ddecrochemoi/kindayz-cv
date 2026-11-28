// Kindayz — pièces jointes d'un CV : photos, PDF, présentations.
// Règle : tant que la personne présentée n'a pas validé son portrait, une photo n'est servie que floutée
// (une vignette de quelques pixels fabriquée ici, l'original reste privé) et un document reste verrouillé.
//   GET  ?piece=<id>            public : redirige vers la version que le visiteur a le droit de voir.
//   POST (formulaire, connecté) l'auteur ajoute un fichier à l'un de ses CV publiés.
//   POST {action:'delete', id}  l'auteur retire un fichier.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { Image } from "https://deno.land/x/imagescript@1.3.0/mod.ts";

const SITE = "https://kindayz.app";
const ALLOWED_ORIGINS = [SITE, "https://www.kindayz.app"];
const BUCKET = "kindayz-pieces";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_PIECES = 6;
const MAX_IMAGE = 4 * 1024 * 1024;
const MAX_DOC = 10 * 1024 * 1024;
const MAX_SIDE = 1600;
const BLUR_SIDE = 24;

// deno-lint-ignore no-explicit-any
type Db = any;

const starts = (b: Uint8Array, sig: number[]) => sig.every((v, i) => b[i] === v);

// Le type est lu dans le fichier lui-même, jamais dans ce que le navigateur annonce.
function sniff(b: Uint8Array, name: string): { kind: "image" | "pdf" | "ppt"; mime: string; ext: string } | null {
  if (starts(b, [0xff, 0xd8, 0xff])) return { kind: "image", mime: "image/jpeg", ext: "jpg" };
  if (starts(b, [0x89, 0x50, 0x4e, 0x47])) return { kind: "image", mime: "image/jpeg", ext: "jpg" };
  if (starts(b, [0x25, 0x50, 0x44, 0x46, 0x2d])) return { kind: "pdf", mime: "application/pdf", ext: "pdf" };
  const lower = name.toLowerCase();
  if (starts(b, [0x50, 0x4b, 0x03, 0x04]) && lower.endsWith(".pptx")) {
    return { kind: "ppt", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", ext: "pptx" };
  }
  if (starts(b, [0xd0, 0xcf, 0x11, 0xe0]) && lower.endsWith(".ppt")) return { kind: "ppt", mime: "application/vnd.ms-powerpoint", ext: "ppt" };
  return null;
}

function cleanName(name: string) {
  // deno-lint-ignore no-control-regex
  const s = name.replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, " ").replace(/\s+/g, " ").trim();
  return (s || "fichier").slice(0, 120);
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

  const db: Db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  if (req.method === "GET") {
    const id = new URL(req.url).searchParams.get("piece") ?? "";
    if (!UUID_RE.test(id)) return out({ error: "not_found" }, 404);
    const { data: p } = await db.from("kindayz_pieces").select("kind,name,path,blur_path,kindayz_cv(status,is_hidden,validation_status)").eq("id", id).maybeSingle();
    const cv = p?.kindayz_cv;
    if (!p || !cv || cv.status !== "paid" || cv.is_hidden || cv.validation_status === "declined") return out({ error: "not_found" }, 404);
    const open = cv.validation_status === "validated";
    if (!open && p.kind !== "image") return out({ error: "locked" }, 403);
    const path = open ? p.path : p.blur_path;
    if (!path) return out({ error: "not_found" }, 404);
    const { data: signed } = await db.storage.from(BUCKET).createSignedUrl(path, 600, p.kind === "image" ? undefined : { download: p.name });
    if (!signed?.signedUrl) return out({ error: "storage_failed" }, 500);
    return new Response(null, { status: 302, headers: { Location: signed.signedUrl, "Cache-Control": "no-store", "Access-Control-Allow-Origin": headers["Access-Control-Allow-Origin"], "Vary": "Origin" } });
  }

  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth } = jwt ? await db.auth.getUser(jwt) : { data: { user: null } };
  const me: string | undefined = auth?.user?.id;
  if (!me) return out({ error: "auth_required" }, 401);

  if ((req.headers.get("content-type") ?? "").includes("application/json")) {
    // deno-lint-ignore no-explicit-any
    let b: any;
    try { b = await req.json(); } catch { return out({ error: "invalid_input" }, 400); }
    if (b.action !== "delete" || typeof b.id !== "string" || !UUID_RE.test(b.id)) return out({ error: "invalid_input" }, 400);
    const { data: p } = await db.from("kindayz_pieces").select("id,path,blur_path").eq("id", b.id).eq("owner_id", me).maybeSingle();
    if (!p) return out({ error: "not_found" }, 404);
    await db.storage.from(BUCKET).remove([p.path, p.blur_path].filter(Boolean));
    const { error } = await db.from("kindayz_pieces").delete().eq("id", p.id);
    if (error) return out({ error: "storage_failed" }, 500);
    return out({ ok: true }, 200);
  }

  const length = Number(req.headers.get("content-length") ?? "0");
  if (length > MAX_DOC + 65536) return out({ error: "too_large" }, 413);
  let form: FormData;
  try { form = await req.formData(); } catch { return out({ error: "invalid_input" }, 400); }
  const cvId = String(form.get("cv_id") ?? "");
  const file = form.get("file");
  if (!UUID_RE.test(cvId) || !(file instanceof File)) return out({ error: "invalid_input" }, 400);
  if (form.get("accord") !== "1") return out({ error: "confirmation_required" }, 400);
  if (file.size <= 0 || file.size > MAX_DOC) return out({ error: "too_large" }, 413);

  const { data: cv } = await db.from("kindayz_cv").select("id,status,validation_status").eq("id", cvId).eq("owner_id", me).maybeSingle();
  if (!cv || cv.status !== "paid") return out({ error: "not_found" }, 404);
  const { count } = await db.from("kindayz_pieces").select("id", { count: "exact", head: true }).eq("cv_id", cvId);
  if ((count ?? 0) >= MAX_PIECES) return out({ error: "full" }, 409);

  let bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniff(bytes, file.name);
  if (!type) return out({ error: "invalid_type" }, 415);
  if (type.kind === "image" && bytes.length > MAX_IMAGE) return out({ error: "too_large" }, 413);

  const id = crypto.randomUUID();
  const path = `${cvId}/${id}.${type.ext}`;
  let blurPath: string | null = null;
  if (type.kind === "image") {
    // La photo est réencodée (les données de l'appareil, dont la position GPS, disparaissent)
    // et sa version floue est une vignette de quelques pixels : rien de net ne peut en être tiré.
    let blur: Uint8Array;
    try {
      // deno-lint-ignore no-explicit-any
      const img: any = await Image.decode(bytes);
      if (Math.max(img.width, img.height) > MAX_SIDE) {
        if (img.width >= img.height) img.resize(MAX_SIDE, Image.RESIZE_AUTO); else img.resize(Image.RESIZE_AUTO, MAX_SIDE);
      }
      bytes = await img.encodeJPEG(85);
      if (img.width >= img.height) img.resize(BLUR_SIDE, Image.RESIZE_AUTO); else img.resize(Image.RESIZE_AUTO, BLUR_SIDE);
      blur = await img.encodeJPEG(70);
    } catch {
      return out({ error: "invalid_image" }, 415);
    }
    blurPath = `${cvId}/${id}-flou.jpg`;
    const { error: bErr } = await db.storage.from(BUCKET).upload(blurPath, blur, { contentType: "image/jpeg" });
    if (bErr) return out({ error: "storage_failed" }, 500);
  }
  const { error: upErr } = await db.storage.from(BUCKET).upload(path, bytes, { contentType: type.mime });
  if (upErr) {
    if (blurPath) await db.storage.from(BUCKET).remove([blurPath]);
    return out({ error: "storage_failed" }, 500);
  }
  const { error } = await db.from("kindayz_pieces").insert({ id, cv_id: cvId, owner_id: me, kind: type.kind, name: cleanName(file.name), mime: type.mime, size: bytes.length, path, blur_path: blurPath });
  if (error) {
    await db.storage.from(BUCKET).remove([path, blurPath].filter(Boolean));
    return out({ error: "storage_failed" }, 500);
  }
  // Un fichier ajouté après validation doit être vu par la personne : la validation repasse en attente.
  if (cv.validation_status === "validated") {
    await db.from("kindayz_cv").update({ validation_status: "pending", validation_decided_at: null }).eq("id", cvId);
  }
  return out({ ok: true, id }, 200);
});
