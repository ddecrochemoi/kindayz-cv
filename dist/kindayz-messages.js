/* Kindayz — messagerie dans « Mon espace » : liste des échanges, fil de discussion, premier message. */
(function () {
  const ERR = {
    auth_required: 'Connectez-vous pour écrire.', own_cv: 'Ce portrait est le vôtre : vous ne pouvez pas vous écrire.',
    no_recipient: 'Ce portrait ne peut pas encore recevoir de message.', cv_not_found: 'Ce portrait n’est plus disponible.',
    closed: 'Cet échange est clos.', too_many_messages: 'Vous envoyez beaucoup de messages. Réessayez dans quelques minutes.',
    too_many_conversations: 'Vous avez commencé beaucoup d’échanges aujourd’hui. Réessayez demain.',
    invalid_message: 'Votre message est vide ou trop long (1000 caractères au maximum).', invalid_name: 'Indiquez un prénom ou un pseudo (40 caractères au maximum).',
    invalid_phone: 'Ce numéro ne semble pas valide.', confirm_share_required: 'Confirmez le partage de votre numéro.',
  };
  const el = (tag, props, kids) => { const e = Object.assign(document.createElement(tag), props || {}); (kids || []).forEach((k) => e.append(k)); return e; };
  const when = (iso) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  let root, timer = null, openId = null;

  async function api(method, query, body) {
    const t = await KindayzAuth.token(); if (!t) throw new Error(ERR.auth_required);
    const r = await fetch(KindayzAuth.FUNCTIONS + '/kindayz-messages' + (query || ''), { method, headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(ERR[j.error] || 'Une erreur est survenue. Réessayez.');
    return j;
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function cvLabel(c) { if (!c.cv) return 'Portrait Kindayz'; return (c.cv.intention === 'Rencontre amicale' ? 'CV de l’amitié' : 'CV de l’amour') + ' · présenté par ' + c.cv.relation.toLowerCase(); }

  function compose(cvId) {
    const name = el('input', { type: 'text', maxLength: 40, placeholder: 'Votre prénom ou un pseudo', required: true });
    try { name.value = localStorage.getItem('kindayz_pseudo') || ''; } catch (e) {}
    const text = el('textarea', { maxLength: 1000, required: true, placeholder: 'Présentez-vous en quelques mots et dites ce qui vous a touché dans ce portrait.' });
    const msg = el('p', { className: 'muted' }), send = el('button', { className: 'btn', type: 'submit', textContent: 'Envoyer le message' });
    const cancel = el('button', { className: 'btn ghost', type: 'button', textContent: 'Annuler' });
    const form = el('form', { className: 'msg-compose' }, [el('h3', { textContent: 'Écrire au proche qui présente ce portrait' }),
      el('p', { className: 'muted', textContent: 'Votre adresse e-mail n’est jamais communiquée. Vous échangez sous le prénom ou le pseudo de votre choix.' }),
      el('label', {}, ['Votre prénom ou pseudo', name]), el('label', {}, ['Votre message', text]), msg, el('div', { className: 'actions' }, [send, cancel])]);
    const done = () => { const u = new URL(location.href); u.searchParams.delete('ecrire'); history.replaceState(null, '', u.pathname + u.search + '#messages'); };
    cancel.addEventListener('click', () => { done(); list(); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); send.disabled = true; msg.textContent = 'Envoi…';
      try { const j = await api('POST', '', { action: 'start', cv_id: cvId, name: name.value, body: text.value }); try { localStorage.setItem('kindayz_pseudo', name.value.trim()); } catch (x) {} done(); thread(j.conversation_id); }
      catch (err) { msg.textContent = err.message; send.disabled = false; }
    });
    stop(); root.replaceChildren(form);
  }

  async function list() {
    stop(); openId = null;
    root.replaceChildren(el('p', { className: 'muted', textContent: 'Chargement de vos échanges…' }));
    try {
      const j = await api('GET');
      root.replaceChildren();
      if (!j.conversations.length) { root.append(el('p', { className: 'muted', textContent: 'Aucun échange pour le moment. Les messages des personnes intéressées par vos CV, et ceux que vous envoyez, apparaîtront ici.' })); return; }
      j.conversations.forEach((c) => {
        const row = el('button', { type: 'button', className: 'msg-row' + (c.unread ? ' unread' : '') }, [
          el('strong', { textContent: c.with + (c.unread ? ' · nouveau message' : '') }),
          el('span', { textContent: (c.role === 'owner' ? 'Vous a écrit à propos de : ' : 'Vous avez écrit à propos de : ') + cvLabel(c) }),
          el('span', { className: 'muted', textContent: when(c.last_message_at) + (c.closed ? ' · échange clos' : '') })]);
        row.addEventListener('click', () => thread(c.id)); root.append(row);
      });
      timer = setInterval(() => { if (!openId && !document.hidden) list(); }, 30000);
    } catch (e) { root.replaceChildren(el('p', { className: 'notice', textContent: e.message })); }
  }

  async function thread(id) {
    stop(); openId = id;
    const box = el('div', { className: 'msg-thread' }), head = el('div', { className: 'msg-head' }), feed = el('div', { className: 'msg-feed' }), foot = el('div');
    box.append(head, feed, foot); root.replaceChildren(box);
    let count = -1, conv = null;
    function bubble(m) {
      const b = el('div', { className: 'bubble ' + (m.mine ? 'me' : 'them') });
      if (m.kind === 'contact') b.append(el('strong', { textContent: m.mine ? 'Vous avez partagé votre numéro : ' : 'Numéro partagé : ' }), m.body);
      else b.append(m.body);
      b.append(el('small', { textContent: when(m.at) })); return b;
    }
    async function refresh(first) {
      try {
        const j = await api('GET', '?conversation=' + id); conv = j.conversation;
        if (j.messages.length !== count) { count = j.messages.length; feed.replaceChildren(...j.messages.map(bubble)); feed.scrollTop = feed.scrollHeight; }
        if (first) controls();
        if (conv.closed && !first) controls();
      } catch (e) { if (first) feed.replaceChildren(el('p', { className: 'notice', textContent: e.message })); }
    }
    function controls() {
      const back = el('button', { className: 'btn ghost', type: 'button', textContent: '← Tous les échanges' }); back.addEventListener('click', list);
      head.replaceChildren(back, el('div', {}, [el('strong', { textContent: conv.with }), el('span', { className: 'muted', textContent: ' · ' + cvLabel(conv) })]));
      foot.replaceChildren();
      if (conv.closed) { foot.append(el('p', { className: 'muted', textContent: 'Cet échange est clos : plus aucun message ne peut y être envoyé.' })); stop(); return; }
      const text = el('textarea', { maxLength: 1000, required: true, placeholder: 'Votre message' }), msg = el('p', { className: 'muted' });
      const name = el('input', { type: 'text', maxLength: 40, placeholder: 'Votre prénom ou pseudo (visible par l’autre personne)' });
      const send = el('button', { className: 'btn', type: 'submit', textContent: 'Envoyer' });
      const share = el('button', { className: 'btn ghost', type: 'button', textContent: 'Partager mon numéro' });
      const close = el('button', { className: 'btn ghost', type: 'button', textContent: 'Clore l’échange' });
      const form = el('form', {}, [...(conv.role === 'owner' && !conv.my_name ? [el('label', {}, ['Avant de répondre, choisissez un prénom ou un pseudo', name])] : []), text, msg, el('div', { className: 'actions' }, [send, share, close])]);
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); send.disabled = true; msg.textContent = '';
        try { await api('POST', '', { action: 'send', conversation_id: id, body: text.value, name: name.value }); text.value = ''; if (name.value.trim()) { conv.my_name = name.value.trim(); name.closest('label').remove(); } await refresh(false); }
        catch (err) { msg.textContent = err.message; }
        send.disabled = false;
      });
      share.addEventListener('click', async () => {
        const n = prompt('Votre numéro de téléphone. Il sera visible par l’autre personne dans cet échange, et le partage ne vous révèle pas le sien.');
        if (!n) return;
        if (!confirm('Partager le ' + n + ' dans cet échange ?')) return;
        try { await api('POST', '', { action: 'send', conversation_id: id, kind: 'contact', body: n, confirm_share: true }); await refresh(false); } catch (err) { msg.textContent = err.message; }
      });
      close.addEventListener('click', async () => {
        if (!confirm('Clore cet échange ? Plus aucun message ne pourra y être envoyé, par vous comme par l’autre personne.')) return;
        try { await api('POST', '', { action: 'close', conversation_id: id }); conv.closed = true; controls(); } catch (err) { msg.textContent = err.message; }
      });
      foot.append(form);
    }
    await refresh(true);
    timer = setInterval(() => { if (!document.hidden) refresh(false); }, 5000);
  }

  window.KindayzMessages = {
    mount(node) {
      root = node;
      const cv = new URLSearchParams(location.search).get('ecrire');
      if (cv && /^[0-9a-f-]{36}$/.test(cv)) { compose(cv); node.closest('.card').scrollIntoView({ behavior: 'smooth' }); }
      else { list(); if (location.hash === '#messages') node.closest('.card').scrollIntoView({ behavior: 'smooth' }); }
    },
    unmount() { stop(); openId = null; if (root) root.replaceChildren(); },
  };
})();
