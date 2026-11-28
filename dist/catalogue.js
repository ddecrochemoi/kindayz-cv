/* Kindayz — pages « CV de l'amour » et « CV de l'amitié » : filtres, swipe, favoris, message. */
(function () {
  const root = document.querySelector('#catalogue');
  const KIND = root.dataset.kind;                      // "amour" | "amitie"
  const TEST = new URLSearchParams(location.search).get('test') === '1';
  const API = 'https://dqzbblsexdvgnycidbtb.supabase.co/functions/v1/kindayz-public';
  const FAV_KEY = 'kindayz_favoris_' + KIND;
  const $ = (s) => root.querySelector(s);
  const el = (tag, props, kids) => { const e = Object.assign(document.createElement(tag), props || {}); (kids || []).forEach((k) => e.append(k)); return e; };
  const load = (k) => { try { return new Set(JSON.parse(localStorage.getItem(k) || '[]')); } catch (e) { return new Set(); } };
  const save = (k, set) => { try { localStorage.setItem(k, JSON.stringify([...set])); } catch (e) {} };

  // Téléphone : on fait défiler les portraits un par un (swipe). Ordinateur : on les voit tous en grille.
  const PHONE = window.matchMedia('(max-width: 760px)').matches;
  let all = [], favs = load(FAV_KEY), view = PHONE ? 'swipe' : 'list';
  const search = $('#f-search'), gender = $('#f-gender'), city = $('#f-city'), info = $('#cat-info');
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
    else d.append(KIND === 'amour' ? el('span', { textContent: '♡' }) : el('span', { className: 'ki' }));
    return d;
  }
  function badges(p) {
    const b = el('div', { className: 'badges' }, [el('span', { className: 'badge-soft' }, KIND === 'amour' ? [label(p)] : [el('span', { className: 'ki' }), ' ' + label(p)])]);
    if (p.voices > 1) b.append(el('span', { className: 'badge-soft', textContent: p.voices + ' voix', title: 'Ce portrait est écrit par ' + p.voices + ' proches.' }));
    if (p.validated) b.append(el('span', { className: 'badge-ok', textContent: '✓ Validé par la personne', title: 'La personne présentée a lu et validé ce portrait.' }));
    return b;
  }
  function fromServer(c) {
    const she = c.genre === 'f';
    const paras = [c.caractere, (she ? 'Ce qu’elle aime : ' : 'Ce qu’il aime : ') + c.passions];
    if (c.souvenir) paras.push(c.souvenir);
    if (c.defaut) paras.push('Son petit défaut : ' + c.defaut);
    // Les autres proches invités par l'auteur : chaque ajout est signé de leur lien avec la personne.
    const files = c.pieces || [];
    const voices = c.contributions || [];
    voices.forEach((v) => paras.push(v.relation + ' ajoute : ' + v.body));
    const others = voices.map((v) => v.relation.toLowerCase());
    const signed = [c.relation.toLowerCase()].concat(others);
    const authors = signed.length > 1 ? signed.slice(0, -1).join(', ') + ' et ' + signed[signed.length - 1] : signed[0];
    return { id: 'cv-' + c.id, gender: c.genre, paras, author: (she ? 'Présentée par ' : 'Présenté par ') + authors, voices: voices.length + 1, validated: c.validated, direct: !!c.direct, files, name: c.name || '', city: c.city || '', url: 'https://kindayz.app/cv.html?id=' + c.id, fields: { caractere: c.caractere, passions: c.passions, defaut: c.defaut, souvenir: c.souvenir }, extra: voices.map((v) => v.relation + ' ajoute : ' + v.body), demo: false, art: GABARITS[c.gabarit] || '', hook: hook(c.caractere), defaut: c.defaut || '' };
  }
  function fromDemo(p) { return { id: 'ex-' + p.id, gender: p.gender, paras: p.paras, author: p.author, validated: false, demo: true, art: '', hook: hook(p.paras[0]), defaut: '' }; }

  // Photos et documents joints : floutés ou verrouillés tant que la personne n'a pas validé son portrait.
  const FILES = API.replace('kindayz-public', 'kindayz-files') + '?piece=';
  function pieces(p) {
    const list = p.files || [];
    if (!list.length) return '';
    const box = el('div', { className: 'pieces' });
    list.forEach((f) => {
      if (f.kind === 'image') {
        const img = el('img', { src: FILES + f.id, alt: f.state === 'open' ? 'Photo jointe au portrait' : 'Photo floutée', loading: 'lazy' });
        if (f.state === 'open') box.append(el('a', { className: 'piece', href: FILES + f.id, target: '_blank', rel: 'noopener' }, [img]));
        else box.append(el('span', { className: 'piece flou', title: 'Photo floutée tant que la personne n’a pas validé son portrait.' }, [img]));
      } else {
        const tag = f.kind === 'pdf' ? 'PDF' : 'Présentation';
        if (f.state === 'open') box.append(el('a', { className: 'piece doc', href: FILES + f.id, textContent: tag + ' · ' + f.name }));
        else box.append(el('span', { className: 'piece doc locked', textContent: tag + ' · visible après validation', title: 'Ce document sera visible quand la personne aura validé son portrait.' }));
      }
    });
    const wrap = el('div', { className: 'pieces-wrap' }, [box]);
    if (list.some((f) => f.state === 'blurred')) wrap.append(el('p', { className: 'pieces-note', textContent: 'Photos floutées tant que la personne n’a pas validé son portrait.' }));
    return wrap;
  }

  function title(p) { return p.hook ? '« ' + p.hook + ' »' : (p.gender === 'f' ? 'Un portrait raconté par ses proches' : 'Une histoire racontée par ses proches'); }
  function label(p) { return (KIND === 'amour' ? '♡ CV de l’amour' : 'CV de l’amitié') + (p.demo ? ' · exemple' : ''); }
  function chatLink(p) {
    // Les messages arrivent dans l'espace du proche qui a écrit le CV (messagerie Kindayz).
    if (p.demo) { const s = el('button', { type: 'button', textContent: 'Portrait d’exemple', disabled: true }); s.title = 'Ce portrait est un exemple fictif : on ne peut pas lui écrire.'; s.style.opacity = '.5'; return s; }
    return el('a', { className: 'primary', textContent: p.direct ? (p.gender === 'f' ? 'Lui écrire directement' : 'Lui écrire directement') : 'Écrire à son proche', href: '/compte.html?ecrire=' + encodeURIComponent(p.id.slice(3)) });
  }
  function filtered() {
    const q = search.value.trim().toLocaleLowerCase('fr');
    const town = city ? city.value : '';
    return all.filter((p) => (gender.value === 'tous' || p.gender === gender.value) && (!town || p.city === town) && (!q || [p.author, p.city || '', ...p.paras].join(' ').toLocaleLowerCase('fr').includes(q)));
  }
  function favButton(p) {
    const b = el('button', { type: 'button' });
    const paint = () => { b.textContent = favs.has(p.id) ? '♥︎ Dans mes favoris' : '♡ Ajouter aux favoris'; b.setAttribute('aria-pressed', favs.has(p.id)); };
    b.addEventListener('click', () => { favs.has(p.id) ? favs.delete(p.id) : favs.add(p.id); save(FAV_KEY, favs); paint(); counts(); if (view === 'favs') render(); });
    paint(); return b;
  }
  // L'affiche du gabarit, avec le texte du CV écrit dedans (rien si le CV n'a pas de gabarit illustré).
  function poster(p) { return p.art && p.fields && window.KindayzGabarits ? KindayzGabarits.poster(p.art, p.fields, null, p.url, KIND) : null; }
  // « C., Brest · Présenté par son ami » : l'initiale (ou le prénom si la personne l'a décidé) et la ville.
  function who(p) {
    const id = [p.name, p.city].filter(Boolean).join(', ');
    return el('p', { className: 'who' }, id ? [el('strong', { textContent: id }), ' · ' + p.author] : [p.author]);
  }
  function pageLink(p) { return p.url ? el('a', { textContent: 'Page du CV', href: '/cv.html?id=' + p.id.slice(3) }) : ''; }
  function open(p) {
    const d = $('#cv-dialog'), box = $('#cv-body'); box.replaceChildren();
    const art = poster(p);
    if (art) {
      const full = el('details', {}, [el('summary', { textContent: 'Lire le texte en entier' })]);
      p.paras.forEach((t) => full.append(el('p', { textContent: t })));
      box.append(badges(p), art, who(p), full);
    } else {
      box.append(badges(p), el('h2', { textContent: title(p) }), who(p));
      p.paras.forEach((t) => box.append(el('p', { textContent: t })));
    }
    box.append(pieces(p));
    box.append(el('div', { className: 'card-actions' }, [chatLink(p), favButton(p), pageLink(p), Object.assign(el('button', { type: 'button', textContent: 'Fermer' }), { onclick: () => d.close() })]));
    d.showModal();
  }
  function gridCard(p) {
    const more = el('button', { type: 'button', textContent: 'Lire le CV' }); more.addEventListener('click', () => open(p));
    const art = poster(p);
    if (art) {
      art.addEventListener('click', () => open(p));
      return el('article', { className: 'grid-card poster-card' }, [art, el('div', { className: 'card-main' }, [badges(p), who(p), el('div', { className: 'card-actions' }, [more, favButton(p), chatLink(p)])])]);
    }
    const kids = [badges(p), el('h3', { textContent: title(p) }), who(p)];
    if (p.defaut) kids.push(el('p', { className: 'chipline', textContent: 'Son petit défaut : ' + p.defaut }));
    kids.push(el('div', { className: 'card-actions' }, [more, favButton(p), chatLink(p)]));
    const card = el('article', { className: 'grid-card' }, [spine(p), el('div', { className: 'card-main' }, kids)]);
    card.querySelector('h3').addEventListener('click', () => open(p));
    return card;
  }
  function emptyBox(text, withCta) {
    const kids = [el('p', { textContent: text })];
    if (withCta) kids.push(el('a', { className: 'cta', href: '/creer/', textContent: 'Créer un CV' }));
    return el('div', { className: 'empty' }, kids);
  }

  /* ---- Carrousel : les portraits défilent de droite à gauche, un à la fois ---- */
  const posEl = $('#pos'), prevBtn = $('#b-prev'), nextBtn = $('#b-next');
  function slide(p) {
    const art = poster(p);
    if (art) {
      art.addEventListener('click', () => open(p));
      const extra = el('div', { className: 'body' }); (p.extra || []).forEach((t) => extra.append(el('p', { textContent: t }))); extra.append(pieces(p));
      return el('article', { className: 'swipe-card poster-card' }, [art, el('div', { className: 'card-main' }, [badges(p), who(p), extra, el('div', { className: 'card-actions' }, [favButton(p), chatLink(p)])])]);
    }
    const body = el('div', { className: 'body' }); p.paras.forEach((t) => body.append(el('p', { textContent: t }))); body.append(pieces(p));
    const h = el('h3', { textContent: title(p) });
    const card = el('article', { className: 'swipe-card' }, [spine(p), el('div', { className: 'card-main' }, [badges(p), h, who(p), body, el('div', { className: 'card-actions' }, [favButton(p), chatLink(p)])])]);
    h.addEventListener('click', () => open(p));
    return card;
  }
  function current() {
    const kids = [...deck.querySelectorAll('.swipe-card')]; if (!kids.length) return -1;
    const mid = deck.scrollLeft + deck.clientWidth / 2; let best = 0, dist = Infinity;
    kids.forEach((k, i) => { const d = Math.abs(k.offsetLeft + k.offsetWidth / 2 - mid); if (d < dist) { dist = d; best = i; } });
    return best;
  }
  function updatePos() {
    const n = deck.querySelectorAll('.swipe-card').length, i = current();
    posEl.textContent = n ? (i + 1) + ' / ' + n : '';
    prevBtn.disabled = i <= 0; nextBtn.disabled = i < 0 || i >= n - 1;
  }
  function go(d) {
    const kids = [...deck.querySelectorAll('.swipe-card')], i = Math.max(0, Math.min(kids.length - 1, current() + d));
    if (kids[i]) deck.scrollTo({ left: kids[i].offsetLeft + kids[i].offsetWidth / 2 - deck.clientWidth / 2, behavior: 'smooth' });
  }
  function renderDeck() {
    deck.replaceChildren(); const f = filtered();
    if (!f.length) deck.append(emptyBox(all.length ? 'Aucun portrait ne correspond à votre recherche.' : (KIND === 'amitie' ? 'Les premiers CV de l’amitié arrivent. Et si vous publiiez le premier ? C’est offert avec le code KINDAYZ27 jusqu’au 31 décembre.' : 'Les premiers CV de l’amour arrivent. Et si vous publiiez le premier ? C’est offert avec le code KINDAYZ27 jusqu’au 31 décembre.'), true));
    else f.forEach((p) => deck.append(slide(p)));
    deck.scrollLeft = 0; updatePos();
  }
  let ticking = false;
  deck.addEventListener('scroll', () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; updatePos(); }); }, { passive: true });
  prevBtn.addEventListener('click', () => go(-1));
  nextBtn.addEventListener('click', () => go(1));
  document.addEventListener('keydown', (e) => {
    if (view !== 'swipe' || $('#cv-dialog').open || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1);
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
  [search, gender, city].forEach((i) => i && i.addEventListener('input', render));
  $('#cv-dialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

  (async function start() {
    let real = [];
    try { const r = await fetch(API + '?intention=' + KIND + (TEST ? '&test=1' : '')); if (r.ok) real = (await r.json()).cvs.map(fromServer); } catch (e) {}
    const demos = (KIND === 'amour' && typeof DEMO_PROFILES !== 'undefined') ? DEMO_PROFILES.map(fromDemo) : [];
    all = real.concat(demos);
    // Le filtre « Ville » ne propose que les villes des CV publiés.
    if (city) { const towns = [...new Set(real.map((p) => p.city).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')); towns.forEach((t) => city.append(el('option', { value: t, textContent: t }))); city.closest('label').hidden = !towns.length; }
    render();
  })();
})();
