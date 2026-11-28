/* Kindayz — le texte du CV écrit dans l'affiche du gabarit choisi.
   Chaque gabarit a quatre emplacements (caractère, passions, petit défaut, anecdote), en pourcentage de l'affiche. */
(function () {
  const Z = {"hongkong": {"z": [[22.0, 32.1, 72.0, 8.0], [22.0, 45.5, 72.0, 8.3], [22.0, 59.2, 72.0, 8.0], [22.0, 72.6, 72.0, 9.4]]}, "italien": {"z": [[29.3, 33.3, 64.7, 8.3], [29.3, 46.9, 64.7, 9.7], [29.3, 62.0, 64.7, 8.3], [29.3, 75.7, 64.7, 10.4]], "c": 1}, "jazz": {"z": [[24.0, 25.0, 52.0, 10.4], [24.0, 41.0, 52.0, 9.7], [24.0, 56.4, 52.0, 9.9], [24.0, 71.9, 52.0, 7.8]]}, "manga": {"z": [[16.0, 29.2, 71.3, 9.9], [16.0, 44.6, 71.3, 9.2], [16.0, 59.0, 71.3, 9.2], [16.0, 73.3, 59.0, 5.9]]}, "miami": {"z": [[15.3, 38.9, 68.0, 5.9], [15.3, 49.1, 68.0, 5.9], [15.3, 59.2, 68.0, 5.4], [15.3, 68.9, 68.0, 8.5]]}, "notting": {"z": [[33.3, 27.8, 46.0, 8.7], [33.3, 41.5, 46.0, 9.0], [33.3, 55.4, 46.0, 7.8], [33.3, 67.9, 46.0, 13.4]]}, "nouvelle": {"z": [[18.0, 30.7, 60.7, 9.9], [18.0, 46.7, 60.7, 9.0], [18.0, 61.8, 60.7, 8.5], [18.0, 76.4, 60.7, 13.2]]}, "paris": {"z": [[21.3, 28.3, 58.7, 9.0], [21.3, 42.2, 58.7, 9.2], [21.3, 56.4, 58.7, 9.0], [21.3, 70.3, 52.7, 13.4]]}, "pastel": {"z": [[20.7, 29.7, 59.3, 8.7], [20.7, 43.4, 59.3, 8.7], [20.7, 57.1, 59.3, 8.7], [20.7, 70.8, 59.3, 9.9]], "c": 1}, "pop": {"z": [[14.7, 29.7, 62.7, 9.9], [14.7, 46.2, 62.7, 9.0], [14.7, 61.8, 62.7, 8.3], [14.7, 76.4, 62.7, 6.1]]}, "road": {"z": [[23.3, 26.2, 60.0, 9.7], [23.3, 41.3, 60.0, 9.7], [23.3, 56.4, 60.0, 8.7], [23.3, 70.5, 56.7, 9.2]]}};
  const KEYS = ['caractere', 'passions', 'defaut', 'souvenir'];
  // La taille du texte suit la largeur de l'affiche ; un texte long rétrécit, puis se termine par « … ».
  function fit(box) {
    const w = box.clientWidth; if (!w) return;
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
  function poster(file, fields, placeholders) {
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
    if (watch) watch.observe(box); else setTimeout(() => fit(box), 0);
    return box;
  }
  window.KindayzGabarits = { poster: poster, has: (file) => !!Z[file], fit: fit };
})();
