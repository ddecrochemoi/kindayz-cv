// Kindayz — état d'un paiement pour la page de retour. Ne renvoie que le statut
// enregistré par le webhook (jamais le contenu du CV ni l'e-mail).
import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = "https://kindayz.app";
const ALLOWED_ORIGINS = [SITE, "https://www.kindayz.app"];

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.includes(origin) ? origin : SITE,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Vary": "Origin",
  };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "GET") return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers });

  const sessionId = new URL(req.url).searchParams.get("session_id") ?? "";
  if (!/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(sessionId)) {
    return new Response(JSON.stringify({ status: "unknown" }), { status: 400, headers });
  }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data } = await db.from("kindayz_cv").select("status,livemode").eq("stripe_session_id", sessionId).maybeSingle();
  if (!data) return new Response(JSON.stringify({ status: "unknown" }), { status: 404, headers });
  return new Response(JSON.stringify({ status: data.status, test: data.livemode === false }), { status: 200, headers });
});
