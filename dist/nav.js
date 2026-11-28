/* Kindayz — barre de navigation du bas, sur téléphone (≤ 760 px) : Découvrir, Favoris, Créer, Messages, Mon espace. */
(function () {
  const FORCE = new URLSearchParams(location.search).get('mobile') === '1'; // pour contrôler l'affichage sur grand écran
  const SVG = 'http://www.w3.org/2000/svg';
  let kind = 'amour';
  try { kind = localStorage.getItem('kindayz_dernier_univers') || 'amour'; } catch (e) {}
  const base = kind === 'amitie' ? '/cv-de-l-amitie/' : '/cv-de-l-amour/';
  const path = location.pathname, onCat = path.indexOf('/cv-de-l-') === 0, onAccount = path === '/compte.html';
  const ITEMS = [
    { id: 'decouvrir', label: 'Découvrir', href: base, d: 'M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM21 21l-4.3-4.3', on: () => onCat && location.hash !== '#favoris' },
    { id: 'favoris', label: 'Favoris', href: base + '#favoris', d: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z', on: () => onCat && location.hash === '#favoris' },
    { id: 'creer', label: 'Créer', href: '/#creation', d: 'M12 5v14M5 12h14', main: true, on: () => path === '/' && location.hash === '#creation' },
    { id: 'messages', label: 'Messages', href: '/compte.html#messages', d: 'M4 5h16v11H9l-5 4z', on: () => onAccount && location.hash === '#messages' },
    { id: 'espace', label: 'Mon espace', href: '/compte.html', d: 'M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', on: () => onAccount && location.hash !== '#messages' },
  ];
  function build() {
    if (document.querySelector('.bottom-nav')) return;
    const css = document.createElement('style');
    const rules = '.bottom-nav{position:fixed;left:0;right:0;bottom:0;z-index:50;display:flex;justify-content:space-around;align-items:flex-end;background:#fff;border-top:1px solid #ead9da;padding:6px 4px calc(6px + env(safe-area-inset-bottom));box-shadow:0 -6px 20px #31132114}'
      + '.bottom-nav a{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 2px;color:#8b6b72;text-decoration:none;font:600 10.5px/1.2 "DM Sans",Arial,sans-serif;position:relative;-webkit-tap-highlight-color:transparent}'
      + '.bottom-nav svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}'
      + '.bottom-nav a[aria-current=page]{color:#59263b}.bottom-nav a[aria-current=page] svg{stroke-width:2.3}'
      + '.bottom-nav a.main svg{width:44px;height:44px;padding:10px;margin-top:-18px;border-radius:50%;background:#59263b;color:#fff;box-shadow:0 6px 16px #59263b55}'
      + '.bottom-nav .dot{position:absolute;top:0;left:calc(50% + 6px);min-width:17px;padding:1px 4px;border-radius:50px;background:#d9b796;color:#311321;font:700 10px/1.5 Arial,sans-serif;text-align:center}'
      + 'body.has-bottom-nav{padding-bottom:calc(74px + env(safe-area-inset-bottom))}';
    css.textContent = FORCE ? rules : '.bottom-nav{display:none}@media(max-width:760px){' + rules + '}';
    document.head.append(css);
    const nav = document.createElement('nav'); nav.className = 'bottom-nav'; nav.setAttribute('aria-label', 'Navigation principale');
    ITEMS.forEach((it) => {
      const a = document.createElement('a'); a.href = it.href; a.dataset.id = it.id; if (it.main) a.className = 'main';
      const svg = document.createElementNS(SVG, 'svg'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
      const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', it.d); svg.append(p);
      const span = document.createElement('span'); span.textContent = it.label;
      a.append(svg, span); nav.append(a);
    });
    document.body.append(nav); document.body.classList.add('has-bottom-nav');
    paint();
  }
  function paint() {
    const nav = document.querySelector('.bottom-nav'); if (!nav) return;
    ITEMS.forEach((it) => { const a = nav.querySelector('[data-id=' + it.id + ']'); if (it.on()) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    let n = 0; try { n = Number(localStorage.getItem('kindayz_non_lus') || 0); } catch (e) {}
    const m = nav.querySelector('[data-id=messages]'); let dot = m.querySelector('.dot');
    if (n > 0) { if (!dot) { dot = document.createElement('span'); dot.className = 'dot'; m.append(dot); } dot.textContent = n > 9 ? '9+' : String(n); }
    else if (dot) dot.remove();
  }
  window.addEventListener('hashchange', paint);
  window.addEventListener('storage', paint);
  window.addEventListener('kindayz:non-lus', paint);
  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();
