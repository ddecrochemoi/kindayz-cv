/* Kindayz — pages « CV de l'amour » et « CV de l'amitié » : filtres, swipe, favoris, message. */
(function () {
  const root = document.querySelector('#catalogue');
  const KIND = root.dataset.kind;                      // "amour" | "amitie"
  const TEST = new URLSearchParams(location.search).get('test') === '1';
  const API = 'https://dqzbblsexdvgnycidbtb.supabase.co/functions/v1/kindayz-public';
  const FAV_KEY = 'kindayz_favoris_' + KIND, SEEN_KEY = 'kindayz_vus_' + KIND;
  const $ = (s) => root.querySelector(s);
  const el = (tag, props, kids) => { const e = Object.assign(document.createElement(tag), props || {}); (kids || []).forEach((k) => e.append(k)); return e; };
  const load = (k) => { try { return new Set(JSON.parse(localStorage.getItem(k) || '[]')); } catch (e) { return new Set(); } };
  const save = (k, set) => { try { localStorage.setItem(k, JSON.stringify([...set])); } catch (e) {} };

  // Téléphone : on fait défiler les portraits un par un (swipe). Ordinateur : on les voit tous en grille.
  const PHONE = window.matchMedia('(max-width: 760px)').matches;
  let all = [], favs = load(FAV_KEY), seen = load(SEEN_KEY), view = PHONE ? 'swipe' : 'list';
  const search = $('#f-search'), gender = $('#f-gender'), info = $('#cat-info');
  const deck = $('#deck'), grid = $('#grid'), favGrid = $('#favs');

  const GABARITS = { 'Miami': 'miami', 'Notting Hill': 'notting', 'Paris romantique': 'paris', 'Voyage pastel': 'pastel', 'Jazz club': 'jazz', 'Road trip': 'road', 'Pop art': 'pop', 'Manga romantique': 'manga', 'Nouvelle Vague': 'nouvelle', 'Cinéma italien': 'italien', 'Hong Kong': 'hongkong' };
  // Accroche : la première phrase du portrait, celle qui donne envie de lire la suite.
  function hook(text) {
    const first = (String(text || '').match(/^.*?[.!?…](?=\s|$)/) || [String(text || '')])[0].trim();
    return first.length > 120 ? first.slice(0, 117).trimEnd() + '…' : first;
  }
  // Bande illustrée : le bord du gabarit choisi par l'auteur, ou un dégradé pour le gabarit neutre.
  function spine(p) {
    const d = el('div', { className: 'spine' });
    if (p.art) { const i = el('img', { src: '/templates/' + p.art + '.webp', alt: '', loading: 'lazy' }); i.width = 800; i.height = 1131; d.append(i); }
    else d.append(el('span', { textContent: KIND === 'amour' ? '♡' : '✳' }));
    return d;
  }
  function badges(p) {
    const b = el('div', { className: 'badges' }, [el('span', { className: 'badge-soft', textContent: label(p) })]);
    if (p.validated) b.append(el('span', { className: 'badge-ok', textContent: '✓ Validé par la personne', title: 'La personne présentée a lu et validé ce portrait.' }));
    return b;
  }
  function fromServer(c) {
    const she = c.genre === 'f';
    const paras = [c.caractere, (she ? 'Ce qu’elle aime : ' : 'Ce qu’il aime : ') + c.passions];
    if (c.souvenir) paras.push(c.souvenir);
    if (c.defaut) paras.push('Son petit défaut : ' + c.defaut);
    return { id: 'cv-' + c.id, gender: c.genre, paras, author: (she ? 'Présentée par ' : 'Présenté par ') + c.relation.toLowerCase(), validated: c.validated, demo: false, art: GABARITS[c.gabarit] || '', hook: hook(c.caractere), defaut: c.defaut || '' };
  }
  function fromDemo(p) { return { id: 'ex-' + p.id, gender: p.gender, paras: p.paras, author: p.author, validated: false, demo: true, art: '', hook: hook(p.paras[0]), defaut: '' }; }

  function title(p) { return p.hook ? '« ' + p.hook + ' »' : (p.gender === 'f' ? 'Un portrait raconté par ses proches' : 'Une histoire racontée par ses proches'); }
  function label(p) { return (KIND === 'amour' ? '♡ CV de l’amour' : '✳ CV de l’amitié') + (p.demo ? ' · exemple' : ''); }
  function chatLink(p) {
    // Les messages arrivent dans l'espace du proche qui a écrit le CV (messagerie Kindayz).
    if (p.demo) { const s = el('button', { type: 'button', textContent: 'Portrait d’exemple', disabled: true }); s.title = 'Ce portrait est un exemple fictif : on ne peut pas lui écrire.'; s.style.opacity = '.5'; return s; }
    return el('a', { className: 'primary', textContent: 'Écrire à son proche', href: '/compte.html?ecrire=' + encodeURIComponent(p.id.slice(3)) });
  }
  function filtered() {
    const q = search.value.trim().toLocaleLowerCase('fr');
    return all.filter((p) => (gender.value === 'tous' || p.gender === gender.value) && (!q || [p.author, ...p.paras].join(' ').toLocaleLowerCase('fr').includes(q)));
  }
  function favButton(p) {
    const b = el('button', { type: 'button' });
    const paint = () => { b.textContent = favs.has(p.id) ? '♥ Dans mes favoris' : '♡ Ajouter aux favoris'; b.setAttribute('aria-pressed', favs.has(p.id)); };
    b.addEventListener('click', () => { favs.has(p.id) ? favs.delete(p.id) : favs.add(p.id); save(FAV_KEY, favs); paint(); counts(); if (view === 'favs') render(); });
    paint(); return b;
  }
  function open(p) {
    const d = $('#cv-dialog'), box = $('#cv-body'); box.replaceChildren();
    box.append(badges(p), el('h2', { textContent: title(p) }), el('p', { className: 'who', textContent: p.author }));
    p.paras.forEach((t) => box.append(el('p', { textContent: t })));
    box.append(el('div', { className: 'card-actions' }, [chatLink(p), favButton(p), Object.assign(el('button', { type: 'button', textContent: 'Fermer' }), { onclick: () => d.close() })]));
    d.showModal();
  }
  function gridCard(p) {
    const more = el('button', { type: 'button', textContent: 'Lire le CV' }); more.addEventListener('click', () => open(p));
    const kids = [badges(p), el('h3', { textContent: title(p) }), el('p', { className: 'who', textContent: p.author })];
    if (p.defaut) kids.push(el('p', { className: 'chipline', textContent: 'Son petit défaut : ' + p.defaut }));
    kids.push(el('div', { className: 'card-actions' }, [more, favButton(p), chatLink(p)]));
    const card = el('article', { className: 'grid-card' }, [spine(p), el('div', { className: 'card-main' }, kids)]);
    card.querySelector('h3').addEventListener('click', () => open(p));
    return card;
  }
  function emptyBox(text, withCta) {
    const kids = [el('p', { textContent: text })];
    if (withCta) kids.push(el('a', { className: 'cta', href: '/#creation', textContent: 'Créer un CV' }));
    return el('div', { className: 'empty' }, kids);
  }

  /* ---- Swipe ---- */
  function queue() { return filtered().filter((p) => !seen.has(p.id) && !favs.has(p.id)); }
  function decide(p, keep, card) {
    if (keep) { favs.add(p.id); save(FAV_KEY, favs); } else { seen.add(p.id); save(SEEN_KEY, seen); }
    if (card) { card.style.transform = 'translateX(' + (keep ? 520 : -520) + 'px) rotate(' + (keep ? 18 : -18) + 'deg)'; card.style.opacity = '0'; }
    counts(); setTimeout(renderDeck, card ? 230 : 0);
  }
  function swipeCard(p, top) {
    const yes = el('span', { className: 'stamp yes', textContent: 'FAVORI' }), no = el('span', { className: 'stamp no', textContent: 'PASSER' });
    const body = el('div', { className: 'body' }); p.paras.forEach((t) => body.append(el('p', { textContent: t })));
    const card = el('article', { className: 'swipe-card' + (top ? '' : ' behind') }, [spine(p), el('div', { className: 'card-main' }, [yes, no, badges(p), el('h3', { textContent: title(p) }), el('p', { className: 'who', textContent: p.author }), body])]);
    if (!top) return card;
    let x0 = null, dx = 0;
    card.addEventListener('pointerdown', (e) => { if (e.target.closest('a,button')) return; x0 = e.clientX; dx = 0; card.classList.add('drag'); card.setPointerCapture(e.pointerId); });
    card.addEventListener('pointermove', (e) => { if (x0 === null) return; dx = e.clientX - x0; card.style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 18 + 'deg)'; yes.style.opacity = Math.max(0, Math.min(1, dx / 90)); no.style.opacity = Math.max(0, Math.min(1, -dx / 90)); });
    const end = () => { if (x0 === null) return; x0 = null; card.classList.remove('drag'); if (Math.abs(dx) > 110) decide(p, dx > 0, card); else { card.style.transform = ''; yes.style.opacity = no.style.opacity = 0; } };
    card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
    return card;
  }
  let current = null, currentCard = null;
  function renderDeck() {
    deck.replaceChildren(); const q = queue(); current = q[0] || null; currentCard = null;
    $('#b-pass').disabled = $('#b-keep').disabled = $('#b-read').disabled = !current;
    if (!current) {
      deck.append(emptyBox(all.length ? 'Vous avez parcouru tous les portraits correspondant à vos filtres.' : (KIND === 'amitie' ? 'Les premiers CV de l’amitié arrivent. Et si vous publiiez le premier ? C’est offert avec le code KINDAYZ27 jusqu’au 31 décembre.' : 'Les premiers CV de l’amour arrivent. Et si vous publiiez le premier ? C’est offert avec le code KINDAYZ27 jusqu’au 31 décembre.'), true));
      const again = el('button', { className: 'pill', type: 'button', textContent: 'Revoir les portraits passés' });
      again.addEventListener('click', () => { seen = new Set(); save(SEEN_KEY, seen); renderDeck(); });
      if (all.length && seen.size) deck.firstChild.append(again);
      return;
    }
    if (q[1]) deck.append(swipeCard(q[1], false));
    currentCard = swipeCard(current, true); deck.append(currentCard);
  }
  $('#b-pass').addEventListener('click', () => current && decide(current, false, currentCard));
  $('#b-keep').addEventListener('click', () => current && decide(current, true, currentCard));
  $('#b-read').addEventListener('click', () => current && open(current));
  document.addEventListener('keydown', (e) => {
    if (view !== 'swipe' || !current || $('#cv-dialog').open || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowRight') decide(current, true, currentCard); if (e.key === 'ArrowLeft') decide(current, false, currentCard);
  });

  function counts() { $('#t-favs').textContent = 'Mes favoris (' + [...favs].filter((id) => all.some((p) => p.id === id)).length + ')'; }
  function render() {
    $('#p-swipe').hidden = view !== 'swipe'; $('#p-list').hidden = view !== 'list'; $('#p-favs').hidden = view !== 'favs';
    root.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.view === view));
    const f = filtered(); const real = all.filter((p) => !p.demo).length;
    info.textContent = f.length + ' portrait(s)' + (all.some((p) => p.demo) ? (real ? ' · dont des exemples fictifs signalés « exemple »' : ' · portraits d’exemple, fictifs') : '') + (TEST ? ' · mode test' : '');
    if (view === 'swipe') renderDeck();
    if (view === 'list') { grid.replaceChildren(); f.length ? f.forEach((p) => grid.append(gridCard(p))) : grid.append(emptyBox(all.length ? 'Aucun portrait ne correspond à votre recherche.' : (KIND === 'amitie' ? 'Les premiers CV de l’amitié arrivent. Et si vous publiiez le premier ? C’est offert avec le code KINDAYZ27 jusqu’au 31 décembre.' : 'Les premiers CV de l’amour arrivent. Et si vous publiiez le premier ? C’est offert avec le code KINDAYZ27 jusqu’au 31 décembre.'), true)); }
    if (view === 'favs') { favGrid.replaceChildren(); const l = all.filter((p) => favs.has(p.id)); l.length ? l.forEach((p) => favGrid.append(gridCard(p))) : favGrid.append(emptyBox('Vous n’avez pas encore de favori. Faites glisser un portrait vers la droite ou touchez ♡ pour le garder ici.', false)); }
    counts();
  }
  root.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
    view = b.dataset.view; render();
    history.replaceState(null, '', location.pathname + location.search + (view === 'favs' ? '#favoris' : ''));
    window.dispatchEvent(new Event('hashchange'));
  }));
  // La barre du bas renvoie vers « Favoris » par l'adresse : on suit le # de l'adresse.
  try { localStorage.setItem('kindayz_dernier_univers', KIND); } catch (e) {}
  if (location.hash === '#favoris') view = 'favs';
  window.addEventListener('hashchange', () => { const want = location.hash === '#favoris' ? 'favs' : (view === 'favs' ? (PHONE ? 'swipe' : 'list') : view); if (want !== view) { view = want; render(); } });
  [search, gender].forEach((i) => i.addEventListener('input', render));
  $('#cv-dialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

  (async function start() {
    let real = [];
    try { const r = await fetch(API + '?intention=' + KIND + (TEST ? '&test=1' : '')); if (r.ok) real = (await r.json()).cvs.map(fromServer); } catch (e) {}
    const demos = (KIND === 'amour' && typeof DEMO_PROFILES !== 'undefined') ? DEMO_PROFILES.map(fromDemo) : [];
    all = real.concat(demos); render();
  })();
})();
