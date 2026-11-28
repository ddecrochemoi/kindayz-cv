/* Kindayz — anti-détournement de clic : ces pages ne doivent jamais s'afficher dans un cadre d'un autre site. */
if (window.top !== window.self) { document.documentElement.style.display = 'none'; try { window.top.location = window.self.location.href; } catch (e) {} }
