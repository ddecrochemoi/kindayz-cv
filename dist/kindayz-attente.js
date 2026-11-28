/* Kindayz — photos et documents choisis pendant la création d'un CV.
   Le CV n'existe pas encore : les fichiers attendent dans le navigateur (IndexedDB), puis partent
   tout seuls vers le CV dès qu'il est publié (voir « Mon espace »). Rien n'est envoyé avant. */
(function () {
  const MAX = 6, MAX_DOC = 10 * 1024 * 1024, MAX_IMG = 4 * 1024 * 1024, KEEP_MS = 24 * 3600 * 1000;
  const el = (tag, props, kids) => { const e = Object.assign(document.createElement(tag), props || {}); (kids || []).forEach((k) => e.append(k)); return e; };
  function open() {
    return new Promise((ok, ko) => { const r = indexedDB.open('kindayz', 1); r.onupgradeneeded = () => r.result.createObjectStore('pieces', { keyPath: 'id', autoIncrement: true }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  }
  async function tx(mode, work) {
    const db = await open();
    return new Promise((ok, ko) => { const t = db.transaction('pieces', mode), s = t.objectStore('pieces'); const q = work(s); t.oncomplete = () => ok(q && q.result); t.onerror = () => ko(t.error); });
  }
  // Les fichiers oubliés depuis plus d'un jour sont effacés : ils appartenaient à un CV jamais publié.
  async function list() {
    try { const all = (await tx('readonly', (s) => s.getAll())) || []; const old = all.filter((p) => Date.now() - p.at > KEEP_MS); if (old.length) { await clear(); return []; } return all; } catch (e) { return []; }
  }
  async function clear() { try { await tx('readwrite', (s) => s.clear()); } catch (e) {} }
  async function shrink(file) {
    if (!/^image\//.test(file.type)) return file;
    try {
      const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88));
      return blob ? new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
    } catch (e) { return file; }
  }
  // Le bloc de la page de création : ajouter, voir, retirer.
  async function mount(node, onChange) {
    const agree = el('input', { type: 'checkbox' }), input = el('input', { type: 'file', hidden: true, multiple: true, accept: 'image/jpeg,image/png,image/webp,image/heic,application/pdf,.pdf,.ppt,.pptx' });
    const add = el('button', { type: 'button', className: 'ghost', textContent: 'Ajouter une photo ou un document' }), msg = el('p', { className: 'sub small' }), rows = el('div', { className: 'attente-list' });
    async function paint() {
      const files = await list(); rows.replaceChildren();
      files.forEach((p) => { const del = el('button', { type: 'button', className: 'auth-link', textContent: 'Retirer' });
        del.addEventListener('click', async () => { await tx('readwrite', (s) => s.delete(p.id)); paint(); });
        rows.append(el('div', { className: 'attente-row' }, [el('span', { textContent: (/^image\//.test(p.type) ? 'Photo' : /pdf/.test(p.type) ? 'PDF' : 'Présentation') + ' · ' + p.name }), del])); });
      add.hidden = files.length >= MAX; if (files.length) agree.checked = true;
      if (onChange) onChange(files.length);
    }
    add.addEventListener('click', () => { if (!agree.checked) { msg.textContent = 'Cochez la case ci-dessus avant d’ajouter un fichier.'; return; } msg.textContent = ''; input.click(); });
    input.addEventListener('change', async () => {
      const have = (await list()).length; let n = 0; msg.textContent = 'Préparation…';
      for (const raw of [...input.files]) {
        if (have + n >= MAX) { msg.textContent = 'Six fichiers au plus.'; break; }
        const f = await shrink(raw), ok = /^image\/(jpeg|png)$/.test(f.type) || f.type === 'application/pdf' || /\.(pdf|pptx?|PDF|PPTX?)$/.test(f.name);
        if (!ok) { msg.textContent = 'Fichier non accepté : photo (JPEG, PNG), PDF ou PowerPoint.'; continue; }
        if (f.size > (/^image\//.test(f.type) ? MAX_IMG : MAX_DOC)) { msg.textContent = 'Fichier trop lourd (10 Mo au plus, 4 Mo pour une photo).'; continue; }
        await tx('readwrite', (s) => s.add({ name: f.name, type: f.type, blob: f, at: Date.now() })); n++;
      }
      if (msg.textContent === 'Préparation…') msg.textContent = '';
      input.value = ''; paint();
    });
    node.replaceChildren(el('h2', { textContent: 'Photos et documents (facultatif)' }),
      el('p', { className: 'sub small', textContent: 'Jusqu’à six photos, PDF ou présentations. Ils seront joints au CV dès sa publication. Tant que la personne n’a pas validé son portrait, les visiteurs voient les photos floutées et les documents restent verrouillés.' }),
      el('label', { className: 'check' }, [agree, el('span', { textContent: 'J’ai le droit de partager ces fichiers, et ils ne montrent personne d’autre sans son accord.' })]), rows, add, input, msg);
    paint();
  }
  // Après la publication : envoie chaque fichier en attente vers le CV, puis vide la file.
  async function send(cvId, token, functions, progress) {
    const files = await list(); let done = 0, failed = 0;
    for (const p of files) {
      if (progress) progress(done + failed + 1, files.length);
      const fd = new FormData(); fd.append('cv_id', cvId); fd.append('accord', '1'); fd.append('file', p.blob, p.name);
      try { const r = await fetch(functions + '/kindayz-files', { method: 'POST', headers: { authorization: 'Bearer ' + token }, body: fd }); if (r.ok) done++; else failed++; } catch (e) { failed++; }
    }
    await clear();
    return { done: done, failed: failed };
  }
  window.KindayzAttente = { mount: mount, list: list, clear: clear, send: send };
})();
