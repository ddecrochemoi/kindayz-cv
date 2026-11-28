// Kindayz — ancien contrôle de santé de la clé Brevo. Désactivé après l'audit de sécurité du 28/11/2026 :
// un point d'entrée public qui appelle Brevo n'a pas à rester ouvert. Ne fait plus rien.
Deno.serve(() => new Response("gone", { status: 410 }));
