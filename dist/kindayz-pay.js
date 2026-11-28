/* Kindayz — publication d'un CV depuis le récapitulatif : connexion, code de lancement ou paiement. */
(function () {
  const TEST = new URLSearchParams(location.search).get('test') === '1';
  const FIELDS = ['intention', 'relation', 'genre', 'caractere', 'passions', 'souvenir', 'defaut', 'gabarit', 'courriel', 'prenom_auteur', 'initiale', 'ville'];
  const DRAFT = 'kindayz_draft', RESUME = 'kindayz_resume';
  const ERR = {
    invalid_promo: 'Ce code promo n’est pas valable.', promo_expired: 'Cette offre est terminée.',
    promo_already_used: 'L’offre de lancement vaut pour votre première publication : vous en avez déjà une.',
    payment_not_available: 'Le paiement en ligne ouvre très bientôt. En attendant, utilisez le code de lancement.',
    too_many_requests: 'Vous avez créé beaucoup de CV aujourd’hui. Réessayez demain.', auth_required: 'Connectez-vous pour publier.',
  };
  const form = document.querySelector('#cv-form');
  const btn = document.querySelector('#pay-btn'), note = document.querySelector('#pay-notice'), err = document.querySelector('#pay-error');
  const terms = document.querySelector('#pay-terms'), box = document.querySelector('#auth-box');
  const el = (tag, props, kids) => { const e = Object.assign(document.createElement(tag), props || {}); (kids || []).forEach((k) => e.append(k)); return e; };
  let logged = false, state = { payment: 'off', promo_active: false };

  // Bloc « code promo », inséré au-dessus de la connexion.
  const code = el('input', { type: 'text', maxLength: 40, placeholder: 'Code promo', autocomplete: 'off' });
  code.setAttribute('aria-label', 'Code promo'); code.style.textTransform = 'uppercase';
  const hint = el('p', { className: 'form-help' });
  const promoBox = el('div', { className: 'auth-box' }, [el('p', { className: 'auth-title', textContent: 'Vous avez un code promo ?' }), el('div', { className: 'auth-row' }, [code]), hint]);
  box.before(promoBox);
  const free = el('button', { type: 'button', textContent: 'Publier gratuitement', hidden: true });
  btn.before(free);

  function values() {
    const d = new FormData(form), o = {};
    FIELDS.forEach((k) => o[k] = d.get(k) || '');
    o.anonyme = d.get('anonyme') === 'on';
    return o;
  }
  function saveDraft() { try { localStorage.setItem(DRAFT, JSON.stringify(Object.assign(values(), { code_promo: code.value }))); } catch (e) {} }
  function restoreDraft() {
    let o; try { o = JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch (e) {}
    if (!o) return false;
    FIELDS.forEach((k) => {
      const all = form.querySelectorAll('[name="' + k + '"]');
      if (all.length && all[0].type === 'radio') { all.forEach((r) => r.checked = r.value === o[k]); return; }
      if (all[0]) all[0].value = o[k] || '';
    });
    const c = form.querySelector('[name=anonyme]'); if (c) c.checked = !!o.anonyme;
    code.value = o.code_promo || '';
    return true;
  }
  function paint() {
    const hasCode = !!code.value.trim();
    const canPay = state.payment === 'live' || (state.payment === 'test' && TEST);
    free.hidden = !hasCode; free.disabled = !logged;
    btn.hidden = hasCode || !canPay; btn.disabled = !logged;
    btn.textContent = state.payment === 'live' ? 'Payer 4,99 €' : 'Payer 4,99 € (test)';
    note.hidden = !(canPay && state.payment === 'test' && !hasCode);
    terms.hidden = false;
    hint.replaceChildren();
    if (state.promo_active) {
      const use = el('button', { type: 'button', className: 'auth-link', textContent: 'Utiliser le code KINDAYZ27' });
      use.addEventListener('click', () => { code.value = 'KINDAYZ27'; paint(); });
      hint.append('Offre de lancement : votre première publication est offerte jusqu’au 31 décembre. ', use);
    }
    if (!hasCode && !canPay) hint.append(el('div', { textContent: state.promo_active ? 'Le paiement en ligne ouvre très bientôt : pour publier dès maintenant, utilisez le code de lancement.' : 'Le paiement en ligne ouvre très bientôt.' }));
  }
  code.addEventListener('input', paint);
  form.addEventListener('submit', () => { if (form.checkValidity()) saveDraft(); });
  box.hidden = false; paint();

  fetch(KindayzAuth.FUNCTIONS + '/kindayz-checkout', { cache: 'no-store' }).then((r) => r.json()).then((j) => { state = j; paint(); }).catch(() => {});

  KindayzAuth.mount(box, {
    title: 'Avant de publier : connectez-vous ou créez votre compte pour retrouver et modifier votre CV',
    redirectTo: location.origin + location.pathname + (TEST ? '?test=1' : ''),
    beforeLeave: () => { saveDraft(); try { localStorage.setItem(RESUME, '1'); } catch (e) {} },
    onChange: (session) => { logged = !!session; paint(); },
  }).catch(() => { err.textContent = 'La connexion n’a pas pu être chargée. Rechargez la page.'; err.hidden = false; });

  // Retour après connexion (lien e-mail ou Google) : on rouvre le récapitulatif.
  try {
    if (localStorage.getItem(RESUME) === '1') {
      localStorage.removeItem(RESUME);
      if (restoreDraft() && form.checkValidity()) { form.requestSubmit(); paint(); }
    }
  } catch (e) {}

  async function publish(button, withCode) {
    if (!form.reportValidity()) return;
    const label = button.textContent;
    button.disabled = true; button.textContent = withCode ? 'Publication…' : 'Redirection vers le paiement…'; err.hidden = true;
    try {
      const token = await KindayzAuth.token();
      if (!token) throw new Error(ERR.auth_required);
      const body = values(); if (withCode) body.code_promo = code.value.trim(); else if (state.payment === 'test') body.test = true;
      const r = await fetch(KindayzAuth.FUNCTIONS + '/kindayz-checkout', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok || !j.url) throw new Error(ERR[j.error] || 'La publication n’a pas pu être lancée. Rien n’a été débité. Vous pouvez réessayer.');
      try { localStorage.removeItem(DRAFT); } catch (e) {}
      location.href = j.url;
    } catch (e) {
      err.textContent = e.message; err.hidden = false; button.textContent = label; paint();
    }
  }
  free.addEventListener('click', () => publish(free, true));
  btn.addEventListener('click', () => publish(btn, false));
})();
