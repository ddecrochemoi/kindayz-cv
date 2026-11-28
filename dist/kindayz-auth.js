/* Kindayz — connexion (Supabase Auth) : code reçu par e-mail ou Google.
   La clé ci-dessous est la clé publique du projet (faite pour le navigateur). */
(function () {
  const SUPABASE_URL = 'https://dqzbblsexdvgnycidbtb.supabase.co';
  const PUBLIC_KEY = 'sb_publishable_dgpmrUZUoxl9dNtwn-taLQ_VOcgcqpM';
  let clientPromise;

  function client() {
    if (!clientPromise) {
      clientPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = '/vendor/supabase-2.110.7.min.js';
        s.onload = () => resolve(window.supabase.createClient(SUPABASE_URL, PUBLIC_KEY, {
          auth: { storageKey: 'kindayz-auth', flowType: 'pkce', detectSessionInUrl: true },
        }));
        s.onerror = () => reject(new Error('chargement impossible'));
        document.head.append(s);
      });
    }
    return clientPromise;
  }

  function el(tag, props, children) {
    const e = Object.assign(document.createElement(tag), props || {});
    (children || []).forEach((c) => e.append(c));
    return e;
  }

  /* Affiche le bloc de connexion dans `box`. onChange(session) est appelé à chaque changement.
     beforeLeave() est appelé juste avant de quitter la page (Google) ou d'envoyer l'e-mail. */
  async function mount(box, opts) {
    const redirectTo = opts.redirectTo;
    const sb = await client();
    let pendingEmail = '';
    // Google n'est proposé que s'il est activé dans le projet (sinon le clic mène à une page d'erreur).
    let googleOn = false;
    try {
      const r = await fetch(SUPABASE_URL + '/auth/v1/settings', { headers: { apikey: PUBLIC_KEY } });
      googleOn = !!((await r.json()).external || {}).google;
    } catch (e) {}
    const msg = el('p', { className: 'auth-msg' });
    msg.setAttribute('role', 'status');

    function say(text) { msg.textContent = text || ''; }

    function render(session) {
      box.replaceChildren();
      if (session) {
        const out = el('button', { type: 'button', className: 'auth-link', textContent: 'Se déconnecter' });
        out.addEventListener('click', () => sb.auth.signOut());
        box.append(el('p', { className: 'auth-in' }, ['Connecté : ', el('strong', { textContent: session.user.email || 'compte Kindayz' }), ' · ', out]));
        return;
      }
      const google = el('button', { type: 'button', className: 'auth-google', textContent: 'Continuer avec Google' });
      google.addEventListener('click', async () => {
        if (opts.beforeLeave) opts.beforeLeave();
        const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
        if (error) say('La connexion Google n’est pas disponible pour le moment.');
      });
      const email = el('input', { type: 'email', placeholder: 'votre-adresse@exemple.fr', autocomplete: 'email' });
      email.setAttribute('aria-label', 'Votre adresse e-mail');
      const send = el('button', { type: 'button', textContent: 'Recevoir un code par e-mail' });
      const code = el('input', { type: 'text', inputMode: 'numeric', placeholder: 'Code reçu', autocomplete: 'one-time-code', maxLength: 10 });
      code.setAttribute('aria-label', 'Code reçu par e-mail');
      const check = el('button', { type: 'button', textContent: 'Valider le code' });
      const codeRow = el('div', { className: 'auth-row', hidden: true }, [code, check]);

      send.addEventListener('click', async () => {
        if (!email.reportValidity() || !email.value.trim()) { say('Indiquez votre adresse e-mail.'); return; }
        send.disabled = true; say('Envoi en cours…');
        if (opts.beforeLeave) opts.beforeLeave();
        pendingEmail = email.value.trim();
        const { error } = await sb.auth.signInWithOtp({ email: pendingEmail, options: { emailRedirectTo: redirectTo, shouldCreateUser: true } });
        send.disabled = false;
        if (error) { say('L’e-mail n’a pas pu être envoyé (' + error.message + ').'); return; }
        codeRow.hidden = false;
        say('E-mail envoyé. Saisissez le code reçu, ou cliquez sur le lien de l’e-mail depuis ce navigateur.');
      });
      check.addEventListener('click', async () => {
        const token = code.value.replace(/\s/g, '');
        if (!token) { say('Saisissez le code reçu par e-mail.'); return; }
        check.disabled = true;
        const { error } = await sb.auth.verifyOtp({ email: pendingEmail, token, type: 'email' });
        check.disabled = false;
        if (error) say('Code incorrect ou expiré. Demandez-en un nouveau.');
      });

      box.append(
        el('p', { className: 'auth-title', textContent: opts.title || 'Connectez-vous ou créez votre compte' }),
        ...(googleOn ? [google, el('p', { className: 'auth-or', textContent: 'ou' })] : []),
        el('div', { className: 'auth-row' }, [email, send]),
        codeRow,
        msg,
      );
    }

    sb.auth.onAuthStateChange((_event, session) => { render(session); opts.onChange && opts.onChange(session); });
    const { data } = await sb.auth.getSession();
    render(data.session);
    opts.onChange && opts.onChange(data.session);
    // Nettoie l'adresse après un retour de connexion (?code=…).
    if (/[?&]code=/.test(location.search)) {
      const u = new URL(location.href); u.searchParams.delete('code');
      history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
    }
    return sb;
  }

  async function token() {
    const sb = await client();
    const { data } = await sb.auth.getSession();
    return data.session ? data.session.access_token : null;
  }

  window.KindayzAuth = { mount, token, FUNCTIONS: SUPABASE_URL + '/functions/v1' };
})();
