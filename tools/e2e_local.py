#!/usr/bin/env python3
"""Tests de bout en bout de Kindayz contre la pile Supabase LOCALE (jamais la production).

Prérequis : `supabase start` puis les fonctions servies en local (voir tools/README-tests.md).
Usage : python3 tools/e2e_local.py
Les comptes créés sont des comptes de test jetables, dans la base locale uniquement.
"""
import hashlib, hmac, json, secrets, subprocess, sys, time, urllib.error, urllib.request

def status_env():
    out = subprocess.run(["supabase", "status", "-o", "env"], capture_output=True, text=True, cwd=ROOT).stdout
    env = {}
    for line in out.splitlines():
        if "=" in line:
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"')
    return env

import pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
ENV = status_env()
API = ENV.get("API_URL", "http://127.0.0.1:54321")
ANON = ENV.get("ANON_KEY") or ENV.get("PUBLISHABLE_KEY")
SERVICE = ENV.get("SERVICE_ROLE_KEY") or ENV.get("SECRET_KEY")
assert API.startswith("http://127.0.0.1") or API.startswith("http://localhost"), "Ce script ne tourne que contre la pile locale."
FN = API + "/functions/v1"
ORIGIN = "https://kindayz.app"
WEBHOOK_SECRET = "whsec_local_test_only"  # valeur locale, définie dans supabase/functions/.env

ok = ko = 0
def check(name, cond, detail=""):
    global ok, ko
    if cond: ok += 1; print(f"  ok     {name}")
    else: ko += 1; print(f"  ÉCHEC  {name}  {detail}")

def call(method, url, token=None, body=None, headers=None, origin=ORIGIN):
    h = {"Content-Type": "application/json"}
    if origin: h["Origin"] = origin
    if token: h["Authorization"] = "Bearer " + token
    if headers: h.update(headers)
    data = body if isinstance(body, (bytes, type(None))) else json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=30) as r: raw, code = r.read(), r.status
    except urllib.error.HTTPError as e: raw, code = e.read(), e.code
    try: return code, json.loads(raw or b"null")
    except Exception: return code, raw.decode(errors="replace")

def signup(label):
    email = f"test-{label}-{secrets.token_hex(4)}@example.test"
    code, j = call("POST", API + "/auth/v1/signup", body={"email": email, "password": secrets.token_urlsafe(18)}, headers={"apikey": ANON}, origin=None)
    assert code == 200 and j.get("access_token"), (code, j)
    return j["access_token"], j["user"]["id"], email

def db(method, path, body=None, prefer=None):
    h = {"apikey": SERVICE}
    if prefer: h["Prefer"] = prefer
    return call(method, API + "/rest/v1/" + path, token=SERVICE, body=body, headers=h, origin=None)

def cv_body(**over):
    b = {"intention": "Rencontre amoureuse", "relation": "Sa sœur", "genre": "Une femme", "caractere": "Elle écoute vraiment.",
         "passions": "La randonnée et les polars.", "souvenir": "Un été en Bretagne.", "defaut": "Toujours en retard",
         "gabarit": "Neutre Kindayz", "courriel": "", "anonyme": True}
    b.update(over); return b

def main():
    print("== Comptes de test")
    A, a_id, _ = signup("auteur"); B, b_id, _ = signup("visiteur"); C, c_id, _ = signup("tiers")
    check("trois comptes créés", len({a_id, b_id, c_id}) == 3)

    print("== État du service et refus")
    code, j = call("GET", FN + "/kindayz-checkout")
    check("état : offre active", code == 200 and j.get("promo_active") is True, j)
    check("publier sans connexion → 401", call("POST", FN + "/kindayz-checkout", body=cv_body(code_promo="KINDAYZ27"))[0] == 401)
    check("publier depuis un autre site → 403", call("POST", FN + "/kindayz-checkout", A, cv_body(), origin="https://pirate.example")[0] == 403)
    check("sans case d'anonymat → 400", call("POST", FN + "/kindayz-checkout", A, cv_body(anonyme=False))[0] == 400)
    check("texte trop long → 400", call("POST", FN + "/kindayz-checkout", A, cv_body(caractere="x" * 501, code_promo="KINDAYZ27"))[0] == 400)
    check("intention inventée → 400", call("POST", FN + "/kindayz-checkout", A, cv_body(intention="Autre", code_promo="KINDAYZ27"))[0] == 400)
    code, j = call("POST", FN + "/kindayz-checkout", A, cv_body())
    check("sans code et sans Stripe → paiement indisponible", code == 503 and j.get("error") == "payment_not_available", (code, j))

    print("== Offre de lancement KINDAYZ27")
    code, j = call("POST", FN + "/kindayz-checkout", A, cv_body(code_promo="FAUXCODE"))
    check("mauvais code refusé", code == 400 and j.get("error") == "invalid_promo", (code, j))
    code, j = call("POST", FN + "/kindayz-checkout", A, cv_body(code_promo="kindayz27", courriel="personne@example.test", prenom_auteur="Claire"))
    check("code accepté (minuscules comprises), publication offerte", code == 200 and j.get("free") is True and "offert=1" in j.get("url", ""), (code, j))
    code, j = call("POST", FN + "/kindayz-checkout", A, cv_body(code_promo="KINDAYZ27"))
    check("deuxième publication offerte refusée", code == 409 and j.get("error") == "promo_already_used", (code, j))

    print("== Mon espace")
    code, j = call("GET", FN + "/kindayz-account", A)
    cvs = j.get("cvs", []) if code == 200 else []
    check("l'auteur voit son CV publié", len(cvs) == 1 and cvs[0]["status"] == "paid" and cvs[0]["validation_status"] == "pending", (code, j))
    cv_id = cvs[0]["id"] if cvs else ""
    check("e-mail de la personne masqué", cvs and "•" in (cvs[0].get("validation_email") or ""), cvs[:1])
    check("aucune donnée de paiement ni jeton renvoyé", cvs and not any(k in cvs[0] for k in ("stripe_session_id", "validation_token", "subject_email", "owner_id")))
    check("un autre compte ne voit pas ce CV", call("GET", FN + "/kindayz-account", B)[1].get("cvs") == [])
    code, j = call("POST", FN + "/kindayz-account", B, {"id": cv_id, "caractere": "piraté", "passions": "piraté"})
    check("un autre compte ne peut pas le modifier", code == 404, (code, j))
    code, j = call("POST", FN + "/kindayz-account", A, {"id": cv_id, "caractere": "Elle écoute vraiment, et elle répond.", "passions": "La randonnée.", "souvenir": "", "defaut": ""})
    check("l'auteur modifie son texte", code == 200 and j["cv"]["caractere"].endswith("répond.") and j["cv"]["souvenir"] is None, (code, j))

    print("== Publication")
    code, j = call("GET", FN + "/kindayz-public?intention=amour")
    pub = [c for c in j.get("cvs", []) if c["id"] == cv_id] if code == 200 else []
    check("le CV apparaît dans la liste publique", len(pub) == 1, (code, j))
    check("la liste publique n'expose ni e-mail ni compte ni prénom", pub and set(pub[0]) == {"id", "genre", "relation", "caractere", "passions", "souvenir", "defaut", "gabarit", "validated", "direct", "contributions", "pieces", "intention", "name", "city"} and "Claire" not in json.dumps(pub), pub[:1])
    check("absent de la liste amitié", cv_id not in [c["id"] for c in call("GET", FN + "/kindayz-public?intention=amitie")[1].get("cvs", [])])

    print("== Validation par la personne présentée")
    V = FN + "/kindayz-validation"
    token = db("GET", f"kindayz_cv?id=eq.{cv_id}&select=validation_token")[1][0]["validation_token"]
    check("un jeton de validation a été créé", bool(token) and len(token) == 64)
    check("jeton inconnu → 404", call("GET", V + "?token=" + "0" * 64)[0] == 404)
    code, j = call("GET", V + "?token=" + token)
    check("la personne lit son portrait", code == 200 and j["validation"] == "pending" and "caractere" in j["cv"], (code, j))
    check("elle sait qui l'a écrit (prénom et lien)", j.get("author") == {"name": "Claire", "relation": "votre sœur"}, j.get("author"))
    check("par défaut, le proche fait l'intermédiaire", j.get("contact") == "via_author" and j.get("linked") is False)
    check("décision invalide → 400", call("POST", V, body={"token": token, "portrait": "peut-être"})[0] == 400)
    check("requête vide → 400", call("POST", V, body={"token": token})[0] == 400)
    code, j = call("POST", V, body={"token": token, "portrait": "approve"})
    check("elle approuve le portrait", code == 200 and j["validation"] == "validated", (code, j))
    check("approuver ne change pas le mode de contact", j.get("contact") == "via_author")
    check("la liste publique indique « validé », sans contact direct", any(c["id"] == cv_id and c["validated"] and not c["direct"] for c in call("GET", FN + "/kindayz-public?intention=amour")[1]["cvs"]))
    code, j = call("POST", V, body={"token": token, "portrait": "refuse"})
    check("elle peut changer d'avis et refuser", code == 200 and j["validation"] == "declined", (code, j))
    check("refusé → retiré de la liste publique", cv_id not in [c["id"] for c in call("GET", FN + "/kindayz-public?intention=amour")[1]["cvs"]])
    call("POST", V, body={"token": token, "portrait": "approve"})
    check("…puis l'approuver de nouveau", any(c["id"] == cv_id for c in call("GET", FN + "/kindayz-public?intention=amour")[1]["cvs"]))

    print("== Demande de correction")
    check("correction vide refusée", call("POST", V, body={"token": token, "correction": "  "})[0] == 400)
    check("correction trop longue refusée", call("POST", V, body={"token": token, "correction": "x" * 601})[0] == 400)
    code, j = call("POST", V, body={"token": token, "correction": "Je n'aime pas la randonnée, plutôt le vélo."})
    check("la personne demande une correction", code == 200 and j["correction"].startswith("Je n'aime pas"), (code, j))
    mine = call("GET", FN + "/kindayz-account", A)[1]["cvs"][0]
    check("l'auteur voit la demande dans son espace", mine.get("correction_request", "").startswith("Je n'aime pas") and mine.get("author_name") == "Claire", mine)
    call("POST", FN + "/kindayz-account", A, {"id": cv_id, "caractere": "Texte corrigé après la demande.", "passions": "Le vélo."})
    mine = call("GET", FN + "/kindayz-account", A)[1]["cvs"][0]
    check("corriger le texte efface la demande et remet la validation en attente", mine["correction_request"] is None and mine["validation_status"] == "pending", mine)
    call("POST", V, body={"token": token, "portrait": "approve"})

    print("== Refus de la personne")
    call("POST", FN + "/kindayz-checkout", C, cv_body(intention="Rencontre amicale", code_promo="KINDAYZ27", courriel="autre@example.test"))
    c_cv = call("GET", FN + "/kindayz-account", C)[1]["cvs"][0]["id"]
    t2 = db("GET", f"kindayz_cv?id=eq.{c_cv}&select=validation_token")[1][0]["validation_token"]
    check("sans prénom d'auteur, l'e-mail reste possible", call("GET", V + "?token=" + t2)[1]["author"] == {"name": None, "relation": "votre sœur"})
    call("POST", V, body={"token": t2, "portrait": "refuse"})
    check("un CV refusé disparaît de la liste publique", c_cv not in [c["id"] for c in call("GET", FN + "/kindayz-public?intention=amitie")[1]["cvs"]])

    print("== Messagerie")
    M = FN + "/kindayz-messages"
    check("lire ses messages sans connexion → 401", call("GET", M)[0] == 401)
    code, j = call("POST", M, A, {"action": "start", "cv_id": cv_id, "name": "Moi", "body": "bonjour"})
    check("on ne peut pas s'écrire sur son propre CV", code == 409 and j.get("error") == "own_cv", (code, j))
    check("écrire sur un CV refusé → introuvable", call("POST", M, B, {"action": "start", "cv_id": c_cv, "name": "Bob", "body": "bonjour"})[0] == 404)
    check("message vide refusé", call("POST", M, B, {"action": "start", "cv_id": cv_id, "name": "Bob", "body": "   "})[0] == 400)
    code, j = call("POST", M, B, {"action": "start", "cv_id": cv_id, "name": "Bob", "body": "Bonjour, ce portrait m'a touché."})
    check("le visiteur démarre un échange", code == 200 and j.get("conversation_id"), (code, j))
    conv = j.get("conversation_id", "")
    code, j = call("POST", M, B, {"action": "start", "cv_id": cv_id, "name": "Bob", "body": "Deuxième message."})
    check("un seul échange par visiteur et par CV", code == 200 and j.get("conversation_id") == conv, (code, j))
    code, j = call("GET", M, A)
    la = j.get("conversations", [])
    check("l'auteur voit l'échange avec 2 non-lus et un aperçu", len(la) == 1 and la[0]["unread_count"] == 2 and la[0]["role"] == "owner" and la[0]["with"] == "Bob" and la[0]["preview"] == "Deuxième message.", la)
    check("aucune adresse e-mail dans la liste", "@" not in json.dumps(la))
    code, j = call("GET", M + "?conversation=" + conv, A)
    check("l'auteur lit le fil", code == 200 and [m["mine"] for m in j["messages"]] == [False, False], (code, j))
    check("lire marque comme lu", call("GET", M, A)[1]["conversations"][0]["unread_count"] == 0)
    code, j = call("POST", M, A, {"action": "send", "conversation_id": conv, "body": "Merci pour votre message !", "name": "Claire"})
    check("l'auteur répond avec un pseudo", code == 200, (code, j))
    lb = call("GET", M, B)[1]["conversations"]
    check("le visiteur voit la réponse (1 non-lu, pseudo de l'auteur)", len(lb) == 1 and lb[0]["unread_count"] == 1 and lb[0]["with"] == "Claire" and lb[0]["role"] == "visitor", lb)
    check("un tiers ne peut pas lire l'échange", call("GET", M + "?conversation=" + conv, C)[0] == 404)
    check("un tiers ne peut pas y écrire", call("POST", M, C, {"action": "send", "conversation_id": conv, "body": "intrus"})[0] == 404)
    check("un tiers ne peut pas le clore", call("POST", M, C, {"action": "close", "conversation_id": conv})[0] == 404)
    check("le tiers ne voit aucun échange", call("GET", M, C)[1]["conversations"] == [])
    check("partage du numéro sans confirmation refusé", call("POST", M, B, {"action": "send", "conversation_id": conv, "kind": "contact", "body": "06 12 34 56 78"})[0] == 400)
    check("numéro invalide refusé", call("POST", M, B, {"action": "send", "conversation_id": conv, "kind": "contact", "body": "abc", "confirm_share": True})[0] == 400)
    code, j = call("POST", M, B, {"action": "send", "conversation_id": conv, "kind": "contact", "body": "06 12 34 56 78", "confirm_share": True})
    check("partage du numéro confirmé accepté", code == 200 and j["message"]["kind"] == "contact" and j["message"]["body"] == "0612345678", (code, j))
    check("message de 1001 caractères refusé", call("POST", M, B, {"action": "send", "conversation_id": conv, "body": "x" * 1001})[0] == 400)
    check("le visiteur clôt l'échange", call("POST", M, B, {"action": "close", "conversation_id": conv})[0] == 200)
    code, j = call("POST", M, A, {"action": "send", "conversation_id": conv, "body": "encore là ?"})
    check("plus personne ne peut écrire dans un échange clos", code == 409 and j.get("error") == "closed", (code, j))

    print("== Contact direct avec la personne présentée")
    E, e_id, _ = signup("auteur2"); P, p_id, _ = signup("personne")
    call("POST", FN + "/kindayz-checkout", E, cv_body(code_promo="KINDAYZ27", courriel="p@example.test", prenom_auteur="Sam", relation="Son ami", genre="Un homme"))
    e_cv = call("GET", FN + "/kindayz-account", E)[1]["cvs"][0]["id"]
    t3 = db("GET", f"kindayz_cv?id=eq.{e_cv}&select=validation_token")[1][0]["validation_token"]
    code, j = call("POST", V, body={"token": t3, "contact": "direct"})
    check("contact direct sans compte → connexion demandée", code == 401 and j.get("error") == "auth_required", (code, j))
    code, j = call("POST", V, P, {"token": t3, "portrait": "approve", "contact": "direct"})
    check("la personne approuve et choisit le contact direct avec son compte", code == 200 and j["contact"] == "direct" and j["linked"] is True and j["validation"] == "validated", (code, j))
    check("la liste publique annonce le contact direct", any(c["id"] == e_cv and c["direct"] for c in call("GET", FN + "/kindayz-public?intention=amour")[1]["cvs"]))
    check("la personne ne peut pas s'écrire à elle-même", call("POST", M, P, {"action": "start", "cv_id": e_cv, "name": "Moi", "body": "bonjour"})[1].get("error") == "own_cv")
    code, j = call("POST", M, B, {"action": "start", "cv_id": e_cv, "name": "Bob", "body": "Bonjour, j'ai lu votre portrait."})
    check("un visiteur écrit", code == 200, (code, j))
    lp = call("GET", M, P)[1]["conversations"]
    check("le message arrive chez la personne, pas chez l'auteur", len(lp) == 1 and lp[0]["role"] == "owner" and call("GET", M, E)[1]["conversations"] == [], lp)
    lb2 = [c for c in call("GET", M, B)[1]["conversations"] if c["to_subject"]]
    check("le visiteur voit qu'il écrit à la personne présentée", len(lb2) == 1 and lb2[0]["with"] == "La personne présentée", lb2)
    code, j = call("POST", V, body={"token": t3, "contact": "via_author"})
    check("elle peut revenir à l'intermédiaire", code == 200 and j["contact"] == "via_author", (code, j))
    check("la liste publique n'annonce plus le contact direct", any(c["id"] == e_cv and not c["direct"] for c in call("GET", FN + "/kindayz-public?intention=amour")[1]["cvs"]))

    print("== Portrait à plusieurs voix")
    K = FN + "/kindayz-contributions"; ACC = FN + "/kindayz-account"
    F1, f1_id, _ = signup("proche1"); F2, f2_id, _ = signup("proche2"); F3, f3_id, _ = signup("proche3")
    check("un autre compte ne peut pas créer l'invitation", call("POST", ACC, B, {"action": "invite", "id": e_cv})[0] == 404)
    code, j = call("POST", ACC, E, {"action": "invite", "id": e_cv})
    check("l'auteur obtient un lien d'invitation", code == 200 and "/contribuer.html?jeton=" in j.get("invite_url", ""), (code, j))
    jeton = j["invite_url"].split("jeton=")[1]
    check("le lien reste le même si on le redemande", call("POST", ACC, E, {"action": "invite", "id": e_cv})[1]["invite_url"].endswith(jeton))
    old = jeton
    code, j = call("POST", ACC, E, {"action": "invite", "id": e_cv, "renew": True}); jeton = j["invite_url"].split("jeton=")[1]
    check("l'auteur renouvelle le lien : l'ancien ne fonctionne plus", code == 200 and jeton != old and call("GET", K + "?jeton=" + old)[0] == 404)
    check("un autre compte ne peut pas renouveler le lien", call("POST", ACC, B, {"action": "invite", "id": e_cv, "renew": True})[0] == 404)
    check("jeton d'invitation inconnu → 404", call("GET", K + "?jeton=" + "0" * 64)[0] == 404)
    code, j = call("GET", K + "?jeton=" + jeton)
    check("l'invité voit de quoi il s'agit, 2 places", code == 200 and j["places"] == 2 and j["cv"]["relation"] == "Son ami" and j["cv"]["hook"], (code, j))
    check("l'invitation n'expose ni e-mail ni texte complet", set(j["cv"]) == {"intention", "genre", "relation", "hook"})
    add = {"jeton": jeton, "relation": "Son collègue", "body": "Au bureau, c'est lui qui pense à l'anniversaire de tout le monde.", "anonyme": True}
    check("ajouter sans connexion → 401", call("POST", K, body=add)[0] == 401)
    check("l'auteur ne peut pas s'ajouter lui-même", call("POST", K, E, add)[1].get("error") == "own_cv")
    check("la personne présentée non plus", call("POST", K, P, add)[1].get("error") == "own_cv")
    check("lien inventé refusé", call("POST", K, F1, dict(add, relation="Son patron"))[0] == 400)
    check("texte trop court refusé", call("POST", K, F1, dict(add, body="court"))[0] == 400)
    check("sans confirmation d'anonymat refusé", call("POST", K, F1, dict(add, anonyme=False))[0] == 400)
    check("un proche ajoute sa voix", call("POST", K, F1, add)[0] == 200)
    check("un seul ajout par proche", call("POST", K, F1, add)[1].get("error") == "already_contributed")
    pub = lambda: [c for c in call("GET", FN + "/kindayz-public?intention=amour")[1]["cvs"] if c["id"] == e_cv][0]
    check("l'ajout n'est pas public avant l'accord de l'auteur", pub()["contributions"] == [])
    mine = call("GET", ACC, E)[1]["cvs"][0]
    check("l'auteur voit l'ajout en attente dans son espace", len(mine["contributions"]) == 1 and mine["contributions"][0]["status"] == "pending" and mine["invite_url"], mine.get("contributions"))
    cid = mine["contributions"][0]["id"]
    check("un autre compte ne peut pas l'accepter", call("POST", ACC, B, {"action": "moderate", "contribution_id": cid, "decision": "approve"})[0] == 404)
    call("POST", V, P, {"token": t3, "portrait": "approve"})
    check("l'auteur accepte l'ajout", call("POST", ACC, E, {"action": "moderate", "contribution_id": cid, "decision": "approve"})[0] == 200)
    check("l'ajout devient public, signé par le lien du proche", pub()["contributions"] == [{"relation": "Son collègue", "body": add["body"]}], pub()["contributions"])
    check("un ajout sur un CV validé remet la validation en attente", pub()["validated"] is False)
    check("la personne présentée voit l'ajout sur sa page", call("GET", V + "?token=" + t3)[1]["contributions"] == [{"relation": "votre collègue", "body": add["body"]}])
    call("POST", K, F2, dict(add, relation="Sa sœur", body="Petit, il partageait toujours son goûter avec moi."))
    check("il reste 0 place après deux ajouts", call("GET", K + "?jeton=" + jeton)[1]["places"] == 0)
    check("un troisième proche est refusé (complet)", call("POST", K, F3, dict(add, relation="Son cousin"))[1].get("error") == "full")
    cid2 = [c for c in call("GET", ACC, E)[1]["cvs"][0]["contributions"] if c["status"] == "pending"][0]["id"]
    check("l'auteur refuse un ajout", call("POST", ACC, E, {"action": "moderate", "contribution_id": cid2, "decision": "reject"})[0] == 200)
    check("l'ajout refusé n'est jamais public", len(pub()["contributions"]) == 1)
    check("un ajout refusé libère une place", call("GET", K + "?jeton=" + jeton)[1]["places"] == 1)
    code, _ = call("GET", f"{API}/rest/v1/kindayz_contributions?select=*&limit=1", token=A, headers={"apikey": ANON}, origin=None)
    check("un utilisateur connecté ne lit pas les ajouts directement", code in (401, 403), code)

    print("== Photos et documents joints")
    import struct, zlib
    FI = FN + "/kindayz-files"
    def png(w, h):
        row = b"\x00" + bytes((x * 7 + c * 80) % 256 for x in range(w) for c in range(3))
        chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
        return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(row * h)) + chunk(b"IEND", b"")
    def jpeg_size(b):
        i = 2
        while i < len(b):
            if b[i] != 0xFF: return None
            m = b[i + 1]; n = struct.unpack(">H", b[i + 2:i + 4])[0]
            if m in (0xC0, 0xC1, 0xC2): return struct.unpack(">HH", b[i + 5:i + 9])[::-1]
            i += 2 + n
    def upload(token, cv, name, data, accord="1", mime="application/octet-stream"):
        bd = "----kindayz" + secrets.token_hex(8); parts = b""
        for k, v in (("cv_id", cv), ("accord", accord)):
            parts += f'--{bd}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
        parts += f'--{bd}\r\nContent-Disposition: form-data; name="file"; filename="{name}"\r\nContent-Type: {mime}\r\n\r\n'.encode() + data + f"\r\n--{bd}--\r\n".encode()
        return call("POST", FI, token, parts, headers={"Content-Type": "multipart/form-data; boundary=" + bd})
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a, **k): return None
    def piece(pid):
        """Ce qu'un visiteur obtient : (code, octets). Le lien signé local pointe vers le réseau interne de Docker."""
        try: urllib.request.build_opener(NoRedirect).open(FI + "?piece=" + pid, timeout=30)
        except urllib.error.HTTPError as e:
            if e.code != 302: return e.code, b""
            loc = e.headers["Location"]; loc = API + loc[loc.index("/storage/"):]
            with urllib.request.urlopen(loc, timeout=30) as r: return 200, r.read()
        return 0, b""
    photo = png(2000, 1200); pdf = b"%PDF-1.4\n" + b"x" * 500
    check("ajouter un fichier sans connexion → 401", upload(None, e_cv, "photo.png", photo)[0] == 401)
    check("un autre compte ne peut pas joindre un fichier", upload(B, e_cv, "photo.png", photo)[0] == 404)
    check("sans la case d'accord → refusé", upload(E, e_cv, "photo.png", photo, accord="0")[1].get("error") == "confirmation_required")
    check("un programme déguisé en image est refusé", upload(E, e_cv, "photo.jpg", b"MZ" + b"\x00" * 300)[1].get("error") == "invalid_type")
    check("une page web déguisée en PDF est refusée", upload(E, e_cv, "doc.pdf", b"<html><script>alert(1)</script>")[1].get("error") == "invalid_type")
    check("une archive zip n'est pas une présentation", upload(E, e_cv, "archive.zip", b"PK\x03\x04" + b"\x00" * 100)[1].get("error") == "invalid_type")
    code, j = upload(E, e_cv, "vacances.png", photo); pid = j.get("id")
    check("l'auteur joint une photo", code == 200 and pid, (code, j))
    code, j = upload(E, e_cv, "presentation <script>.pdf", pdf); did = j.get("id")
    check("l'auteur joint un PDF", code == 200 and did, (code, j))
    files = pub()["pieces"]
    check("non validé : photo annoncée floutée, document verrouillé", [f["state"] for f in files] == ["blurred", "locked"], files)
    check("la liste publique ne donne aucun lien vers les fichiers", all(set(f) == {"id", "kind", "name", "state"} for f in files))
    check("le nom du fichier est nettoyé", "<" not in files[1]["name"] and "/" not in files[1]["name"], files[1]["name"])
    code, blur = piece(pid); size = jpeg_size(blur) if code == 200 else None
    check("non validé : le visiteur ne reçoit qu'une vignette de 24 pixels", code == 200 and size and max(size) == 24 and len(blur) < 3000, (code, size, len(blur)))
    check("non validé : le document n'est pas téléchargeable", piece(did)[0] == 403)
    mine = call("GET", ACC, E)[1]["cvs"][0]["pieces"]
    check("l'auteur voit ses fichiers avec un lien", len(mine) == 2 and all(f["url"] for f in mine), mine)
    seen = call("GET", V + "?token=" + t3)[1]["pieces"]
    check("la personne présentée voit les fichiers pour décider", len(seen) == 2 and all(f["url"] for f in seen))
    call("POST", V, body={"token": t3, "portrait": "approve"})
    check("validé : les fichiers sont annoncés visibles", [f["state"] for f in pub()["pieces"]] == ["open", "open"])
    code, full = piece(pid); size = jpeg_size(full) if code == 200 else None
    check("validé : la photo est servie nette, réduite à 1600 pixels", code == 200 and size == (1600, 960), (code, size))
    check("la photo a été réencodée (plus de données de l'appareil)", full[:3] == b"\xff\xd8\xff" and b"Exif" not in full[:200])
    code, doc = piece(did)
    check("validé : le document est téléchargeable", code == 200 and doc == pdf)
    code, j = upload(E, e_cv, "autre.png", png(300, 500)); pid2 = j.get("id")
    check("un fichier ajouté après validation remet la validation en attente", code == 200 and pub()["validated"] is False)
    check("…et les photos redeviennent floues", max(jpeg_size(piece(pid)[1])) == 24 and max(jpeg_size(piece(pid2)[1])) == 24)
    call("POST", V, body={"token": t3, "portrait": "refuse"})
    check("refus de la personne : plus aucun fichier servi", piece(pid)[0] == 404 and piece(did)[0] == 404)
    call("POST", V, body={"token": t3, "portrait": "approve"})
    check("un autre compte ne peut pas retirer un fichier", call("POST", FI, B, {"action": "delete", "id": pid})[0] == 404)
    check("l'auteur retire une photo", call("POST", FI, E, {"action": "delete", "id": pid})[0] == 200)
    check("la photo retirée n'est plus servie", piece(pid)[0] == 404 and len(pub()["pieces"]) == 2)
    for n in range(4): upload(E, e_cv, f"p{n}.png", png(40, 40))
    check("septième fichier refusé (six au plus)", upload(E, e_cv, "trop.png", png(40, 40))[1].get("error") == "full")
    check("fichier inconnu → 404", piece("00000000-0000-4000-8000-000000000000")[0] == 404)
    check("le stockage n'est pas lisible directement", call("GET", API + "/storage/v1/object/kindayz-pieces/" + e_cv + "/" + did + ".pdf", token=A, headers={"apikey": ANON}, origin=None)[0] in (400, 401, 403, 404))
    check("…ni la table des fichiers", call("GET", f"{API}/rest/v1/kindayz_pieces?select=*&limit=1", token=A, headers={"apikey": ANON}, origin=None)[0] in (401, 403))

    print("== Modération par l'éditeur")
    M = FN + "/kindayz-moderation"
    def mod_token(cv):
        for _ in range(20):
            rows = db("GET", f"kindayz_cv?id=eq.{cv}&select=moderation_token")[1]
            if rows and rows[0]["moderation_token"]: return rows[0]["moderation_token"]
            time.sleep(1)
        return None
    mt = mod_token(e_cv)
    check("la base prévient la fonction de modération (lien créé pour le CV)", bool(mt))
    check("alerte refusée sans le secret de la base", call("POST", M, body={"hook": "faux", "cv_id": e_cv, "kind": "cv"}, origin=None)[0] == 403)
    check("lien de modération inconnu → 404", call("GET", M + "?jeton=" + "0" * 64)[0] == 404)
    code, j = call("GET", M + "?jeton=" + (mt or ""))
    check("l'éditeur voit le texte, les voix et les fichiers", code == 200 and j["cv"]["caractere"] and len(j["pieces"]) == 6 and all(f["url"] for f in j["pieces"]) and j["hidden"] is False, (code, j if code != 200 else len(j["pieces"])))
    check("la page de l'éditeur n'expose ni e-mail ni compte", code == 200 and "@" not in json.dumps(j["cv"]) and "owner" not in json.dumps(j))
    check("action inconnue refusée", call("POST", M, body={"jeton": mt, "action": "delete_all"})[0] == 400)
    code, j = call("POST", M, body={"jeton": mt, "action": "hide"})
    check("l'éditeur masque le CV", code == 200 and j["hidden"] is True)
    time.sleep(1)
    check("le CV masqué disparaît de la liste publique", not [c for c in call("GET", FN + "/kindayz-public?intention=amour")[1]["cvs"] if c["id"] == e_cv])
    check("…et ses fichiers ne sont plus servis", piece(did)[0] == 404)
    check("l'auteur le voit toujours dans son espace", any(c["id"] == e_cv for c in call("GET", ACC, E)[1]["cvs"]))
    code, j = call("POST", M, body={"jeton": mt, "action": "show"})
    check("l'éditeur remet le CV en ligne", code == 200 and j["hidden"] is False and len(pub()["pieces"]) == 6)
    code, j = call("POST", M, body={"jeton": mt, "action": "remove_piece", "piece_id": did})
    check("l'éditeur supprime un fichier", code == 200 and len(j["pieces"]) == 5 and piece(did)[0] == 404)
    check("fichier d'un autre CV non supprimable par ce lien", call("POST", M, body={"jeton": mt, "action": "remove_piece", "piece_id": "00000000-0000-4000-8000-000000000000"})[0] == 404)
    check("un utilisateur connecté ne lit pas les réglages internes", call("GET", f"{API}/rest/v1/kindayz_settings?select=*", token=A, headers={"apikey": ANON}, origin=None)[0] in (401, 403))

    print("== Initiale, ville, choix du destinataire, pause et suivi")
    CK = FN + "/kindayz-checkout"; MS = FN + "/kindayz-messages"
    G, g_id, _ = signup("auteur2"); Q, q_id, _ = signup("personne2"); W1, w_id, _ = signup("visiteur2")
    code, j = call("POST", CK, G, cv_body(code_promo="KINDAYZ27", courriel="personne2@example.test", initiale="claire", ville="  Brest ", relation="Son ami", genre="Un homme"))
    check("CV créé avec une initiale et une ville", code == 200 and j.get("free") is True, (code, j))
    g_cv = call("GET", ACC, G)[1]["cvs"][0]
    check("l'auteur retrouve l'initiale (une lettre) et la ville", g_cv["initial"] == "C" and g_cv["city"] == "Brest", (g_cv.get("initial"), g_cv.get("city")))
    gid = g_cv["id"]; gt = db("GET", f"kindayz_cv?id=eq.{gid}&select=validation_token")[1][0]["validation_token"]
    code, one = call("GET", FN + "/kindayz-public?cv=" + gid)
    check("page d'un CV : un seul CV, avec initiale et ville", code == 200 and len(one["cvs"]) == 1 and one["cvs"][0]["name"] == "C." and one["cvs"][0]["city"] == "Brest" and one["cvs"][0]["intention"] == "amour", (code, one))
    check("page d'un CV inconnu → 404", call("GET", FN + "/kindayz-public?cv=00000000-0000-4000-8000-000000000000")[0] == 404)
    check("le CV seul n'expose ni e-mail ni compte", "@" not in json.dumps(one) and "owner" not in json.dumps(one) and "first_name" not in json.dumps(one))
    first = {"action": "start", "cv_id": gid, "name": "Léa", "body": "Bonjour, ce portrait m'a touchée."}
    check("écrire à la personne avant son accord → refusé", call("POST", MS, W1, dict(first, to="subject"))[1].get("error") == "direct_unavailable")
    code, j = call("POST", MS, W1, dict(first, to="author", city="Quimper")); conv_a = j.get("conversation_id")
    check("le visiteur écrit au proche", code == 200 and conv_a, (code, j))
    call("POST", V, Q, {"token": gt, "portrait": "approve"}); call("POST", V, Q, {"token": gt, "contact": "direct"})
    code, j = call("POST", MS, W1, dict(first, to="subject")); conv_s = j.get("conversation_id")
    check("après l'accord, il peut aussi écrire à la personne : un second échange", code == 200 and conv_s and conv_s != conv_a, (code, j))
    check("réécrire au proche retombe dans le premier échange", call("POST", MS, W1, dict(first, to="author"))[1].get("conversation_id") == conv_a)
    mine = {c["id"]: c for c in call("GET", MS, W1)[1]["conversations"]}
    check("le visiteur voit ses deux échanges, vers le proche et vers la personne", mine[conv_a]["to_subject"] is False and mine[conv_s]["to_subject"] is True and mine[conv_a]["visitor_city"] == "Quimper" and mine[conv_a]["cv"]["city"] == "Brest")
    check("la personne reçoit l'échange direct, pas l'auteur", any(c["id"] == conv_s for c in call("GET", MS, Q)[1]["conversations"]) and not any(c["id"] == conv_s for c in call("GET", MS, G)[1]["conversations"]))
    check("la personne ne peut pas écrire sur son propre CV", call("POST", MS, Q, dict(first, to="author"))[1].get("error") == "own_cv")
    check("issue inconnue refusée", call("POST", MS, W1, {"action": "outcome", "conversation_id": conv_a, "outcome": "mariage"})[0] == 400)
    check("un tiers ne peut pas déclarer l'issue d'un échange", call("POST", MS, C, {"action": "outcome", "conversation_id": conv_a, "outcome": "met"})[0] == 404)
    check("le visiteur déclare « on continue ailleurs »", call("POST", MS, W1, {"action": "outcome", "conversation_id": conv_a, "outcome": "elsewhere"})[0] == 200)
    check("l'issue est visible des deux côtés", [c for c in call("GET", MS, G)[1]["conversations"] if c["id"] == conv_a][0]["outcome"] == "elsewhere")
    check("le visiteur corrige sa ville", call("POST", MS, W1, {"action": "city", "conversation_id": conv_a, "city": "Rennes"})[0] == 200 and call("POST", MS, G, {"action": "city", "conversation_id": conv_a, "city": "Paris"})[0] == 404)
    check("relance refusée sans le secret de la base", call("POST", MS, body={"hook": "faux", "task": "followup"}, origin=None)[0] == 403)
    code, j = call("POST", V, body={"token": gt, "prenom": "Corentin"})
    check("la personne affiche son prénom", code == 200 and j["first_name"] == "Corentin" and call("GET", FN + "/kindayz-public?cv=" + gid)[1]["cvs"][0]["name"] == "Corentin")
    call("POST", V, body={"token": gt, "prenom": ""})
    check("…puis revient à l'initiale", call("GET", FN + "/kindayz-public?cv=" + gid)[1]["cvs"][0]["name"] == "C.")
    code, j = call("POST", V, body={"token": gt, "pause": True, "reason": "met_kindayz"})
    check("la personne met son portrait en pause", code == 200 and j["paused"] is True)
    check("en pause : plus public, plus de nouvel échange", call("GET", FN + "/kindayz-public?cv=" + gid)[0] == 404 and call("POST", MS, C, dict(first, to="author"))[1].get("error") == "cv_not_found")
    check("en pause : l'échange déjà ouvert continue", call("POST", MS, W1, {"action": "send", "conversation_id": conv_s, "body": "Toujours là ?"})[0] == 200)
    check("en pause : l'offre de lancement reste consommée", call("POST", CK, G, cv_body(code_promo="KINDAYZ27"))[1].get("error") == "promo_already_used")
    check("en pause : sa page reste accessible", call("GET", V + "?token=" + gt)[1].get("paused") is True)
    code, j = call("POST", V, body={"token": gt, "pause": False})
    check("elle le remet en ligne", code == 200 and j["paused"] is False and call("GET", FN + "/kindayz-public?cv=" + gid)[0] == 200)
    stats = db("GET", "kindayz_outcomes?select=kind,reason")[1]
    check("le suivi anonyme a noté la pause et l'issue de l'échange", {"kind": "pause", "reason": "met_kindayz"} in stats and {"kind": "conversation", "reason": "elsewhere"} in stats, stats)
    check("un autre compte ne peut pas supprimer le CV", call("POST", ACC, B, {"action": "delete", "id": gid, "reason": "other"})[0] == 404)
    check("l'auteur complète la ville d'un CV existant", call("POST", ACC, G, {"id": gid, "caractere": "Il écoute vraiment, et il répond.", "passions": "La voile.", "ville": "Lorient"})[1]["cv"]["city"] == "Lorient")
    check("l'auteur supprime son CV", call("POST", ACC, G, {"action": "delete", "id": gid, "reason": "met_elsewhere"})[0] == 200)
    check("CV supprimé : plus de page, plus d'échange, plus dans son espace", call("GET", FN + "/kindayz-public?cv=" + gid)[0] == 404 and not call("GET", MS, W1)[1]["conversations"] and not call("GET", ACC, G)[1]["cvs"])
    check("un utilisateur connecté ne lit pas le suivi directement", call("GET", f"{API}/rest/v1/kindayz_outcomes?select=*", token=A, headers={"apikey": ANON}, origin=None)[0] in (401, 403))

    print("== Paiement : avis de Stripe (simulé, signé avec un secret local)")
    W = FN + "/kindayz-stripe-webhook"
    def pending(session):
        code, rows = db("POST", "kindayz_cv", {"intention": "Rencontre amoureuse", "relation": "Son ami", "genre": "Un homme", "caractere": "c", "passions": "p",
                                                "gabarit": "g", "owner_id": b_id, "stripe_session_id": session, "subject_email": "x@example.test"}, prefer="return=representation")
        return rows[0]["id"]
    def event(kind, session, cv, amount=499, currency="eur", paid="paid", live=False):
        return json.dumps({"type": kind, "livemode": live, "data": {"object": {"id": session, "metadata": {"cv_id": cv}, "payment_status": paid,
                           "amount_total": amount, "currency": currency, "payment_intent": "pi_local_test"}}}).encode()
    def signed(payload, secret=WEBHOOK_SECRET, ts=None):
        ts = ts or int(time.time())
        sig = hmac.new(secret.encode(), f"{ts}.".encode() + payload, hashlib.sha256).hexdigest()
        return call("POST", W, body=payload, headers={"stripe-signature": f"t={ts},v1={sig}"}, origin=None)
    def state(cv): return db("GET", f"kindayz_cv?id=eq.{cv}&select=status,amount_total,validation_status,validation_token")[1][0]

    s1 = "cs_test_local" + secrets.token_hex(8); cv1 = pending(s1)
    code, _ = signed(event("checkout.session.completed", s1, cv1), secret="whsec_mauvais_secret")
    check("fausse signature refusée, CV toujours impayé", code == 400 and state(cv1)["status"] == "pending_payment")
    code, _ = signed(event("checkout.session.completed", s1, cv1), ts=int(time.time()) - 3600)
    check("avis trop ancien refusé (rejeu)", code == 400 and state(cv1)["status"] == "pending_payment")
    code, _ = signed(event("checkout.session.completed", "cs_test_autre_session", cv1))
    check("avis d'une autre session ignoré", code == 200 and state(cv1)["status"] == "pending_payment")
    code, _ = signed(event("checkout.session.completed", s1, cv1, paid="unpaid"))
    check("session non payée ignorée", code == 200 and state(cv1)["status"] == "pending_payment")
    code, _ = signed(event("checkout.session.completed", s1, cv1))
    st = state(cv1)
    check("avis valide → CV payé, validation lancée", code == 200 and st["status"] == "paid" and st["amount_total"] == 499 and st["validation_status"] == "pending" and st["validation_token"], st)
    code, _ = signed(event("checkout.session.expired", s1, cv1))
    check("un CV payé ne redevient pas « expiré »", code == 200 and state(cv1)["status"] == "paid")
    s2 = "cs_test_local" + secrets.token_hex(8); cv2 = pending(s2)
    signed(event("checkout.session.completed", s2, cv2, amount=1))
    check("mauvais montant → jamais marqué payé", state(cv2)["status"] == "payment_failed")
    s3 = "cs_test_local" + secrets.token_hex(8); cv3 = pending(s3)
    signed(event("checkout.session.expired", s3, cv3))
    check("session expirée → CV expiré", state(cv3)["status"] == "expired")
    code, j = call("GET", FN + "/kindayz-status?session_id=" + s1)
    check("la page de retour lit « payé » pour la session payée", code == 200 and j == {"status": "paid", "test": True}, (code, j))
    check("…et « échoué » pour le mauvais montant", call("GET", FN + "/kindayz-status?session_id=" + s2)[1].get("status") == "payment_failed")
    check("session inconnue → 404", call("GET", FN + "/kindayz-status?session_id=cs_test_inconnue0000")[0] == 404)

    print("== Base : aucun accès direct")
    for t in ("kindayz_cv", "kindayz_conversations", "kindayz_messages"):
        code, _ = call("GET", f"{API}/rest/v1/{t}?select=*&limit=1", token=A, headers={"apikey": ANON}, origin=None)
        check(f"un utilisateur connecté ne lit pas {t} directement", code in (401, 403), code)

    print(f"\nRÉSULTAT : {ok} contrôles réussis, {ko} en échec")
    sys.exit(1 if ko else 0)

if __name__ == "__main__":
    main()
