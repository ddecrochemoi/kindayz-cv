// Kindayz — liste publique des CV publiés (payés, non refusés, non masqués).
// Ne renvoie que le texte anonyme du portrait : jamais d'e-mail, de compte ni de donnée de paiement.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = "https://kindayz.app";
const ALLOWED_ORIGINS = [SITE, "https://www.kindayz.app"];
const INTENTIONS: Record<string, string> = { amour: "Rencontre amoureuse", amitie: "Rencontre amicale" };

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "public, max-age=60",
    "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.includes(origin) ? origin : SITE,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Vary": "Origin",
  };
  const out = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "GET") return out({ error: "method_not_allowed" }, 405);

  const params = new URL(req.url).searchParams;
  // ?cv=<id> : un seul CV (page du CV, ouverte par son QR code) ; sinon la liste d'un univers.
  const one = params.get("cv") ?? "";
  if (one && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(one)) return out({ error: "not_found" }, 404);
  const intention = INTENTIONS[params.get("intention") ?? ""];
  if (!one && !intention) return out({ error: "invalid_input" }, 400);
  // Les CV payés en mode test ne sont visibles qu'avec ?test=1 (phase de mise au point).
  const test = params.get("test") === "1";

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let q = db.from("kindayz_cv")
    .select("id,intention,genre,relation,caractere,passions,souvenir,defaut,gabarit,validation_status,contact_mode,subject_user_id,paid_at,initial,city,first_name")
    .eq("status", "paid").eq("is_hidden", false).neq("validation_status", "declined");
  q = one ? q.eq("id", one) : q.eq("intention", intention).eq("livemode", !test);
  const { data, error } = await q.order("paid_at", { ascending: false }).limit(200);
  if (error) return out({ error: "storage_failed" }, 500);
  if (one && !data?.length) return out({ error: "not_found" }, 404);

  // Ajouts des proches, uniquement ceux que l'auteur a acceptés.
  const extra: Record<string, { relation: string; body: string }[]> = {};
  const ids = (data ?? []).map((c) => c.id);
  if (ids.length) {
    const { data: adds } = await db.from("kindayz_contributions").select("cv_id,relation,body").in("cv_id", ids).eq("status", "approved").order("created_at", { ascending: true });
    for (const a of adds ?? []) (extra[a.cv_id] ??= []).push({ relation: a.relation, body: a.body });
  }

  // Pièces jointes : sans validation de la personne, une photo n'est montrée que floutée et un document reste verrouillé.
  const files: Record<string, { id: string; kind: string; name: string }[]> = {};
  if (ids.length) {
    const { data: rows } = await db.from("kindayz_pieces").select("id,cv_id,kind,name").in("cv_id", ids).order("created_at", { ascending: true });
    for (const r of rows ?? []) (files[r.cv_id] ??= []).push({ id: r.id, kind: r.kind, name: r.name });
  }

  return out({
    test,
    cvs: (data ?? []).map((c) => ({
      id: c.id,
      intention: c.intention === "Rencontre amicale" ? "amitie" : "amour",
      // Le prénom n'apparaît que si la personne présentée l'a décidé ; sinon son initiale.
      name: c.first_name ?? (c.initial ? c.initial + "." : null),
      city: c.city ?? null,
      genre: c.genre === "Une femme" ? "f" : "m",
      relation: c.relation,
      caractere: c.caractere,
      passions: c.passions,
      souvenir: c.souvenir,
      defaut: c.defaut,
      gabarit: c.gabarit,
      validated: c.validation_status === "validated",
      direct: c.contact_mode === "direct" && !!c.subject_user_id,
      contributions: extra[c.id] ?? [],
      pieces: (files[c.id] ?? []).map((f) => ({ ...f, state: c.validation_status === "validated" ? "open" : f.kind === "image" ? "blurred" : "locked" })),
    })),
  }, 200);
});
