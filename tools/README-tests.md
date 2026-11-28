# Tests de Kindayz

Deux niveaux, à lancer depuis la racine du dépôt.

## 1. Contrôles du site en ligne (sans connexion)
Pages, liens, protections, refus du serveur. Ne modifie rien.

## 2. Parcours complets, en local (`tools/e2e_local.py`)
Tourne contre une copie locale de Supabase, jamais contre la production : comptes de test jetables,
offre KINDAYZ27, Mon espace, publication, validation, messagerie, avis de paiement Stripe simulés.

    colima start --cpu 2 --memory 4          # machine Docker
    supabase start -x studio,realtime,storage-api,imgproxy,logflare,vector,postgres-meta,supavisor
    python3 tools/e2e_local.py
    supabase stop && colima stop              # à la fin : libère la mémoire

- Le schéma local est dans `supabase/migrations/` (copie de la production).
- `supabase/functions/.env` (non versionné) contient un faux secret de webhook, valable uniquement en local.
- Non couverts : la vraie connexion Google, les vrais e-mails Brevo, le vrai paiement Stripe, et les écrans.
- La pile locale écoute sur le réseau avec des clés par défaut : ne pas la laisser tourner sur un réseau public.
