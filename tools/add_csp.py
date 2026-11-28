#!/usr/bin/env python3
"""Ajoute à chaque page de dist/ une politique de sécurité du contenu (CSP) et le garde anti-cadre.
Les scripts intégrés sont autorisés par leur empreinte SHA-256 : aucun autre script intégré ne peut s'exécuter.
À relancer après toute modification d'une page : python3 tools/add_csp.py"""
import base64, hashlib, pathlib, re

DIST = pathlib.Path(__file__).resolve().parent.parent / "dist"
API = "https://dqzbblsexdvgnycidbtb.supabase.co"
META_RE = re.compile(r'<meta http-equiv="Content-Security-Policy"[^>]*>')
ICONS = '<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><meta name="theme-color" content="#311321">'
GUARD = '<script src="/guard.js"></script>'
PROMO = '<script src="/promo.js" defer></script>'
NAV = '<script src="/nav.js" defer></script>'
SCRIPT_RE = re.compile(r"<script(?P<attrs>[^>]*)>(?P<body>.*?)</script>", re.S)

def process(path):
    s = path.read_text(encoding="utf-8")
    s = META_RE.sub("", s).replace(ICONS, "").replace(GUARD, "").replace(PROMO, "").replace(NAV, "")
    hashes = []
    for m in SCRIPT_RE.finditer(s):
        attrs, body = m.group("attrs"), m.group("body")
        if "src=" in attrs or "application/ld+json" in attrs or not body.strip():
            continue
        hashes.append("'sha256-" + base64.b64encode(hashlib.sha256(body.encode("utf-8")).digest()).decode() + "'")
    csp = "; ".join([
        "default-src 'self'",
        "script-src 'self' " + " ".join(dict.fromkeys(hashes)) if hashes else "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        f"img-src 'self' data: {API}",
        f"connect-src 'self' {API}",
        "object-src 'none'", "base-uri 'self'", "form-action 'self'",
    ])
    promo = "" if path.name in ("validation.html", "moderation.html", "merci.html", "paiement-annule.html") else PROMO
    promo += "" if path.name == "validation.html" else NAV  # la page de validation s'adresse à la personne présentée, sans navigation
    meta = f'<meta http-equiv="Content-Security-Policy" content="{csp}">' + ICONS + GUARD + promo
    s2, n = re.subn(r'(<meta charset="utf-8">)', lambda m: m.group(1) + meta, s, count=1)
    assert n == 1, path
    path.write_text(s2, encoding="utf-8")
    return len(hashes)

if __name__ == "__main__":
    pages = [p for p in DIST.rglob("*.html") if "vendor" not in p.parts and not p.name.startswith("google")]
    for p in sorted(pages):
        print(f"{process(p)} script(s) intégré(s)  {p.relative_to(DIST)}")
