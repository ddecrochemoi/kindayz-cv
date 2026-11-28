/* Kindayz — le texte du CV écrit dans l'affiche du gabarit choisi.
   Chaque gabarit a quatre emplacements (caractère, passions, petit défaut, anecdote), en pourcentage de l'affiche. */
(function () {
  const Z = {"hongkong": {"z": [[22.0, 32.1, 72.0, 8.0], [22.0, 45.5, 72.0, 8.3], [22.0, 59.2, 72.0, 8.0], [22.0, 72.6, 72.0, 9.4]]}, "italien": {"z": [[29.3, 33.3, 64.7, 8.3], [29.3, 46.9, 64.7, 9.7], [29.3, 62.0, 64.7, 8.3], [29.3, 75.7, 64.7, 10.4]], "c": 1}, "jazz": {"z": [[24.0, 25.0, 52.0, 10.4], [24.0, 41.0, 52.0, 9.7], [24.0, 56.4, 52.0, 9.9], [24.0, 71.9, 52.0, 7.8]]}, "manga": {"z": [[16.0, 29.2, 71.3, 9.9], [16.0, 44.6, 71.3, 9.2], [16.0, 59.0, 71.3, 9.2], [16.0, 73.3, 59.0, 5.9]]}, "miami": {"z": [[15.3, 38.9, 68.0, 5.9], [15.3, 49.1, 68.0, 5.9], [15.3, 59.2, 68.0, 5.4], [15.3, 68.9, 68.0, 8.5]]}, "notting": {"z": [[33.3, 27.8, 46.0, 8.7], [33.3, 41.5, 46.0, 9.0], [33.3, 55.4, 46.0, 7.8], [33.3, 67.9, 46.0, 13.4]]}, "nouvelle": {"z": [[18.0, 30.7, 60.7, 9.9], [18.0, 46.7, 60.7, 9.0], [18.0, 61.8, 60.7, 8.5], [18.0, 76.4, 60.7, 13.2]]}, "paris": {"z": [[21.3, 28.3, 58.7, 9.0], [21.3, 42.2, 58.7, 9.2], [21.3, 56.4, 58.7, 9.0], [21.3, 70.3, 52.7, 13.4]]}, "pastel": {"z": [[20.7, 29.7, 59.3, 8.7], [20.7, 43.4, 59.3, 8.7], [20.7, 57.1, 59.3, 8.7], [20.7, 70.8, 59.3, 9.9]], "c": 1}, "pop": {"z": [[14.7, 29.7, 62.7, 9.9], [14.7, 46.2, 62.7, 9.0], [14.7, 61.8, 62.7, 8.3], [14.7, 76.4, 62.7, 6.1]]}, "road": {"z": [[23.3, 26.2, 60.0, 9.7], [23.3, 41.3, 60.0, 9.7], [23.3, 56.4, 60.0, 8.7], [23.3, 70.5, 56.7, 9.2]]}};
  const KEYS = ['caractere', 'passions', 'defaut', 'souvenir'];
  // Le carré « QR CODE » imprimé sur chaque affiche : gauche, haut, côté (en pourcentage de la largeur pour le côté).
  const QR = {"hongkong": [3.2, 85.8, 16.0], "italien": [2.5, 87.1, 15.7], "jazz": [3.3, 85.4, 16.7], "manga": [2.3, 81.4, 19.0], "miami": [14.3, 78.1, 16.0], "notting": [3.5, 84.2, 17.7], "nouvelle": [2.7, 87.5, 15.0], "paris": [3.2, 84.0, 18.7], "pastel": [2.7, 84.7, 16.7], "pop": [2.0, 84.9, 18.3], "road": [5.8, 80.4, 19.0]};
  // Les affiches sont imprimées « CV de l'amour ». Pour un CV de l'amitié, une étiquette recouvre ce titre :
  // gauche, haut, largeur, hauteur (en pourcentage), couleur de fond, couleur du texte.
  const TITLE = {"hongkong": [49.3, 1.9, 50.0, 16.5, "#123a2c", "#f4e9d8"], "italien": [26.0, 2.4, 55.7, 21.2, "#c0261f", "#fff6e0"], "jazz": [9.3, 0.9, 65.7, 13.7, "#efe4cf", "#14213d"], "manga": [33.3, 4.7, 40.7, 14.6, "#ffffff", "#c2456b"], "miami": [14.0, 6.6, 72.0, 23.6, "#fdf3ea", "#141414"], "notting": [36.7, 2.4, 38.3, 14.2, "#f3ece9", "#4a5a8a"], "nouvelle": [43.3, 1.2, 55.0, 16.5, "#1b1b1b", "#ffffff"], "paris": [26.7, 2.4, 45.0, 14.2, "#a51c24", "#fbe9c6"], "pastel": [17.3, 13.2, 64.7, 6.6, "#f6ecdc", "#c94a5a"], "pop": [9.3, 1.9, 54.0, 20.5, "#ffd400", "#d81e2c"], "road": [22.7, 3.5, 54.0, 11.8, "#b9502f", "#fbeedb"]};
  // Deux lignes quand l'emplacement est plutôt carré, une seule quand il est allongé.
  function titleLines(wPx, hPx) { return hPx > wPx * 0.4 ? ['CV de', 'l’amitié'] : ['CV de l’amitié']; }
  function titleSize(wPx, hPx, lines) { return lines.length === 2 ? Math.min(hPx * 0.36, wPx / 4.4) : Math.min(hPx * 0.6, wPx / 7.4); }
  // Un vrai QR code, dessiné dans un canevas (bibliothèque qrcode-generator, chargée avant ce fichier).
  function qrCanvas(url, size) {
    if (!window.qrcode) return null;
    const q = qrcode(0, 'M'); q.addData(url); q.make();
    const n = q.getModuleCount(), quiet = 2, cell = Math.max(1, Math.floor(size / (n + quiet * 2))), side = cell * (n + quiet * 2);
    const c = document.createElement('canvas'); c.width = c.height = side;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, side, side); g.fillStyle = '#2a1a1f';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect((k + quiet) * cell, (r + quiet) * cell, cell, cell);
    return c;
  }
  // La taille du texte suit la largeur de l'affiche ; un texte long rétrécit, puis se termine par « … ».
  function fit(box) {
    const w = box.clientWidth; if (!w) return;
    const tag = box.querySelector('.pt');
    if (tag) { const tw = tag.clientWidth, th = tag.clientHeight, lines = titleLines(tw, th); tag.style.fontSize = titleSize(tw, th, lines) + 'px'; tag.replaceChildren(...lines.map((l) => { const s = document.createElement('span'); s.textContent = l; return s; })); }
    box.querySelectorAll('.pz').forEach((z) => {
      const min = w * 0.023; let fs = w * 0.037;
      z.style.webkitLineClamp = 'unset'; z.style.fontSize = fs + 'px';
      while (z.scrollHeight > z.clientHeight + 1 && fs > min) { fs -= 0.4; z.style.fontSize = fs + 'px'; }
      const cut = z.scrollHeight > z.clientHeight + 1;
      z.classList.toggle('cut', cut);
      if (cut) z.style.webkitLineClamp = Math.max(1, Math.floor(z.clientHeight / (fs * 1.22)));
    });
    box.classList.toggle('has-cut', !!box.querySelector('.pz.cut'));
  }
  const watch = 'ResizeObserver' in window ? new ResizeObserver((list) => list.forEach((e) => fit(e.target))) : null;
  function poster(file, fields, placeholders, url, kind) {
    const def = Z[file]; if (!def) return null;
    const box = document.createElement('div'); box.className = 'poster' + (def.c ? ' center' : '');
    const img = document.createElement('img'); img.src = '/templates/' + file + '.webp'; img.alt = ''; img.width = 800; img.height = 1131;
    box.append(img);
    def.z.forEach((r, i) => {
      const z = document.createElement('div'); z.className = 'pz';
      z.style.left = r[0] + '%'; z.style.top = r[1] + '%'; z.style.width = r[2] + '%'; z.style.height = r[3] + '%';
      const t = (fields && fields[KEYS[i]]) || '';
      if (t) z.textContent = t; else if (placeholders && placeholders[i]) { z.textContent = placeholders[i]; z.classList.add('ph'); }
      box.append(z);
    });
    const tt = kind === 'amitie' && TITLE[file];
    if (tt) {
      const t = document.createElement('div'); t.className = 'pt';
      t.style.left = tt[0] + '%'; t.style.top = tt[1] + '%'; t.style.width = tt[2] + '%'; t.style.height = tt[3] + '%'; t.style.background = tt[4]; t.style.color = tt[5];
      box.append(t);
    }
    const spot = QR[file], code = url && spot ? qrCanvas(url, 240) : null;
    if (code) {
      const q = document.createElement('div'); q.className = 'pq'; q.title = 'Scannez pour ouvrir ce CV';
      q.style.left = spot[0] + '%'; q.style.top = spot[1] + '%'; q.style.width = spot[2] + '%';
      q.append(code); box.append(q);
    }
    if (watch) watch.observe(box); else setTimeout(() => fit(box), 0);
    return box;
  }
  // L'affiche en image (JPEG, légère à envoyer), texte et QR code compris, pour la partager hors du site.
  async function image(file, fields, url, kind) {
    const def = Z[file]; if (!def) return null;
    const img = new Image(); img.src = '/templates/' + file + '.webp'; await img.decode();
    try { await document.fonts.load('500 40px "DM Sans"'); await document.fonts.load('400 40px "DM Serif Display"'); } catch (e) {}
    const W = 1600, H = Math.round(W * 1131 / 800), c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, W, H); g.fillStyle = '#2a1a1f'; g.textBaseline = 'top';
    def.z.forEach((r, i) => {
      const t = ((fields && fields[KEYS[i]]) || '').trim(); if (!t) return;
      const x = r[0] / 100 * W, y = r[1] / 100 * H, w = r[2] / 100 * W, h = r[3] / 100 * H;
      let fs = W * 0.037, lines = [];
      const wrap = () => { g.font = '500 ' + fs + 'px "DM Sans", sans-serif'; lines = []; let line = '';
        t.split(/\s+/).forEach((word) => { const next = line ? line + ' ' + word : word; if (g.measureText(next).width > w && line) { lines.push(line); line = word; } else line = next; });
        if (line) lines.push(line); };
      wrap(); while (lines.length * fs * 1.22 > h && fs > W * 0.023) { fs -= 0.8; wrap(); }
      const max = Math.max(1, Math.floor(h / (fs * 1.22)));
      if (lines.length > max) { lines = lines.slice(0, max); let last = lines[max - 1]; while (last && g.measureText(last + '…').width > w) last = last.slice(0, -1); lines[max - 1] = last.trimEnd() + '…'; }
      g.textAlign = def.c ? 'center' : 'left';
      lines.forEach((l, k) => g.fillText(l, def.c ? x + w / 2 : x, y + k * fs * 1.22));
    });
    const tt = kind === 'amitie' && TITLE[file];
    if (tt) {
      const x = tt[0] / 100 * W, y = tt[1] / 100 * H, w = tt[2] / 100 * W, h = tt[3] / 100 * H, lines = titleLines(w, h), fs = titleSize(w, h, lines), r = Math.min(w, h) * 0.14;
      g.fillStyle = tt[4]; g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill();
      g.fillStyle = tt[5]; g.font = '400 ' + fs + 'px "DM Serif Display", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      lines.forEach((l, k) => g.fillText(l, x + w / 2, y + h / 2 + (k - (lines.length - 1) / 2) * fs * 1.05));
      g.textBaseline = 'top';
    }
    const spot = QR[file], code = url && spot ? qrCanvas(url, 520) : null;
    if (code) { const s = spot[2] / 100 * W; g.drawImage(code, spot[0] / 100 * W, spot[1] / 100 * H, s, s); }
    return new Promise((done) => c.toBlob(done, 'image/jpeg', 0.9));
  }
  window.KindayzGabarits = { poster: poster, image: image, has: (file) => !!Z[file], fit: fit };
})();
