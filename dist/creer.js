/* Kindayz — création guidée d'un CV : une question par écran, des amorces pour démarrer, un aperçu en direct.
   La publication elle-même (connexion, code promo, paiement) est gérée par kindayz-pay.js sur le dernier écran. */
(function () {
  const form = document.querySelector('#cv-form'), steps = [...form.querySelectorAll('.step')], LAST = 9, QUESTIONS = 8;
  const bar = document.querySelector('#bar'), count = document.querySelector('#count'), err = document.querySelector('#step-error');
  const prev = document.querySelector('#prev'), next = document.querySelector('#next'), navActions = document.querySelector('#nav-actions');
  const el = (tag, props, kids) => { const e = Object.assign(document.createElement(tag), props || {}); (kids || []).forEach((k) => e.append(k)); return e; };
  const RELATIONS = ['Son ami', 'Son amie', 'Sa sœur', 'Son frère', 'Sa mère', 'Son père', 'Sa cousine', 'Son cousin', 'Sa collègue', 'Son collègue', 'Un autre proche', 'Moi-même'];
  const GABARITS = [['Neutre Kindayz', ''], ['Miami', 'miami'], ['Notting Hill', 'notting'], ['Paris romantique', 'paris'], ['Voyage pastel', 'pastel'], ['Jazz club', 'jazz'], ['Road trip', 'road'], ['Pop art', 'pop'], ['Manga romantique', 'manga'], ['Nouvelle Vague', 'nouvelle'], ['Cinéma italien', 'italien'], ['Hong Kong', 'hongkong']];
  // Amorces : {e} = elle/il, {E} = Elle/Il, {l} = la/le, {s} = son amie… adaptées à la personne présentée.
  const STARTERS = {
    caractere: ['Ce que je remarque quand personne ne {l} regarde, c’est ', '{E} est du genre à ', 'Si vous l’invitez à dîner, attendez-vous à ', 'Ses amis diront tous la même chose : '],
    passions: ['Un dimanche idéal pour {lui}, c’est ', '{E} ne refuse jamais ', 'Vous {l} trouverez souvent '],
    souvenir: ['Je me souviens du jour où ', 'La première fois que je l’ai {vu}, ', '{E} ne le sait pas, mais ce jour-là '],
    defaut: ['Toujours en retard', 'Incapable de choisir un restaurant', 'Chante faux, et fort', 'Garde tout, « au cas où »'],
  };
  let step = 1;
  const val = (n) => { const f = new FormData(form).get(n); return typeof f === 'string' ? f.trim() : ''; };
  const she = () => val('genre') !== 'Un homme';
  function gender(t) { const f = she(); return t.replace(/\{E\}/g, f ? 'Elle' : 'Il').replace(/\{e\}/g, f ? 'elle' : 'il').replace(/\{l\}/g, f ? 'la' : 'le').replace(/\{lui\}/g, f ? 'elle' : 'lui').replace(/\{vu\}/g, f ? 'vue' : 'vu'); }

  // Liens avec la personne et gabarits
  const rel = document.querySelector('#relations');
  RELATIONS.forEach((r) => rel.append(el('label', { className: 'chip-r' }, [el('input', { type: 'radio', name: 'relation', value: r, required: true }), r])));
  // Photos et documents choisis dès la création : ils attendent dans le navigateur jusqu'à la publication.
  let waiting = 0;
  if (window.KindayzAttente && document.querySelector('#pieces-attente')) KindayzAttente.mount(document.querySelector('#pieces-attente'), (n) => { waiting = n; });
  const gab = document.querySelector('#gabarits');
  GABARITS.forEach(([name, file], i) => {
    const input = el('input', { type: 'radio', name: 'gabarit', value: name, checked: i === 0 });
    const pic = file ? Object.assign(el('img', { src: '/templates/' + file + '.webp', alt: 'Gabarit ' + name, loading: 'lazy' }), { width: 800, height: 1131 }) : el('div', { className: 'neutral' }, [el('span', { className: 'ki' })]);
    gab.append(el('label', { className: 'gab' }, [input, pic, el('span', { textContent: name })]));
  });

  function starters() {
    form.querySelectorAll('.starters').forEach((box) => {
      const name = box.dataset.for, field = form.querySelector('[name="' + name + '"]');
      box.replaceChildren(...STARTERS[name].map((t) => {
        const text = gender(t), b = el('button', { type: 'button', className: 'starter', textContent: box.classList.contains('fill') ? text : text.trim() + '…' });
        b.addEventListener('click', () => { field.value = box.classList.contains('fill') ? text : (field.value && !field.value.endsWith(' ') ? field.value + ' ' : field.value) + text; field.focus(); field.dispatchEvent(new Event('input', { bubbles: true })); });
        return b;
      }));
    });
    form.querySelectorAll('h1[data-she]').forEach((h) => h.textContent = she() ? h.dataset.she : h.dataset.he);
    // Les textes d'aide des champs suivent aussi le genre de la personne présentée.
    const f = she();
    form.querySelector('[name=caractere]').placeholder = f ? 'Son caractère, ce qu’on remarque quand on la connaît bien…' : 'Son caractère, ce qu’on remarque quand on le connaît bien…';
    form.querySelector('[name=souvenir]').placeholder = f ? 'Un moment vécu ensemble qui la résume…' : 'Un moment vécu ensemble qui le résume…';
  }

  // Aperçu en direct : la même carte que dans la liste des CV.
  function hook(text) { const first = (String(text || '').match(/^.*?[.!?…](?=\s|$)/) || [String(text || '')])[0].trim(); return first.length > 120 ? first.slice(0, 117).trimEnd() + '…' : first; }
  function preview() {
    const box = document.querySelector('#preview'), amitie = val('intention') === 'Rencontre amicale', f = she();
    box.dataset.kind = amitie ? 'amitie' : 'amour';
    const file = (GABARITS.find((g) => g[0] === val('gabarit')) || [])[1];
    // Avec un gabarit illustré, l'aperçu est l'affiche elle-même, avec le texte écrit dedans.
    const art = file && window.KindayzGabarits ? KindayzGabarits.poster(file, { caractere: val('caractere'), passions: val('passions'), defaut: val('defaut'), souvenir: val('souvenir') }, ['Son caractère s’écrira ici', f ? 'Ce qu’elle aime' : 'Ce qu’il aime', 'Son petit défaut', 'Votre souvenir'], null, amitie ? 'amitie' : 'amour') : null;
    if (art) { box.replaceChildren(art); return; }
    const spine = el('div', { className: 'spine' });
    if (file) spine.append(Object.assign(el('img', { src: '/templates/' + file + '.webp', alt: '' }), { width: 800, height: 1131 })); else spine.append(amitie ? el('span', { className: 'ki' }) : el('span', { textContent: '♡' }));
    const h = hook(val('caractere')), relation = val('relation');
    const kids = [el('div', { className: 'badges' }, [el('span', { className: 'badge-soft' }, amitie ? [el('span', { className: 'ki' }), ' CV de l’amitié'] : ['♡ CV de l’amour'])]),
      el('h3', { className: h ? '' : 'ph', textContent: h ? '« ' + h + ' »' : 'Votre première phrase apparaîtra ici' }),
      el('p', { className: 'who' + (relation ? '' : ' ph'), textContent: relation ? (f ? 'Présentée par ' : 'Présenté par ') + relation.toLowerCase() : 'Présenté par…' })];
    if (val('defaut')) kids.push(el('p', { className: 'chipline', textContent: 'Son petit défaut : ' + val('defaut') }));
    box.replaceChildren(el('article', { className: 'grid-card' }, [spine, el('div', { className: 'card-main' }, kids)]));
  }
  function recap() {
    const res = document.querySelector('#result'); const old = res.querySelector('.preview-full'); if (old) old.remove();
    const dl = el('dl'), f = she();
    [['Intention', val('intention')], ['Vous êtes', val('relation')], ['Sur le CV', val('initiale').toUpperCase() + '. · ' + val('ville')], ['Son caractère', val('caractere')], [f ? 'Ce qu’elle aime' : 'Ce qu’il aime', val('passions')], ['Un souvenir', val('souvenir')], ['Son petit défaut', val('defaut')], ['Gabarit', val('gabarit')], ['Photos et documents', waiting ? waiting + ' fichier' + (waiting > 1 ? 's' : '') + ', joint' + (waiting > 1 ? 's' : '') + ' à la publication' : ''], ['Validation demandée à', val('courriel')], ['Signé (pour elle seulement)', val('courriel') ? val('prenom_auteur') : '']]
      .forEach(([l, v]) => { if (v) dl.append(el('dt', { textContent: l }), el('dd', { textContent: v })); });
    res.querySelector('.sub').after(el('div', { className: 'preview-full' }, [dl]));
  }

  function fail(msg) { err.textContent = msg; err.hidden = false; return false; }
  function valid(n) {
    err.hidden = true;
    if (n === 1 && !val('intention')) return fail('Choisissez le type de rencontre.');
    if (n === 2 && !val('genre')) return fail('Indiquez qui vous présentez.');
    if (n === 2 && !/\p{L}/u.test(val('initiale'))) return fail('Indiquez la première lettre de son prénom.');
    if (n === 2 && val('ville').length < 2) return fail('Indiquez sa ville.');
    if (n === 2 && !val('relation')) return fail('Indiquez votre lien avec la personne.');
    if (n === 3 && val('caractere').length < 10) return fail('Écrivez au moins une phrase sur son caractère.');
    if (n === 4 && val('passions').length < 5) return fail('Écrivez au moins quelques mots sur ce qu’elle ou il aime.');
    if (n === 8) {
      const mail = form.querySelector('[name=courriel]');
      if (mail.value.trim() && !mail.checkValidity()) return fail('Cette adresse e-mail ne semble pas valide. Vous pouvez aussi laisser le champ vide.');
      if (mail.value.trim() && !val('prenom_auteur')) return fail('Indiquez votre prénom : la personne doit savoir qui a écrit son portrait.');
      if (!form.querySelector('[name=anonyme]').checked) return fail('Cochez la case de confirmation pour continuer.');
    }
    return true;
  }
  function show(n) {
    step = n; steps.forEach((s) => s.hidden = Number(s.dataset.step) !== n);
    bar.style.width = Math.round(Math.min(n, LAST) / LAST * 100) + '%';
    count.textContent = n >= LAST ? 'Récapitulatif' : 'Question ' + n + ' sur ' + QUESTIONS;
    prev.hidden = n === 1; navActions.hidden = n === LAST;
    next.textContent = n === QUESTIONS ? 'Voir mon CV' : 'Continuer';
    err.hidden = true; starters(); preview(); if (n === LAST) recap();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const focus = steps[n - 1].querySelector('textarea, input[type=text], input[type=email]'); if (focus && window.matchMedia('(min-width: 861px)').matches) focus.focus({ preventScroll: true });
  }
  next.addEventListener('click', () => { if (!valid(step)) return; if (step === QUESTIONS) form.requestSubmit(); else show(step + 1); });
  prev.addEventListener('click', () => show(step - 1));
  document.querySelector('#edit-result').addEventListener('click', () => show(3));
  // Choix uniques : on avance tout seul après le choix, comme dans un questionnaire.
  form.addEventListener('change', (e) => {
    preview(); starters();
    if (e.target.name === 'intention' && step === 1) setTimeout(() => show(2), 220);
  });
  form.addEventListener('input', (e) => {
    preview();
    if (e.target.name === 'courriel') { const on = !!e.target.value.trim(); document.querySelector('#prenom-field').hidden = !on; document.querySelector('#prenom-help').hidden = !on; }
    const c = form.querySelector('[data-counter="' + e.target.name + '"]'); if (c) c.textContent = e.target.value.length + ' / 500';
  });
  // « submit » = passage au récapitulatif (kindayz-pay.js s'en sert aussi pour revenir après la connexion).
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    for (let n = 1; n <= QUESTIONS; n++) if (!valid(n)) { show(n); valid(n); return; }
    show(LAST);
  });
  form.checkValidity = () => { for (let n = 1; n <= QUESTIONS; n++) if (!valid(n)) return false; return true; };
  form.reportValidity = form.checkValidity;
  show(1);
})();
