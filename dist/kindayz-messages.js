/* Kindayz — messagerie de « Mon espace » : boîte de réception à deux volets.
   À gauche la liste de tous les échanges (filtres, aperçu, non-lus), à droite l'échange ouvert. */
(function () {
  const ERR = {
    auth_required: 'Connectez-vous pour écrire.', own_cv: 'Ce portrait est le vôtre : vous ne pouvez pas vous écrire.',
    no_recipient: 'Ce portrait ne peut pas encore recevoir de message.', cv_not_found: 'Ce portrait n’est plus disponible.',
    closed: 'Cet échange est clos.', too_many_messages: 'Vous envoyez beaucoup de messages. Réessayez dans quelques minutes.',
    too_many_conversations: 'Vous avez commencé beaucoup d’échanges aujourd’hui. Réessayez demain.',
    invalid_message: 'Votre message est vide ou trop long (1000 caractères au maximum).', invalid_name: 'Indiquez un prénom ou un pseudo (40 caractères au maximum).',
    direct_unavailable: 'Cette personne n’a pas encore accepté d’être contactée directement : écrivez d’abord à son proche.', invalid_city: 'Cette ville semble trop longue.',
    invalid_phone: 'Ce numéro ne semble pas valide.', confirm_share_required: 'Confirmez le partage de votre numéro.',
  };
  // Idée de sortie, tirée des goûts racontés dans le portrait (jamais du contenu des messages).
  const IDEAS = [[/rando|marche|montagne|balade|nature|v[ée]lo|course|sport|foot|yoga|natation|surf|voile/i, 'une balade ou une sortie au grand air'], [/cuisin|restau|gastro|p[âa]tiss|vin|manger|food/i, 'un bon restaurant, ou un marché à parcourir ensemble'],
    [/cin[ée]|film|s[ée]rie/i, 'une séance de cinéma, puis un verre pour en parler'], [/musi|concert|chant|danse|guitare|piano|jazz/i, 'un concert ou une soirée musicale'], [/livre|lectur|polar|roman|manga/i, 'une librairie-café'],
    [/expo|mus[ée]e|photo|peint|dessin/i, 'une exposition'], [/voyage|train|route/i, 'une escapade d’une journée'], [/jeu|pmu|quiz|cartes|[ée]checs/i, 'un bar à jeux']];
  const OUTCOMES = { elsewhere: 'On continue ailleurs', met: 'On s’est rencontrés', no_match: 'Ça n’a pas pris' };
  const idea = (text) => (IDEAS.find((i) => i[0].test(text || '')) || [0, 'un café en terrasse'])[1];
  const sameTown = (a, b) => a && b && a.trim().toLocaleLowerCase('fr') === b.trim().toLocaleLowerCase('fr');
  const FILTERS = [['all', 'Tous'], ['received', 'Reçus'], ['sent', 'Envoyés'], ['closed', 'Clos']];
  const el = (tag, props, kids) => { const e = Object.assign(document.createElement(tag), props || {}); (kids || []).forEach((k) => e.append(k)); return e; };
  const when = (iso) => { const d = new Date(iso), t = new Date(); return d.toDateString() === t.toDateString() ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); };
  const full = (iso) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  let root, box, listEl, pane, chips, convs = [], filter = 'all', openId = null, listTimer = null, threadTimer = null;
  const api_ = { onCount: null };

  async function api(method, query, body) {
    const t = await KindayzAuth.token(); if (!t) throw new Error(ERR.auth_required);
    const r = await fetch(KindayzAuth.FUNCTIONS + '/kindayz-messages' + (query || ''), { method, headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(ERR[j.error] || 'Une erreur est survenue. Réessayez.');
    return j;
  }
  function cvLabel(c) { if (!c.cv) return 'Portrait Kindayz'; return (c.cv.intention === 'Rencontre amicale' ? 'CV de l’amitié' : 'CV de l’amour') + ' · présenté par ' + c.cv.relation.toLowerCase(); }
  function match(c) { return filter === 'all' ? !c.closed : filter === 'closed' ? c.closed : !c.closed && (filter === 'received' ? c.role === 'owner' : c.role === 'visitor'); }
  function unreadTotal() { return convs.reduce((n, c) => n + (c.id === openId ? 0 : c.unread_count), 0); }

  function renderList() {
    chips.replaceChildren(...FILTERS.map(([k, label]) => {
      const n = convs.filter((c) => (k === 'all' ? !c.closed : k === 'closed' ? c.closed : !c.closed && (k === 'received' ? c.role === 'owner' : c.role === 'visitor'))).length;
      const b = el('button', { type: 'button', className: 'chip', textContent: label + ' (' + n + ')' }); b.setAttribute('aria-pressed', k === filter);
      b.addEventListener('click', () => { filter = k; renderList(); }); return b;
    }));
    const rows = convs.filter(match);
    listEl.replaceChildren();
    if (!convs.length) listEl.append(el('p', { className: 'muted', textContent: 'Aucun échange pour le moment. Les messages reçus pour vos CV et ceux que vous envoyez apparaîtront ici.' }));
    else if (!rows.length) listEl.append(el('p', { className: 'muted', textContent: 'Aucun échange dans cette catégorie.' }));
    rows.forEach((c) => {
      const unread = c.id !== openId && c.unread_count > 0;
      const top = el('div', { className: 'row-top' }, [el('strong', { textContent: c.with }), el('span', { className: 'muted', textContent: when(c.last_message_at) })]);
      const bottom = el('div', { className: 'row-top' }, [el('span', { className: 'preview', textContent: c.preview || '…' })]);
      if (unread) bottom.append(el('span', { className: 'badge', textContent: String(c.unread_count) }));
      const row = el('button', { type: 'button', className: 'msg-row' + (unread ? ' unread' : '') + (c.id === openId ? ' active' : '') }, [top,
        el('span', { className: 'muted small', textContent: (c.role === 'owner' ? 'Reçu · ' : 'Envoyé · ') + cvLabel(c) + (c.closed ? ' · clos' : '') }), bottom]);
      row.addEventListener('click', () => thread(c.id)); listEl.append(row);
    });
    const total = unreadTotal();
    try { localStorage.setItem('kindayz_non_lus', String(total)); } catch (e) {}
    window.dispatchEvent(new Event('kindayz:non-lus'));
    if (api_.onCount) api_.onCount(total);
  }
  async function loadList() {
    try { convs = (await api('GET')).conversations; renderList(); }
    catch (e) { if (!convs.length) listEl.replaceChildren(el('p', { className: 'notice', textContent: e.message })); }
  }
  function placeholder() { pane.replaceChildren(el('p', { className: 'muted pane-empty', textContent: convs.length ? 'Choisissez un échange dans la liste pour le lire et y répondre.' : '' })); }
  function back() { if (threadTimer) { clearInterval(threadTimer); threadTimer = null; } openId = null; box.classList.remove('show-thread'); placeholder(); renderList(); }

  async function compose(cvId) {
    // Le portrait dit si la personne a accepté d'être contactée directement : le visiteur choisit alors à qui écrire.
    let cv = null; try { const r = await fetch(KindayzAuth.FUNCTIONS + '/kindayz-public?cv=' + cvId); if (r.ok) cv = (await r.json()).cvs[0]; } catch (e) {}
    const direct = !!(cv && cv.direct), want = new URLSearchParams(location.search).get('a');
    const who = cv && cv.name ? cv.name : 'la personne présentée';
    const pick = (value, title, sub, on) => { const i = el('input', { type: 'radio', name: 'to', value: value, checked: on }); return el('label', { className: 'to-opt' }, [i, el('span', {}, [el('strong', { textContent: title }), el('small', { textContent: sub })])]); };
    const choice = el('div', { className: 'to-choice' }, direct
      ? [pick('author', 'À son proche', 'Pour poser vos questions avant de lui parler.', want !== 'personne'), pick('subject', 'À ' + who + ', directement', 'Elle ou il a accepté de recevoir vos messages.', want === 'personne')]
      : [el('p', { className: 'muted', textContent: 'Votre message arrive au proche qui a écrit ce portrait : il ou elle fait le lien. Vous pourrez écrire directement à ' + who + ' quand elle ou il l’aura accepté.' })]);
    const city = el('input', { type: 'text', maxLength: 60, placeholder: 'Votre ville (facultatif)' });
    try { city.value = localStorage.getItem('kindayz_ville') || ''; } catch (e) {}
    const name = el('input', { type: 'text', maxLength: 40, placeholder: 'Votre prénom ou un pseudo', required: true });
    try { name.value = localStorage.getItem('kindayz_pseudo') || ''; } catch (e) {}
    const text = el('textarea', { maxLength: 1000, required: true, placeholder: 'Présentez-vous en quelques mots et dites ce qui vous a touché dans ce portrait.' });
    const msg = el('p', { className: 'muted' }), send = el('button', { className: 'btn', type: 'submit', textContent: 'Envoyer le message' });
    const cancel = el('button', { className: 'btn ghost', type: 'button', textContent: 'Annuler' });
    const form = el('form', { className: 'msg-compose' }, [el('h3', { textContent: 'Écrire à propos de ce portrait' }),
      choice, el('p', { className: 'muted', textContent: 'La messagerie Kindayz est privée et anonyme : votre adresse e-mail n’est jamais communiquée.' }),
      el('label', {}, ['Votre prénom ou pseudo', name]), el('label', {}, ['Votre ville, pour vous suggérer une sortie plus tard', city]), el('label', {}, ['Votre message', text]), msg, el('div', { className: 'actions' }, [send, cancel])]);
    const done = () => { const u = new URL(location.href); u.searchParams.delete('ecrire'); u.searchParams.delete('a'); history.replaceState(null, '', u.pathname + u.search + '#messages'); };
    cancel.addEventListener('click', () => { done(); back(); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); send.disabled = true; msg.textContent = 'Envoi…';
      try { const to = direct ? (form.querySelector('input[name=to]:checked') || {}).value || 'author' : 'author'; const j = await api('POST', '', { action: 'start', cv_id: cvId, name: name.value, body: text.value, to: to, city: city.value }); try { localStorage.setItem('kindayz_pseudo', name.value.trim()); localStorage.setItem('kindayz_ville', city.value.trim()); } catch (x) {} done(); await loadList(); thread(j.conversation_id); }
      catch (err) { msg.textContent = err.message; send.disabled = false; }
    });
    box.classList.add('show-thread'); pane.replaceChildren(form);
  }

  async function thread(id) {
    if (threadTimer) { clearInterval(threadTimer); threadTimer = null; }
    openId = id; box.classList.add('show-thread'); renderList();
    const head = el('div', { className: 'msg-head' }), feed = el('div', { className: 'msg-feed' }), foot = el('div');
    pane.replaceChildren(head, feed, foot);
    let count = -1, conv = null, sig = '';
    // Cartes Kindayz dans le fil : rappel de l'espace protégé, idée de sortie, et « où en êtes-vous ? ».
    function sys(kids) { return el('div', { className: 'sys' }, [el('strong', { textContent: 'Kindayz · ' })].concat(kids)); }
    function cards(messages) {
      const both = messages.some((m) => m.mine) && messages.some((m) => !m.mine), out = [];
      if (!both || conv.closed) return out;
      if (!conv.outcome) {
        const a = conv.cv && conv.cv.city, b = conv.visitor_city, kids = ['Envie de vous voir ? D’après ce portrait, une idée : ' + idea(conv.cv && conv.cv.passions) + '. '];
        if (sameTown(a, b)) kids.push('Vous êtes tous les deux à ' + a + '. ');
        else if (a && b) kids.push('Vous êtes à ' + b + ' et ' + a + ' : choisissez un endroit à mi-chemin. ');
        kids.push('Pour une première rencontre, préférez un lieu public.');
        const card = sys(kids);
        if (!b && conv.role === 'visitor') {
          const town = el('input', { type: 'text', maxLength: 60, placeholder: 'Votre ville' }), ok = el('button', { className: 'btn ghost', type: 'button', textContent: 'Ajouter ma ville' });
          ok.addEventListener('click', async () => { if (!town.value.trim()) return; try { await api('POST', '', { action: 'city', conversation_id: id, city: town.value }); try { localStorage.setItem('kindayz_ville', town.value.trim()); } catch (x) {} await refresh(false); } catch (e) {} });
          card.append(el('div', { className: 'actions' }, [town, ok]));
        }
        out.push(card);
      }
      const ask = sys([conv.outcome ? 'Vous avez indiqué : « ' + OUTCOMES[conv.outcome] + ' ». Merci, cela nous aide à améliorer Kindayz. ' : 'Où en êtes-vous ? Votre réponse reste anonyme et nous aide à améliorer Kindayz.']);
      const row = el('div', { className: 'actions' });
      Object.keys(OUTCOMES).forEach((k) => { if (k === conv.outcome) return; const btn = el('button', { className: 'btn ghost', type: 'button', textContent: OUTCOMES[k] });
        btn.addEventListener('click', async () => { btn.disabled = true; try { await api('POST', '', { action: 'outcome', conversation_id: id, outcome: k }); await refresh(false); } catch (e) { btn.disabled = false; } }); row.append(btn); });
      ask.append(row); out.push(ask);
      return out;
    }
    function bubble(m) {
      const b = el('div', { className: 'bubble ' + (m.mine ? 'me' : 'them') });
      if (m.kind === 'contact') b.append(el('strong', { textContent: m.mine ? 'Vous avez partagé votre numéro : ' : 'Numéro partagé : ' }), m.body); else b.append(m.body);
      b.append(el('small', { textContent: full(m.at) })); return b;
    }
    async function refresh(first) {
      if (openId !== id) return;
      try {
        const j = await api('GET', '?conversation=' + id); if (openId !== id) return; conv = j.conversation;
        const now = [conv.outcome, conv.visitor_city, conv.closed].join('|');
        if (j.messages.length !== count || now !== sig) {
          const grew = j.messages.length !== count; count = j.messages.length; sig = now;
          feed.replaceChildren(sys(['Ici, vous échangez dans un espace protégé et anonyme. Prenez le temps de faire connaissance avant de donner votre numéro ou vos réseaux.']), ...j.messages.map(bubble), ...cards(j.messages));
          if (grew) feed.scrollTop = feed.scrollHeight;
        }
        const local = convs.find((c) => c.id === id); if (local && local.unread_count) { local.unread_count = 0; local.unread = false; renderList(); }
        if (first || conv.closed) controls();
      } catch (e) { if (first) feed.replaceChildren(el('p', { className: 'notice', textContent: e.message })); }
    }
    function controls() {
      const b = el('button', { className: 'btn ghost back', type: 'button', textContent: '← Échanges' }); b.addEventListener('click', back);
      head.replaceChildren(b, el('div', {}, [el('strong', { textContent: conv.with }), el('div', { className: 'muted small', textContent: cvLabel(conv) })]));
      foot.replaceChildren();
      if (conv.closed) { foot.append(el('p', { className: 'muted', textContent: 'Cet échange est clos : plus aucun message ne peut y être envoyé.' })); if (threadTimer) { clearInterval(threadTimer); threadTimer = null; } return; }
      const text = el('textarea', { maxLength: 1000, required: true, placeholder: 'Votre message' }), msg = el('p', { className: 'muted' });
      const name = el('input', { type: 'text', maxLength: 40, placeholder: 'Votre prénom ou pseudo (visible par l’autre personne)' });
      const send = el('button', { className: 'btn', type: 'submit', textContent: 'Envoyer' });
      const share = el('button', { className: 'btn ghost', type: 'button', textContent: 'Partager mon numéro' });
      const close = el('button', { className: 'btn ghost', type: 'button', textContent: 'Clore l’échange' });
      const form = el('form', {}, [...(conv.role === 'owner' && !conv.my_name ? [el('label', {}, ['Avant de répondre, choisissez un prénom ou un pseudo', name])] : []), text, msg, el('div', { className: 'actions' }, [send, share, close])]);
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); send.disabled = true; msg.textContent = '';
        try { await api('POST', '', { action: 'send', conversation_id: id, body: text.value, name: name.value }); text.value = ''; if (name.value.trim() && name.closest('label')) { conv.my_name = name.value.trim(); name.closest('label').remove(); } await refresh(false); loadList(); }
        catch (err) { msg.textContent = err.message; }
        send.disabled = false;
      });
      text.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) form.requestSubmit(); });
      share.addEventListener('click', async () => {
        const n = prompt('Votre numéro de téléphone. Il sera visible par l’autre personne dans cet échange, et le partage ne vous révèle pas le sien.');
        if (!n || !confirm('Partager le ' + n + ' dans cet échange ?')) return;
        try { await api('POST', '', { action: 'send', conversation_id: id, kind: 'contact', body: n, confirm_share: true }); await refresh(false); loadList(); } catch (err) { msg.textContent = err.message; }
      });
      close.addEventListener('click', async () => {
        if (!confirm('Clore cet échange ? Plus aucun message ne pourra y être envoyé, par vous comme par l’autre personne.')) return;
        try { await api('POST', '', { action: 'close', conversation_id: id }); conv.closed = true; controls(); loadList(); } catch (err) { msg.textContent = err.message; }
      });
      foot.append(form);
    }
    await refresh(true);
    threadTimer = setInterval(() => { if (!document.hidden) refresh(false); }, 5000);
  }

  api_.mount = async function (node) {
    root = node; chips = el('div', { className: 'chips' }); listEl = el('div', { className: 'rows' }); pane = el('section', { className: 'inbox-pane' });
    box = el('div', { className: 'inbox' }, [el('aside', { className: 'inbox-list' }, [chips, listEl]), pane]);
    root.replaceChildren(box); listEl.append(el('p', { className: 'muted', textContent: 'Chargement de vos échanges…' }));
    await loadList(); placeholder();
    const cv = new URLSearchParams(location.search).get('ecrire');
    if (cv && /^[0-9a-f-]{36}$/.test(cv)) compose(cv);
    if (listTimer) clearInterval(listTimer);
    listTimer = setInterval(() => { if (!document.hidden) loadList(); }, 15000);
  };
  api_.unmount = function () { try { localStorage.removeItem('kindayz_non_lus'); } catch (e) {} window.dispatchEvent(new Event('kindayz:non-lus')); if (listTimer) clearInterval(listTimer); if (threadTimer) clearInterval(threadTimer); listTimer = threadTimer = null; openId = null; convs = []; if (root) root.replaceChildren(); };
  window.KindayzMessages = api_;
})();
