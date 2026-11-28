/* Kindayz — bandeau de l'offre de lancement, affiché sur toutes les pages jusqu'au 31 décembre 2026 inclus. */
(function () {
  if (Date.now() > Date.parse('2026-12-31T22:59:59Z')) {
    // Offre terminée : on retire aussi la mention de l'accueil.
    document.addEventListener('DOMContentLoaded', () => { const o = document.querySelector('#offre-accueil'); if (o) o.remove(); });
    return;
  }
  function show() {
    if (document.querySelector('.promo-bar')) return;
    const bar = document.createElement('a');
    bar.className = 'promo-bar'; bar.href = '/#creation';
    bar.style.cssText = 'display:block;background:#d9b796;color:#311321;text-align:center;padding:10px 16px;font:700 14px/1.4 "DM Sans",Arial,sans-serif;text-decoration:none';
    bar.textContent = 'Offre de lancement : votre premier CV publié gratuitement avec le code KINDAYZ27, jusqu’au 31 décembre. Créer mon CV →';
    document.body.prepend(bar);
  }
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
})();
