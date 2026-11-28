/* Kindayz — paiement en mode test (?test=1) : connexion exigée juste avant de payer. */
(function () {
  if (new URLSearchParams(location.search).get('test') !== '1') return;
  const FIELDS = ['intention', 'relation', 'genre', 'caractere', 'passions', 'souvenir', 'defaut', 'gabarit', 'courriel'];
  const DRAFT = 'kindayz_draft', RESUME = 'kindayz_resume';
  const form = document.querySelector('#cv-form');
  const btn = document.querySelector('#pay-btn'), note = document.querySelector('#pay-notice'), err = document.querySelector('#pay-error');
  const demo = document.querySelector('#result > .notice'), box = document.querySelector('#auth-box');
  const LABEL = 'Payer 4,99 € (test)';
  let logged = false;

  btn.hidden = false; note.hidden = false; box.hidden = false; const terms = document.querySelector('#pay-terms'); if (terms) terms.hidden = false; if (demo) demo.hidden = true;
  btn.disabled = true;

  function values() {
    const d = new FormData(form), o = {};
    FIELDS.forEach((k) => o[k] = d.get(k) || '');
    o.anonyme = d.get('anonyme') === 'on';
    return o;
  }
  function saveDraft() { try { localStorage.setItem(DRAFT, JSON.stringify(values())); } catch (e) {} }
  function restoreDraft() {
    let o; try { o = JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch (e) {}
    if (!o) return false;
    FIELDS.forEach((k) => {
      if (k === 'gabarit') { form.querySelectorAll('[name=gabarit]').forEach((r) => r.checked = r.value === o[k]); return; }
      const f = form.querySelector('[name="' + k + '"]'); if (f) f.value = o[k] || '';
    });
    const c = form.querySelector('[name=anonyme]'); if (c) c.checked = !!o.anonyme;
    return true;
  }
  // Le récapitulatif s'affiche après « submit » : on garde alors le brouillon dans ce navigateur.
  form.addEventListener('submit', () => { if (form.checkValidity()) saveDraft(); });

  KindayzAuth.mount(box, {
    title: 'Avant de payer : connectez-vous ou créez votre compte pour retrouver et modifier votre CV',
    redirectTo: location.origin + '/?test=1',
    beforeLeave: () => { saveDraft(); try { localStorage.setItem(RESUME, '1'); } catch (e) {} },
    onChange: (session) => { logged = !!session; btn.disabled = !logged; },
  }).catch(() => { err.textContent = 'La connexion n’a pas pu être chargée. Rechargez la page.'; err.hidden = false; });

  // Retour après connexion (lien e-mail ou Google) : on rouvre le récapitulatif.
  try {
    if (localStorage.getItem(RESUME) === '1') {
      localStorage.removeItem(RESUME);
      if (restoreDraft() && form.checkValidity()) form.requestSubmit();
    }
  } catch (e) {}

  btn.addEventListener('click', async () => {
    if (!form.reportValidity()) return;
    btn.disabled = true; btn.textContent = 'Redirection vers le paiement…'; err.hidden = true;
    try {
      const token = await KindayzAuth.token();
      if (!token) throw new Error('connexion requise');
      const r = await fetch(KindayzAuth.FUNCTIONS + '/kindayz-checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
        body: JSON.stringify(values()),
      });
      const j = await r.json();
      if (!r.ok || !j.url) throw new Error(j.error || 'erreur');
      try { localStorage.removeItem(DRAFT); } catch (e) {}
      location.href = j.url;
    } catch (e) {
      err.textContent = 'Le paiement n’a pas pu être lancé (' + e.message + '). Rien n’a été débité. Vous pouvez réessayer.';
      err.hidden = false; btn.disabled = !logged; btn.textContent = LABEL;
    }
  });
})();
