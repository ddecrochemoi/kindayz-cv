// Kindayz — contrôle de santé de l'envoi d'e-mails : vérifie que la clé Brevo est acceptée.
// N'envoie aucun e-mail et ne renvoie que le code de réponse de Brevo (jamais la clé ni le compte).
Deno.serve(async (req: Request) => {
  if (req.method !== "GET") return new Response("method not allowed", { status: 405 });
  const key = Deno.env.get("KINDAYZ_BREVO_API_KEY") ?? Deno.env.get("BREVO_API_KEY") ?? "";
  if (!key) return Response.json({ ok: false, reason: "no_key" }, { status: 503 });
  try {
    const r = await fetch("https://api.brevo.com/v3/account", { headers: { "api-key": key, accept: "application/json" } });
    await r.body?.cancel();
    return Response.json({ ok: r.ok, brevo_status: r.status }, { status: r.ok ? 200 : 502, headers: { "Cache-Control": "no-store" } });
  } catch (_e) {
    return Response.json({ ok: false, reason: "network" }, { status: 502 });
  }
});
