#!/usr/bin/env python3
"""Génère les pages de contenu, le plan du site, robots.txt et llms.txt de kindayz.app.
Usage : python3 tools/build_pages.py   (depuis la racine du dépôt)"""
import json, html, pathlib, datetime, re

SITE = "https://kindayz.app"
DIST = pathlib.Path(__file__).resolve().parent.parent / "dist"
TODAY = datetime.date.today().isoformat()
OG = SITE + "/og-kindayz.png"
LAUNCH = "Kindayz vient d’ouvrir : les premiers CV sont en cours de publication."

PAGES = [
  {
    "slug": "alternative-applications-de-rencontre",
    "title": "Une alternative aux applications de rencontre : se faire présenter par ses proches",
    "desc": "Fatigué de swiper ? Avec Kindayz, ce sont vos proches qui vous présentent dans un CV du lien. Pas d’algorithme, pas d’abonnement : 4,99 € par CV.",
    "h1": "L’alternative aux applications de rencontre",
    "lead": "Sur Kindayz, vous ne vous vendez pas : un proche vous présente. Un ami, une sœur ou un collègue écrit votre portrait, et c’est ce portrait que les autres découvrent.",
    "sections": [
      ("Pourquoi chercher autre chose qu’une application de rencontre ?", [
        "Les applications de rencontre demandent de se décrire soi-même, de choisir ses meilleures photos et de trier des profils à la chaîne. Beaucoup de personnes finissent par s’en lasser : conversations qui s’éteignent, profils qui se ressemblent, impression de passer un entretien.",
        "Pourtant, la façon la plus ancienne de rencontrer quelqu’un reste la plus rassurante : être présenté par une personne qui nous connaît. Kindayz reprend cette idée et lui donne une forme simple, le CV du lien.",
      ]),
      ("Comment fonctionne Kindayz", [
        "<strong>1. Un proche écrit le portrait.</strong> Il raconte le caractère de la personne, ce qu’elle aime, un souvenir, un petit défaut attachant. On peut aussi écrire son propre portrait.",
        "<strong>2. Le portrait reste anonyme.</strong> Une initiale et une ville, pas de nom ni de coordonnées. Les photos jointes restent floutées tant que la personne n’a pas dit oui. Ce sont les mots qui donnent envie de faire connaissance.",
        "<strong>3. Une conversation commence.</strong> La personne intéressée écrit au proche qui a rédigé le portrait, dans une messagerie privée et anonyme. Si la personne présentée l’accepte, on peut aussi lui écrire directement.",
        "<strong>4. Le portrait circule.</strong> Chaque CV devient une affiche avec un QR code, à partager dans un groupe, sur les réseaux ou sur papier.",
      ]),
      ("Kindayz et les applications de rencontre : les différences", "TABLE"),
      ("Pour l’amour comme pour l’amitié", [
        "Chaque CV indique son intention : rencontre amoureuse ou rencontre amicale. Kindayz sert donc aussi à se faire de nouveaux amis, par exemple après un déménagement ou un changement de vie.",
      ]),
    ],
    "table": [
      ("", "Applications de rencontre", "Kindayz"),
      ("Qui vous présente", "Vous-même", "Un proche qui vous connaît"),
      ("Ce qu’on voit d’abord", "Des photos", "Un portrait écrit"),
      ("Sélection", "Algorithme et swipe", "Lecture des portraits"),
      ("Prix", "Souvent un abonnement mensuel", "4,99 € par CV, sans abonnement"),
      ("Identité", "Profil nominatif", "Initiale et ville, portrait anonyme"),
      ("Photos", "Au premier plan", "Floutées tant que la personne n’a pas dit oui"),
      ("Premier contact", "Deux inconnus", "Un proche peut faire le lien"),
    ],
    "faq": [
      ("Kindayz est-il une application de rencontre ?", "Non. Kindayz est un site où des proches écrivent le portrait d’une personne, pour une rencontre amoureuse ou amicale. Il n’y a ni swipe ni algorithme de mise en relation."),
      ("Combien coûte Kindayz ?", "La création d’un CV coûte 4,99 € par CV, en une seule fois, sans abonnement."),
      ("Peut-on écrire son propre CV ?", "Oui. Vous pouvez rédiger votre propre portrait, ou demander à un proche de l’écrire pour vous."),
      ("La personne présentée doit-elle donner son accord ?", "Le portrait est anonyme et ne contient aucun élément permettant d’identifier la personne. Celui qui l’écrit peut en plus l’envoyer à la personne présentée : si elle le valide, on peut lui écrire directement."),
    ],
  },
  {
    "slug": "presenter-un-ami-celibataire",
    "title": "Présenter un ami célibataire : écrivez son portrait sur Kindayz",
    "desc": "Vous connaissez quelqu’un de bien qui mérite d’être rencontré ? Écrivez son CV Kindayz en quelques minutes : un portrait anonyme, sincère, pour l’amour ou l’amitié.",
    "h1": "Présenter un ami célibataire, simplement",
    "lead": "Vous avez un ami formidable et encore célibataire ? Vous êtes la bonne personne pour en parler. Sur Kindayz, vous écrivez son portrait et vous lui donnez un coup de pouce.",
    "sections": [
      ("Pourquoi ce sont les proches qui présentent le mieux", [
        "On se décrit rarement bien soi-même. Un proche, lui, sait raconter ce qui compte : la façon d’écouter, les habitudes, les fous rires, la fidélité en amitié. Ces détails disent plus qu’une liste de qualités.",
        "Être recommandé par quelqu’un change aussi le premier contact : la personne intéressée sait qu’un ami se porte garant du portrait.",
      ]),
      ("Écrire le CV d’un proche en quatre étapes", [
        "<strong>1. Choisissez l’intention</strong> : rencontre amoureuse ou amicale, et votre lien avec la personne (ami, sœur, collègue…).",
        "<strong>2. Racontez-la</strong> : son caractère, ce qu’elle aime, un souvenir, un petit défaut.",
        "<strong>3. Choisissez un gabarit</strong> parmi les styles proposés (Paris romantique, Jazz club, Road trip…).",
        "<strong>4. Créez votre compte et réglez 4,99 €.</strong> Vous retrouvez ensuite le CV dans votre espace, où vous pouvez le modifier et en créer d’autres pour d’autres proches.",
      ]),
      ("Faut-il prévenir la personne ?", [
        "Le texte du portrait ne contient ni nom, ni coordonnées : personne ne peut reconnaître votre ami à partir du texte. Si vous joignez des photos, elles restent floutées tant qu’il n’a pas donné son accord. Vous pouvez donc lui faire la surprise.",
        "Vous pouvez aussi lui envoyer le CV pour qu’il le valide. Dans ce cas, les personnes intéressées pourront lui écrire directement ; sinon, c’est vous qui recevez les messages et qui faites le lien.",
      ]),
      ("Des idées pour l’offrir", [
        "Un CV Kindayz se prépare bien à plusieurs : pour un anniversaire, un enterrement de vie de célibataire d’un ami… encore célibataire, ou simplement un dimanche soir entre amis.",
      ]),
    ],
    "faq": [
      ("Puis-je écrire le CV de plusieurs amis ?", "Oui. Depuis votre espace, vous pouvez créer un CV pour chaque personne que vous souhaitez présenter. Chaque CV coûte 4,99 €."),
      ("Mon ami peut-il refuser le CV ?", "Oui. Si vous lui envoyez le CV pour validation, il peut le valider ou le refuser."),
      ("Qui reçoit les messages des personnes intéressées ?", "Par défaut, la personne qui a écrit le CV. Si la personne présentée valide son portrait, elle peut recevoir les messages directement."),
      ("Que ne faut-il pas écrire dans un portrait ?", "Aucun élément permettant d’identifier la personne : pas de nom de famille, d’adresse, de numéro de téléphone, de nom d’employeur ni de lieu précis."),
    ],
  },
  {
    "slug": "rencontre-amicale",
    "title": "Rencontre amicale : se faire de nouveaux amis à l’âge adulte avec Kindayz",
    "desc": "Nouvelle ville, nouvelle vie, envie de nouvelles têtes ? Les CV de l’amitié Kindayz permettent de se faire présenter pour une rencontre amicale, sans ambiguïté.",
    "h1": "Se faire de nouveaux amis à l’âge adulte",
    "lead": "Après les études, les occasions de rencontrer de nouvelles personnes se font rares. Les CV de l’amitié Kindayz servent à cela : être présenté pour une rencontre amicale, clairement.",
    "sections": [
      ("Pourquoi est-il difficile de se faire des amis adulte ?", [
        "Un déménagement, un premier emploi, une séparation, l’arrivée d’un enfant : les cercles d’amis se resserrent sans qu’on l’ait choisi. Et il n’est pas simple d’aborder quelqu’un en disant simplement « je cherche des amis ».",
        "Les applications de rencontre ne sont pas faites pour cela : l’intention y est presque toujours amoureuse, ce qui crée des malentendus.",
      ]),
      ("Le CV de l’amitié", [
        "Sur Kindayz, chaque portrait affiche son intention. Un CV de l’amitié dit dès la première ligne qu’il s’agit de rencontrer des amis : partager une randonnée, un club de lecture, des dîners, une nouvelle ville.",
        "Le portrait est écrit par un proche, ou par vous-même. Il raconte ce que vous aimez faire et la personne que vous êtes avec vos amis.",
      ]),
      ("Dans quelles situations l’utiliser", [
        "<strong>Vous venez d’arriver dans une ville</strong> et vous ne connaissez personne.",
        "<strong>Un proche s’installe loin de vous</strong> et vous voulez l’aider à trouver des gens bien sur place.",
        "<strong>Vos amis ont changé de rythme de vie</strong> et vous cherchez des personnes qui partagent vos envies du moment.",
      ]),
    ],
    "faq": [
      ("Kindayz sert-il seulement aux rencontres amoureuses ?", "Non. Chaque CV précise son intention : rencontre amoureuse ou rencontre amicale."),
      ("Puis-je écrire mon propre CV de l’amitié ?", "Oui, vous pouvez rédiger votre propre portrait, ou demander à un proche de le faire."),
      ("Le CV de l’amitié est-il anonyme ?", "Oui. Le portrait ne contient ni nom, ni coordonnées, ni photo obligatoire."),
    ],
  },
  {
    "slug": "ecrire-le-portrait-d-un-proche",
    "title": "Comment écrire le portrait d’un proche : guide et exemples",
    "desc": "Un guide simple pour écrire un beau portrait d’un ami ou d’un membre de la famille : quoi raconter, quoi éviter, et des exemples de phrases pour démarrer.",
    "h1": "Comment écrire le portrait d’un proche",
    "lead": "Un bon portrait tient en quelques phrases vraies. Voici une méthode pour écrire celui d’un ami, d’une sœur ou d’un collègue, que ce soit pour un CV Kindayz ou pour le plaisir.",
    "sections": [
      ("Commencez par une scène, pas par une liste", [
        "« Elle est gentille, drôle et généreuse » pourrait décrire tout le monde. Préférez un moment précis : « Il est du genre à proposer un café quand tout le monde hésite encore. » Une scène montre le caractère sans avoir à le nommer.",
      ]),
      ("Les quatre ingrédients d’un portrait", [
        "<strong>Son caractère</strong> : ce que vous remarquez quand personne ne la regarde. Sa façon d’écouter, de décider, de consoler.",
        "<strong>Ce qu’elle aime</strong> : deux ou trois choses concrètes. « Les expositions et danser en cuisinant » vaut mieux que « la culture ».",
        "<strong>Un souvenir</strong> : un moment que vous avez vécu ensemble et qui la résume.",
        "<strong>Un petit défaut</strong> : toujours en retard, incapable de choisir un restaurant. C’est lui qui rend le portrait crédible et attachant.",
      ]),
      ("Des phrases pour démarrer", [
        "« Je pourrais raconter beaucoup de choses sur lui. Je vais commencer par… »",
        "« Si vous l’invitez à dîner, attendez-vous à… »",
        "« La première fois que je l’ai vue, elle… »",
        "« Ce que ses amis savent et que les autres découvrent plus tard, c’est… »",
      ]),
      ("Ce qu’il faut éviter", [
        "<strong>Tout ce qui permet d’identifier la personne</strong> : nom de famille, adresse, employeur, lieu précis, numéro de téléphone.",
        "<strong>Les superlatifs en série</strong> : trois adjectifs de suite ne disent rien. Un exemple suffit.",
        "<strong>Les secrets</strong> : ne racontez que ce que la personne raconterait elle-même à un inconnu.",
      ]),
      ("Relisez à voix haute", [
        "Un portrait réussi sonne comme vous. Si une phrase ressemble à une annonce, remplacez-la par ce que vous diriez à table en présentant votre ami à quelqu’un.",
      ]),
    ],
    "faq": [
      ("Quelle longueur pour un portrait ?", "Quelques phrases par rubrique suffisent. Sur Kindayz, chaque rubrique est limitée à 500 caractères."),
      ("Faut-il parler des défauts ?", "Oui, d’un petit défaut attachant. Il rend le portrait sincère et donne un sujet de conversation."),
      ("Peut-on écrire un portrait à plusieurs ?", "Oui, c’est même une bonne idée : chacun apporte une anecdote différente, puis une personne rédige l’ensemble."),
    ],
  },
  {
    "slug": "comment-ca-marche",
    "title": "Comment fonctionne Kindayz : du portrait écrit par un proche à la première rencontre",
    "desc": "Kindayz en six étapes : un proche écrit votre portrait, choisit une affiche, la partage avec son QR code, et la conversation commence dans une messagerie privée et anonyme.",
    "h1": "Comment fonctionne Kindayz",
    "lead": "Un proche écrit votre portrait en quelques minutes. Le portrait devient une affiche avec un QR code. Ceux qu’il touche vous écrivent dans une messagerie privée. Voici chaque étape.",
    "howto": [
      ("Choisir l’intention", "Rencontre amoureuse (CV de l’amour) ou rencontre amicale (CV de l’amitié). Chaque CV l’affiche clairement."),
      ("Écrire le portrait", "Quatre rubriques courtes : son caractère, ce qu’elle ou il aime, un souvenir, un petit défaut. On indique aussi l’initiale de son prénom et sa ville."),
      ("Choisir une affiche", "Onze décors illustrés (Paris romantique, Miami, Jazz club, Road trip…). Le texte s’écrit dans l’affiche."),
      ("Publier", "4,99 € par CV, en une fois, sans abonnement. La première publication est offerte avec le code KINDAYZ27 jusqu’au 31 décembre 2026."),
      ("Partager l’affiche", "Chaque CV a sa page et son QR code. L’affiche se télécharge en image pour être envoyée ou imprimée."),
      ("Échanger", "La personne intéressée écrit au proche, ou directement à la personne présentée si elle l’a accepté, dans une messagerie privée et anonyme."),
    ],
    "sections": [
      ("En six étapes", "HOWTO"),
      ("Ce que la personne présentée décide", [
        "Le proche peut envoyer le portrait à la personne présentée. Elle reçoit un lien personnel et décide de tout ce qui la concerne : <strong>dire si le portrait lui convient</strong> ou refuser qu’il soit publié, <strong>demander une correction</strong>, <strong>accepter qu’on lui écrive directement</strong> ou laisser son proche faire l’intermédiaire, <strong>afficher son prénom</strong> à la place de son initiale, et <strong>mettre son portrait en pause</strong> quand elle le souhaite.",
        "Cette validation est facultative : un portrait anonyme peut être publié sans elle. Mais tant qu’elle n’a pas dit oui, les photos jointes restent floutées et les documents verrouillés.",
      ]),
      ("Un portrait à plusieurs voix", [
        "L’auteur peut inviter jusqu’à deux autres proches à ajouter une anecdote ou un avis. Chaque ajout est signé du lien avec la personne (« Sa sœur ajoute… », « Son collègue ajoute… ») et n’apparaît qu’avec l’accord de l’auteur. Un CV peut donc porter trois voix.",
      ]),
      ("Après le premier message", [
        "La messagerie Kindayz ne montre jamais les adresses e-mail. Chacun choisit un prénom ou un pseudo, et décide seul du moment où il partage son numéro. Quand les deux personnes se sont écrit, Kindayz propose une idée de sortie tirée des goûts racontés dans le portrait et de leurs villes.",
      ]),
    ],
    "faq": [
      ("Combien de temps faut-il pour créer un CV Kindayz ?", "Quelques minutes : huit questions courtes, puis un récapitulatif. Des amorces de phrases aident à démarrer."),
      ("Faut-il une application ?", "Non. Kindayz fonctionne dans le navigateur, sur téléphone comme sur ordinateur, à l’adresse kindayz.app."),
      ("La personne présentée doit-elle avoir un compte ?", "Non pour lire et valider son portrait : elle utilise un lien personnel reçu par e-mail. Il lui faut un compte seulement si elle veut recevoir les messages directement."),
      ("Peut-on modifier un CV après sa publication ?", "Oui. L’auteur peut modifier le texte, ajouter ou retirer des photos et documents, et supprimer le CV depuis son espace."),
    ],
  },
  {
    "slug": "site-de-rencontre-sans-abonnement",
    "title": "Site de rencontre sans abonnement : 4,99 € une seule fois, et ce sont vos proches qui vous présentent",
    "desc": "Kindayz est un site de rencontre sans abonnement : 4,99 € par CV, payés une fois. Lire les portraits et écrire est gratuit. Première publication offerte avec le code KINDAYZ27.",
    "h1": "Un site de rencontre sans abonnement",
    "lead": "Sur Kindayz, on ne paie ni au mois ni au message. Un CV coûte 4,99 €, une seule fois. Lire les portraits et écrire aux personnes est gratuit.",
    "sections": [
      ("Ce qui est payant, ce qui est gratuit", "TABLE"),
      ("Pourquoi pas d’abonnement", [
        "Un abonnement gagne de l’argent tant que vous restez inscrit, donc tant que vous n’avez rencontré personne. Kindayz fait l’inverse : un seul paiement pour publier un portrait, et aucun intérêt à vous retenir. Quand la personne a rencontré quelqu’un, elle met son portrait en pause.",
      ]),
      ("L’offre de lancement", [
        "Jusqu’au 31 décembre 2026, la première publication de chaque compte est offerte avec le code <strong>KINDAYZ27</strong>. Aucun moyen de paiement n’est demandé pour un CV offert.",
      ]),
      ("Paiement et remboursement", [
        "Le paiement est traité par Stripe : Kindayz ne voit et ne conserve aucun numéro de carte. Vous pouvez demander le remboursement d’un CV dans les 14 jours, selon les conditions générales de vente.",
      ]),
    ],
    "table": [
      ("", "Prix"),
      ("Lire les CV de l’amour et de l’amitié", "Gratuit"),
      ("Écrire à un proche ou à la personne présentée", "Gratuit"),
      ("Créer un compte", "Gratuit"),
      ("Publier un CV", "4,99 € une seule fois (première publication offerte avec KINDAYZ27 jusqu’au 31 décembre 2026)"),
      ("Abonnement", "Aucun"),
      ("Options payantes, crédits, messages payants", "Aucun"),
    ],
    "faq": [
      ("Kindayz est-il gratuit ?", "Lire les portraits, créer un compte et écrire sont gratuits. Seule la publication d’un CV est payante : 4,99 € une seule fois. La première publication est offerte avec le code KINDAYZ27 jusqu’au 31 décembre 2026."),
      ("Y a-t-il un renouvellement automatique ?", "Non. Il n’y a ni abonnement ni prélèvement récurrent : chaque CV est un paiement unique."),
      ("Faut-il payer pour envoyer des messages ?", "Non. La messagerie est gratuite, sans crédits ni messages payants."),
      ("Combien de temps un CV reste-t-il en ligne ?", "Sans limite de durée. La personne présentée peut le mettre en pause, et l’auteur peut le supprimer à tout moment."),
    ],
  },
  {
    "slug": "qr-code-presenter-un-proche",
    "title": "Une affiche et un QR code pour présenter un proche célibataire",
    "desc": "Chaque CV Kindayz devient une affiche illustrée avec son QR code. Partagez-la sur WhatsApp, Instagram ou imprimez-la : on scanne, on lit le portrait, on écrit.",
    "h1": "Une affiche et un QR code pour présenter un proche",
    "lead": "Le portrait que vous écrivez devient une affiche illustrée, avec un QR code qui mène à sa page. Vous la partagez où vous voulez : celui qui scanne lit le portrait et peut écrire.",
    "sections": [
      ("Ce que contient l’affiche", [
        "Le texte du portrait s’écrit dans le décor choisi : caractère, passions, petit défaut, anecdote. Onze décors existent, de « Paris romantique » à « Pop art ». En bas, un QR code propre à ce CV.",
        "L’affiche se télécharge en image depuis la page du CV. Elle ne contient ni nom ni coordonnées : seulement le portrait et le QR code.",
      ]),
      ("Où la partager", [
        "<strong>Dans une conversation</strong> : un groupe d’amis, une famille, des collègues. C’est la façon la plus naturelle de faire circuler un portrait.",
        "<strong>Sur les réseaux</strong> : en story ou en publication. Le QR code et le lien du CV mènent à la même page.",
        "<strong>Sur papier</strong> : un mariage, un anniversaire, un tableau d’affichage. L’image est assez grande pour être imprimée.",
      ]),
      ("Ce qui se passe quand on scanne", [
        "Le QR code ouvre la page du CV. On y lit le portrait en entier, les voix des autres proches et les photos si la personne les a autorisées. Un bouton permet d’écrire au proche ; un second, d’écrire directement à la personne présentée quand elle l’a accepté. Le destinataire est prévenu par e-mail.",
      ]),
    ],
    "faq": [
      ("Le QR code fonctionne-t-il dès la publication ?", "Oui. Il apparaît sur l’affiche dès que le CV est publié et mène à la page du CV."),
      ("Que se passe-t-il si le CV est mis en pause ou supprimé ?", "La page indique que le CV n’est plus en ligne. Le QR code ne donne alors accès à rien."),
      ("Peut-on savoir qui a scanné le QR code ?", "Non. Kindayz ne suit pas les personnes qui scannent. On ne sait qu’une chose : si quelqu’un écrit."),
      ("L’affiche montre-t-elle une photo de la personne ?", "Non. L’affiche ne contient que le texte du portrait, le décor et le QR code."),
    ],
  },
  {
    "slug": "rencontres-en-confiance",
    "title": "Rencontres en confiance : messagerie anonyme, photos floutées, portrait en pause",
    "desc": "Comment Kindayz protège les personnes : portrait sans nom, photos floutées sans accord, messagerie privée sans e-mail visible, pause et retrait à tout moment, relecture par l’éditeur.",
    "h1": "Rencontrer en confiance",
    "lead": "Kindayz est conçu pour qu’on puisse faire connaissance sans s’exposer : pas de nom, pas d’adresse e-mail visible, pas de photo nette sans accord, et la possibilité de tout arrêter.",
    "sections": [
      ("Un portrait sans nom", [
        "Un CV Kindayz affiche l’initiale du prénom et la ville, jamais le nom ni les coordonnées. Le prénom entier n’apparaît que si la personne présentée le décide elle-même.",
      ]),
      ("Des photos floutées tant que la personne n’a pas dit oui", [
        "On peut joindre à un CV jusqu’à six photos, PDF ou présentations. Tant que la personne présentée n’a pas validé son portrait, les visiteurs ne reçoivent qu’une version floutée des photos, fabriquée par Kindayz : la photo d’origine n’est pas transmise. Les documents restent verrouillés. Les informations cachées des photos, comme la position GPS, sont supprimées.",
      ]),
      ("Une messagerie privée et anonyme", [
        "Les échanges ont lieu sur Kindayz. L’adresse e-mail de chacun reste invisible : on choisit un prénom ou un pseudo. Le numéro de téléphone ne se partage que par un geste volontaire, confirmé. Chacun peut clore un échange à tout moment.",
        "Kindayz ne lit pas les messages. Pour savoir si le service est utile, il demande simplement aux personnes, dans l’échange puis par un e-mail, si elles continuent ailleurs, si elles se sont rencontrées ou si cela n’a pas pris.",
      ]),
      ("Le dernier mot à la personne présentée", [
        "Avec son lien personnel, elle peut refuser le portrait, demander une correction, choisir si on lui écrit directement, et mettre son portrait en pause : il disparaît alors du site sans rien supprimer. L’auteur peut, lui, supprimer le CV pour de bon.",
      ]),
      ("Une relecture humaine", [
        "Chaque CV publié, chaque texte ajouté et chaque fichier joint est signalé à l’éditeur du site, qui peut retirer un contenu contraire aux règles. Pour demander la modification ou le retrait d’un portrait qui vous concerne : contact@kindayz.app.",
      ]),
      ("Nos conseils pour une première rencontre", [
        "Prenez le temps d’échanger avant de donner votre numéro. Choisissez un lieu public. Prévenez un proche. Si quelque chose vous met mal à l’aise, cessez l’échange : rien ne vous oblige à répondre.",
      ]),
    ],
    "faq": [
      ("Mon adresse e-mail est-elle visible ?", "Non. Elle n’est jamais communiquée, ni sur le CV, ni dans la messagerie."),
      ("Quelqu’un peut-il publier un portrait de moi sans mon accord ?", "Un portrait anonyme, sans nom ni coordonnées, peut être publié par un proche. Vous pouvez le faire modifier ou retirer en écrivant à contact@kindayz.app, et si votre proche vous l’a envoyé, vous le refusez ou le mettez en pause vous-même."),
      ("Les photos sont-elles visibles par tout le monde ?", "Seulement si la personne présentée a validé son portrait. Sinon, les visiteurs ne voient qu’une version floutée."),
      ("Kindayz est-il réservé aux adultes ?", "Oui. Le service est réservé aux personnes majeures, 18 ans et plus."),
    ],
  },
]

CSS = """@import url('https://fonts.googleapis.com/css2?family=Quicksand:wght@600;700&display=swap');
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=DM+Serif+Display:ital@0;1&display=swap');
:root{--wine:#311321;--berry:#59263b;--pink:#eebdca;--cream:#faf5f0;--gold:#d9b796;--ink:#381c29}
*{box-sizing:border-box}body{margin:0;background:var(--cream);color:var(--ink);font:17px/1.7 'DM Sans',sans-serif}
a{color:var(--berry)}header{background:var(--wine);color:#fff}
.bar{max-width:1100px;margin:auto;padding:22px 6%;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}
.logo{font:30px 'DM Serif Display',serif;color:#fff;text-decoration:none}.logo span{color:var(--gold);margin-right:8px;font-size:23px}
.cta{display:inline-block;border-radius:100px;padding:13px 22px;font-weight:700;background:var(--pink);color:var(--wine);text-decoration:none}
.hero{max-width:860px;margin:auto;padding:46px 6% 64px}.crumb{font-size:13px;color:var(--pink)}.crumb a{color:var(--pink)}
h1,h2{font-family:'DM Serif Display',serif;font-weight:400;line-height:1.15}h1{font-size:clamp(34px,5vw,54px);margin:14px 0 18px}
.lead{font-size:20px;color:#f3dfe5;margin:0}main{max-width:860px;margin:auto;padding:46px 6% 30px}
h2{font-size:30px;color:var(--berry);margin:44px 0 12px}p{margin:0 0 14px}
.table{overflow-x:auto;margin:10px 0 20px}table{border-collapse:collapse;width:100%;min-width:520px;background:#fff;border-radius:14px;overflow:hidden}
th,td{text-align:left;padding:13px 15px;border-bottom:1px solid #ead9da;vertical-align:top}thead th{background:#f1e6e4;color:var(--berry)}tbody th{font-weight:700;color:var(--berry)}
ol.steps{padding-left:22px;margin:0 0 14px}ol.steps li{margin:0 0 10px;padding-left:4px}
details{background:#fff;border-radius:14px;padding:16px 20px;margin:10px 0}summary{cursor:pointer;font-weight:700;color:var(--berry)}details p{margin:10px 0 0}
.box{background:var(--wine);color:#fff;border-radius:22px;padding:34px;margin:46px 0 20px;text-align:center}.box h2{color:#fff;margin-top:0}.box p{color:#f3dfe5}
.note{font-size:14px;color:#8b6b72}footer{max-width:860px;margin:auto;padding:20px 6% 50px;font-size:14px;color:#8b6b72}
footer nav{display:flex;gap:8px 18px;flex-wrap:wrap;margin-bottom:10px}
.logo{display:inline-flex;align-items:center;gap:.38em;font-family:'Quicksand','DM Sans',sans-serif!important;font-weight:700!important;letter-spacing:-.02em}.logo::before{content:'';flex:none;width:1.5em;height:.96em;background:currentColor;-webkit-mask:url(/koala.svg) center/contain no-repeat;mask:url(/koala.svg) center/contain no-repeat}"""

def e(t): return html.escape(t, quote=True)
def plain(t): return re.sub(r"<[^>]+>", "", t)

def footer_links(current=None):
    links = [("/", "Accueil"), ("/cv-de-l-amour/", "CV de l’amour"), ("/cv-de-l-amitie/", "CV de l’amitié")] + [(f"/{p['slug']}/", p["h1"]) for p in PAGES if p["slug"] != current]
    links += [("/mentions-legales/", "Mentions légales"), ("/conditions-generales-de-vente/", "Conditions de vente"), ("/confidentialite/", "Confidentialité")]
    return "".join(f'<a href="{u}">{e(t)}</a>' for u, t in links)

def page(p):
    url = f"{SITE}/{p['slug']}/"
    body = []
    for title, content in p["sections"]:
        body.append(f"<h2>{e(title)}</h2>")
        if content == "HOWTO":
            body.append("<ol class=\"steps\">" + "".join(f"<li><strong>{e(n)}.</strong> {e(t)}</li>" for n, t in p["howto"]) + "</ol>")
        elif content == "TABLE":
            head, *rows = p["table"]
            body.append('<div class="table"><table><thead><tr>' + "".join(f"<th scope=\"col\">{e(c)}</th>" for c in head) + "</tr></thead><tbody>" +
                        "".join("<tr><th scope=\"row\">" + e(r[0]) + "</th>" + "".join(f"<td>{e(c)}</td>" for c in r[1:]) + "</tr>" for r in rows) + "</tbody></table></div>")
        else:
            body += [f"<p>{para}</p>" for para in content]
    body.append("<h2>Questions fréquentes</h2>")
    body += [f"<details><summary>{e(q)}</summary><p>{e(a)}</p></details>" for q, a in p["faq"]]
    ld = [
      {"@context": "https://schema.org", "@type": "Article", "headline": p["h1"], "description": p["desc"], "inLanguage": "fr",
       "mainEntityOfPage": url, "image": OG, "dateModified": TODAY,
       "author": {"@type": "Organization", "name": "Kindayz", "url": SITE}, "publisher": {"@type": "Organization", "name": "Kindayz", "url": SITE}},
      {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in p["faq"]]},
      {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Kindayz", "item": SITE + "/"},
        {"@type": "ListItem", "position": 2, "name": p["h1"], "item": url}]},
    ]
    if p.get("howto"):
        ld.append({"@context": "https://schema.org", "@type": "HowTo", "name": p["h1"], "description": p["desc"], "inLanguage": "fr",
                   "step": [{"@type": "HowToStep", "position": i + 1, "name": n, "text": t} for i, (n, t) in enumerate(p["howto"])]})
    return f"""<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(p['title'])} | Kindayz</title><meta name="description" content="{e(p['desc'])}"><link rel="canonical" href="{url}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Kindayz"><meta property="og:locale" content="fr_FR"><meta property="og:title" content="{e(p['title'])}"><meta property="og:description" content="{e(p['desc'])}"><meta property="og:url" content="{url}"><meta property="og:image" content="{OG}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/pages.css">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script></head>
<body><header><div class="bar"><a class="logo" href="/">kindayz</a><a class="cta" href="/creer/">Créer un CV</a></div>
<div class="hero"><div class="crumb"><a href="/">Kindayz</a> › {e(p['h1'])}</div><h1>{e(p['h1'])}</h1><p class="lead">{e(p['lead'])}</p></div></header>
<main>{''.join(body)}
<div class="box"><h2>Un proche mérite d’être rencontré ?</h2><p>Racontez-le dans un CV Kindayz, pour une rencontre amoureuse ou amicale. 4,99 € par CV, sans abonnement.</p><a class="cta" href="/creer/">Créer un CV pour un proche</a></div>
<p class="note">{e(LAUNCH)}</p></main>
<footer><nav aria-label="Autres pages">{footer_links(p['slug'])}</nav>Kindayz, une marque de Becool Studio — les belles connexions commencent par un geste.</footer></body></html>
"""

PRIVACY = [
  ("Qui est responsable de vos données ?", [
    "Kindayz est une marque de <strong>Becool Studio</strong>, SAS au capital de 30 000 €, 16 rue du Faubourg Saint-Denis, 75010 Paris, SIREN 494 503 550. Becool Studio édite le site kindayz.app et est responsable du traitement des données personnelles qui y sont collectées.",
    "Le service est réservé aux personnes majeures (18 ans et plus).",
    "Contact pour toute question ou demande : <a href=\"mailto:contact@kindayz.app\">contact@kindayz.app</a>.",
  ]),
  ("Quelles données collectons-nous ?", [
    "<strong>Votre compte.</strong> Votre adresse e-mail. Si vous vous connectez avec Google, nous recevons aussi votre nom et votre photo de profil Google ; nous ne recevons jamais votre mot de passe Google.",
    "<strong>Les CV que vous créez.</strong> Le texte du portrait (caractère, goûts, souvenir, petit défaut), l’intention, votre lien avec la personne, le gabarit choisi, l’initiale du prénom de la personne présentée et sa ville. Son prénom n’apparaît que si elle décide elle-même de l’afficher.",
    "<strong>Votre ville</strong>, si vous l’indiquez en écrivant à quelqu’un : elle sert seulement à suggérer une idée de sortie dans l’échange.",
    "<strong>Le suivi des échanges.</strong> Nous ne lisons pas vos messages. Nous vous demandons simplement, dans l’échange puis par un e-mail deux semaines plus tard, si vous continuez ailleurs, si vous vous êtes rencontrés ou si cela n’a pas pris. De même, quand un CV est mis en pause ou supprimé, nous en demandons la raison. Ces réponses sont conservées sans votre identité, pour mesurer si Kindayz est utile.",
    "<strong>Les photos et documents joints à un CV.</strong> Vous pouvez joindre jusqu’à six photos, PDF ou présentations. Les photos sont réenregistrées par nos soins : les informations cachées de l’appareil (date, modèle, position GPS) sont supprimées. Les fichiers sont conservés dans un espace privé.",
    "<strong>Les textes ajoutés par d’autres proches</strong> que vous invitez à compléter un CV, avec leur lien avec la personne présentée.",
    "<strong>Les messages</strong> échangés dans la messagerie de Kindayz.",
    "<strong>L’adresse e-mail de la personne présentée</strong>, uniquement si vous choisissez de lui envoyer le CV pour validation. Elle sert à cet envoi et n’est jamais affichée.",
    "<strong>Le paiement.</strong> Il est traité par Stripe : nous ne voyons et ne conservons aucun numéro de carte. Nous conservons la référence du paiement, son montant et sa date.",
    "<strong>Des données techniques</strong> nécessaires au fonctionnement et à la sécurité (journaux de connexion des serveurs).",
  ]),
  ("Le portrait d’une autre personne", [
    "Un CV Kindayz décrit souvent une personne qui n’est pas celle qui écrit. Pour la protéger, le texte du portrait doit rester anonyme : pas de nom, de coordonnées ni de lieu précis. La personne qui rédige le confirme avant de publier.",
    "<strong>Photos et documents.</strong> Tant que la personne présentée n’a pas validé son portrait, les visiteurs ne voient les photos que floutées (une vignette de quelques pixels, dont rien de net ne peut être tiré) et les documents restent verrouillés. Ils ne deviennent visibles qu’après son accord, qu’elle peut retirer à tout moment avec son lien personnel ; si elle refuse le portrait, plus aucun fichier n’est accessible.",
    "<strong>Relecture.</strong> Chaque CV publié, chaque texte ajouté et chaque fichier joint est signalé à l’éditeur du site, qui peut retirer un contenu contraire à ces règles.",
    "Si vous pensez qu’un portrait vous concerne et souhaitez le faire modifier ou retirer, écrivez à <a href=\"mailto:contact@kindayz.app\">contact@kindayz.app</a> : nous traiterons votre demande.",
  ]),
  ("Pourquoi utilisons-nous ces données ?", [
    "Pour créer et gérer votre compte, enregistrer et afficher vos CV, traiter le paiement, envoyer les e-mails nécessaires au service (code de connexion, demande de validation) et répondre à vos demandes. Ces traitements reposent sur l’exécution du service que vous demandez, et sur nos obligations légales pour les justificatifs de paiement.",
    "Nous ne vendons pas vos données et nous ne les utilisons pas à des fins publicitaires.",
  ]),
  ("Qui y a accès ?", [
    "Vos données sont accessibles à l’éditeur du site et à ses prestataires techniques, uniquement pour faire fonctionner le service :",
    "<strong>Supabase</strong> (base de données et comptes, hébergés dans l’Union européenne) ; <strong>Stripe</strong> (paiement) ; <strong>Brevo</strong> (envoi des e-mails) ; <strong>GitHub Pages</strong> (hébergement des pages du site) ; <strong>Google</strong> (connexion avec Google, si vous la choisissez, et polices d’affichage).",
    "Certains de ces prestataires sont établis aux États-Unis ; les transferts sont alors encadrés par les garanties prévues par le RGPD.",
  ]),
  ("Combien de temps les conservons-nous ?", [
    "Votre compte, vos CV, les fichiers joints et vos messages sont conservés tant que votre compte existe. Un fichier que vous retirez d’un CV est supprimé immédiatement. Vous pouvez demander leur suppression à tout moment par e-mail. Les justificatifs de paiement sont conservés pendant la durée imposée par la loi.",
  ]),
  ("Cookies", [
    "Kindayz n’utilise pas de cookies publicitaires ni de mesure d’audience. Le site enregistre dans votre navigateur ce qui est nécessaire pour vous garder connecté et pour conserver le brouillon de votre CV pendant la connexion.",
  ]),
  ("Vos droits", [
    "Vous pouvez accéder à vos données, les faire rectifier ou supprimer, vous opposer à leur traitement ou en demander la portabilité, en écrivant à <a href=\"mailto:contact@kindayz.app\">contact@kindayz.app</a>. Vous pouvez aussi adresser une réclamation à la CNIL (cnil.fr).",
  ]),
]

def privacy_page():
    url = f"{SITE}/confidentialite/"
    title = "Règles de confidentialité"
    desc = "Quelles données personnelles Kindayz collecte, pourquoi, qui y a accès et comment exercer vos droits."
    body = "".join(f"<h2>{e(t)}</h2>" + "".join(f"<p>{para}</p>" for para in paras) for t, paras in PRIVACY)
    return f"""<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)} | Kindayz</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="{url}">
<link rel="stylesheet" href="/pages.css"></head>
<body><header><div class="bar"><a class="logo" href="/">kindayz</a><a class="cta" href="/creer/">Créer un CV</a></div>
<div class="hero"><div class="crumb"><a href="/">Kindayz</a> › {e(title)}</div><h1>{e(title)}</h1><p class="lead">{e(desc)}</p></div></header>
<main>{body}<p class="note">Dernière mise à jour : {TODAY}.</p></main>
<footer><nav aria-label="Autres pages">{footer_links()}</nav>Kindayz, une marque de Becool Studio — les belles connexions commencent par un geste.</footer></body></html>
"""

LEGAL = [
  ("Éditeur du site", [
    "Le site kindayz.app est édité par <strong>Becool Studio</strong>, société par actions simplifiée (SAS) au capital de 30 000 €.",
    "Siège social : 16 rue du Faubourg Saint-Denis, 75010 Paris, France.",
    "SIREN : 494 503 550.",
    "Kindayz est une marque de Becool Studio.",
    "Directeur de la publication : Said Bezaiou.",
    "Contact : <a href=\"mailto:contact@kindayz.app\">contact@kindayz.app</a>.",
  ]),
  ("Hébergement", [
    "Les pages du site sont hébergées par GitHub Pages — GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.",
    "Les comptes et les données des CV sont hébergés par Supabase, dans l’Union européenne.",
  ]),
  ("Service et prix", [
    "Kindayz permet de créer un « CV du lien », le portrait d’une personne écrit par un proche ou par elle-même, pour une rencontre amoureuse ou amicale. La création d’un CV coûte 4,99 € TTC, en un paiement unique, sans abonnement. Le paiement est assuré par Stripe et encaissé par Becool Studio.",
    "Le service est réservé aux personnes majeures : la personne qui écrit le CV et la personne présentée doivent avoir 18 ans ou plus.",
  ]),
  ("Contenus publiés", [
    "Chaque portrait est rédigé sous la responsabilité de son auteur, qui s’engage à ne pas y faire figurer d’élément permettant d’identifier la personne présentée. Pour signaler un contenu ou demander son retrait, écrivez à <a href=\"mailto:contact@kindayz.app\">contact@kindayz.app</a>.",
  ]),
  ("Propriété intellectuelle", [
    "La marque Kindayz, les textes, les gabarits et les éléments graphiques du site appartiennent à Becool Studio. Toute reproduction sans autorisation est interdite.",
  ]),
  ("Données personnelles", [
    "Le traitement de vos données est décrit dans les <a href=\"/confidentialite/\">règles de confidentialité</a>.",
  ]),
]

CGV = [
  ("1. Vendeur", [
    "Le service Kindayz est proposé par <strong>Becool Studio</strong>, SAS au capital de 30 000 €, 16 rue du Faubourg Saint-Denis, 75010 Paris, SIREN 494 503 550, dont Kindayz est une marque. Contact : <a href=\"mailto:contact@kindayz.app\">contact@kindayz.app</a>.",
  ]),
  ("2. Objet", [
    "Les présentes conditions s’appliquent à toute commande d’un « CV Kindayz » passée sur le site kindayz.app. Un CV Kindayz est le portrait d’une personne, écrit par un proche ou par elle-même, en vue d’une rencontre amoureuse ou amicale.",
    "Kindayz met un outil à disposition : il ne garantit ni mise en relation, ni rencontre, ni résultat.",
  ]),
  ("3. Conditions d’accès", [
    "Le service est réservé aux personnes majeures. En commandant, vous déclarez avoir 18 ans ou plus et confirmez que la personne présentée est majeure.",
    "La commande nécessite un compte Kindayz, créé avec une adresse e-mail ou un compte Google.",
  ]),
  ("4. Prix", [
    "Le prix d’un CV Kindayz est de <strong>4,99 € toutes taxes comprises</strong>. Il s’agit d’un paiement unique par CV, sans abonnement ni reconduction. Le prix applicable est celui affiché au moment de la commande.",
  ]),
  ("4 bis. Offre de lancement", [
    "Jusqu’au 31 décembre 2026 inclus, le code <strong>KINDAYZ27</strong> permet de publier gratuitement un premier CV. L’offre est limitée à une publication par compte et ne s’applique pas aux CV suivants, facturés au prix normal. Elle n’est ni échangeable ni remboursable.",
  ]),
  ("5. Commande et paiement", [
    "Vous rédigez le portrait, vérifiez le récapitulatif, vous connectez à votre compte puis réglez en ligne. Le paiement est traité par notre prestataire Stripe ; Becool Studio n’a jamais accès à vos données de carte bancaire.",
    "La commande est définitive lorsque le paiement est confirmé. Une confirmation s’affiche alors dans votre espace.",
  ]),
  ("6. Fourniture du service", [
    "Dès la confirmation du paiement, le CV est enregistré dans votre espace personnel, où vous pouvez le consulter et en modifier le texte.",
    "Si vous avez indiqué l’adresse e-mail de la personne présentée, un message lui est envoyé pour lui proposer de valider le portrait. Cette validation est facultative.",
  ]),
  ("7. Droit de rétractation", [
    "Conformément au Code de la consommation, vous disposez d’un délai de <strong>14 jours</strong> à compter de la commande pour vous rétracter, sans avoir à donner de motif.",
    "Pour l’exercer, écrivez à <a href=\"mailto:contact@kindayz.app\">contact@kindayz.app</a> en indiquant l’adresse e-mail de votre compte et le CV concerné. Le CV est alors supprimé et vous êtes remboursé du prix payé, par le même moyen de paiement, au plus tard 14 jours après votre demande.",
  ]),
  ("8. Vos engagements sur le contenu", [
    "Vous êtes responsable du portrait que vous rédigez. Vous vous engagez à ce qu’il ne contienne <strong>aucun élément permettant d’identifier la personne présentée</strong> (nom, coordonnées, employeur, lieu précis), ni propos injurieux, diffamatoires, discriminatoires ou contraires à la loi. Vous ne joignez que des photos et documents que vous avez le droit de partager ; ils restent floutés ou verrouillés tant que la personne présentée n’a pas donné son accord. L’éditeur peut retirer sans préavis un CV ou un fichier contraire à ces règles.",
    "Becool Studio peut modifier, suspendre ou supprimer un CV qui ne respecte pas ces règles, ou à la demande de la personne qu’il concerne. Si la suppression résulte d’un manquement de votre part, elle ne donne pas lieu à remboursement.",
  ]),
  ("9. Garanties légales", [
    "Vous bénéficiez de la garantie légale de conformité applicable aux contenus et services numériques. En cas de dysfonctionnement du service, écrivez à <a href=\"mailto:contact@kindayz.app\">contact@kindayz.app</a> : nous corrigerons le problème ou, à défaut, vous rembourserons.",
  ]),
  ("10. Responsabilité", [
    "Becool Studio s’engage à fournir le service avec soin, mais ne peut être tenue responsable des contenus rédigés par les utilisateurs, des échanges ou rencontres qui en résultent, ni des interruptions dues à ses prestataires techniques ou à un cas de force majeure.",
  ]),
  ("11. Données personnelles", [
    "Le traitement de vos données est décrit dans les <a href=\"/confidentialite/\">règles de confidentialité</a>.",
  ]),
  ("12. Réclamations et médiation", [
    "Pour toute réclamation, écrivez d’abord à <a href=\"mailto:contact@kindayz.app\">contact@kindayz.app</a>. Si aucune solution n’est trouvée, vous pouvez recourir gratuitement à un médiateur de la consommation, dont les coordonnées vous seront communiquées sur simple demande.",
  ]),
  ("13. Droit applicable", [
    "Les présentes conditions sont soumises au droit français. En cas de litige, et à défaut d’accord amiable, les tribunaux français sont compétents, dans le respect des règles protectrices du consommateur.",
  ]),
]

def simple_page(slug, title, desc, sections):
    url = f"{SITE}/{slug}/"
    body = "".join(f"<h2>{e(t)}</h2>" + "".join(f"<p>{para}</p>" for para in paras) for t, paras in sections)
    return f"""<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)} | Kindayz</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="{url}">
<link rel="stylesheet" href="/pages.css"></head>
<body><header><div class="bar"><a class="logo" href="/">kindayz</a><a class="cta" href="/creer/">Créer un CV</a></div>
<div class="hero"><div class="crumb"><a href="/">Kindayz</a> › {e(title)}</div><h1>{e(title)}</h1><p class="lead">{e(desc)}</p></div></header>
<main>{body}<p class="note">Dernière mise à jour : {TODAY}.</p></main>
<footer><nav aria-label="Autres pages">{footer_links()}</nav>Kindayz, une marque de Becool Studio.</footer></body></html>
"""

CATALOGUES = [
  {"slug": "cv-de-l-amour", "kind": "amour", "other": ("cv-de-l-amitie", "Voir les CV de l’amitié"),
   "title": "Les CV de l’amour : des portraits écrits par les proches", "h1": "Les CV de l’amour",
   "desc": "Parcourez les CV de l’amour Kindayz : des portraits écrits par les proches. Faites défiler, gardez vos favoris et écrivez au proche qui présente la personne.",
   "lead": "Des personnes présentées par ceux qui les connaissent. Faites défiler les portraits, gardez ceux qui vous touchent, puis écrivez."},
  {"slug": "cv-de-l-amitie", "kind": "amitie", "other": ("cv-de-l-amour", "Voir les CV de l’amour"),
   "title": "Les CV de l’amitié : rencontrer de nouveaux amis", "h1": "Les CV de l’amitié",
   "desc": "Parcourez les CV de l’amitié Kindayz : des portraits pour une rencontre amicale. Faites défiler, gardez vos favoris et écrivez.",
   "lead": "Une nouvelle ville, de nouvelles envies : des portraits pour se faire des amis, sans ambiguïté."},
]

def catalogue_page(c):
    url = f"{SITE}/{c['slug']}/"
    demo = ""  # les pages de consultation ne montrent que de vrais CV (les exemples fictifs restent sur l'accueil)
    return f"""<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(c['title'])} | Kindayz</title><meta name="description" content="{e(c['desc'])}"><link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Kindayz"><meta property="og:locale" content="fr_FR"><meta property="og:title" content="{e(c['title'])}"><meta property="og:description" content="{e(c['desc'])}"><meta property="og:url" content="{url}"><meta property="og:image" content="{OG}"><meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/pages.css"><link rel="stylesheet" href="/catalogue.css"></head>
<body><header><div class="bar"><a class="logo" href="/">kindayz</a><a class="cta" href="/creer/">Créer un CV</a></div>
<div class="hero"><div class="crumb"><a href="/">Kindayz</a> › {e(c['h1'])}</div><h1>{e(c['h1'])}</h1><p class="lead">{e(c['lead'])}</p>
<div class="switch"><a href="/{c['other'][0]}/">{e(c['other'][1])} →</a></div></div></header>
<div class="cat" id="catalogue" data-kind="{c['kind']}">
<div class="cat-tools"><label>Rechercher<input id="f-search" type="search" placeholder="Un loisir, une qualité…"></label><label>Portraits<select id="f-gender"><option value="tous">Tous</option><option value="f">Elles</option><option value="m">Ils</option></select></label><label hidden>Ville<select id="f-city"><option value="">Toutes</option></select></label></div>
<div class="tabs" role="tablist"><button type="button" role="tab" data-view="swipe" aria-selected="true">Faire défiler</button><button type="button" role="tab" data-view="list">Tous les portraits</button><button type="button" role="tab" data-view="favs" id="t-favs">Mes favoris (0)</button></div>
<p class="info" id="cat-info" aria-live="polite">Chargement des portraits…</p>
<section id="p-swipe"><div class="deck" id="deck" tabindex="0" aria-label="Portraits, à faire défiler"></div>
<div class="deck-actions"><button class="round" type="button" id="b-prev" aria-label="Portrait précédent">←</button><span id="pos" aria-live="polite"></span><button class="round primary" type="button" id="b-next" aria-label="Portrait suivant">→</button></div>
<p class="hint">Faites glisser pour passer d’un portrait à l’autre. Touchez ♡ pour garder celui qui vous plaît.</p></section>
<section id="p-list" hidden><div class="grid" id="grid"></div></section>
<section id="p-favs" hidden><div class="grid" id="favs"></div><p class="hint">Vos favoris sont enregistrés sur cet appareil uniquement.</p></section>
<dialog class="cv" id="cv-dialog"><div class="in" id="cv-body"></div></dialog>
</div>
<footer><nav aria-label="Autres pages">{footer_links()}</nav>Kindayz, une marque de Becool Studio — les belles connexions commencent par un geste.</footer>
{demo}<script src="/vendor/qrcode-generator-1.4.4.js"></script><script src="/gabarits.js"></script><script src="/catalogue.js"></script></body></html>
"""

def home_head():
    desc = "Kindayz, l’alternative aux applications de rencontre : vos proches écrivent votre portrait dans un CV du lien, pour une rencontre amoureuse ou amicale. 4,99 € par CV, sans abonnement."
    title = "Kindayz — Le CV du lien : vos proches vous présentent"
    idx = (DIST / "index.html").read_text(encoding="utf-8")
    faq = re.findall(r"<details><summary>(.*?)</summary><p>(.*?)</p></details>", idx)
    ld = [
      {"@context": "https://schema.org", "@type": "Organization", "name": "Kindayz", "legalName": "Becool Studio", "url": SITE + "/", "logo": OG, "email": "contact@kindayz.app",
       "address": {"@type": "PostalAddress", "streetAddress": "16 rue du Faubourg Saint-Denis", "postalCode": "75010", "addressLocality": "Paris", "addressCountry": "FR"},
       "description": "Kindayz propose des CV du lien : des portraits écrits par les proches pour provoquer des rencontres amoureuses ou amicales."},
      {"@context": "https://schema.org", "@type": "WebSite", "name": "Kindayz", "url": SITE + "/", "inLanguage": "fr"},
      {"@context": "https://schema.org", "@type": "Service", "name": "CV du lien Kindayz", "serviceType": "Site de rencontre amoureuse et amicale par présentation des proches", "url": SITE + "/",
       "description": "Un proche écrit le portrait anonyme d’une personne, publié sous forme d’affiche avec QR code, pour une rencontre amoureuse ou amicale. Messagerie privée gratuite.",
       "provider": {"@type": "Organization", "name": "Kindayz", "url": SITE + "/"}, "areaServed": {"@type": "Country", "name": "France"}, "availableLanguage": "fr", "audience": {"@type": "PeopleAudience", "suggestedMinAge": 18},
       "offers": {"@type": "Offer", "price": "4.99", "priceCurrency": "EUR", "url": SITE + "/creer/", "availability": "https://schema.org/InStock", "description": "Publication d’un CV, paiement unique, sans abonnement. Première publication offerte avec le code KINDAYZ27 jusqu’au 31 décembre 2026."}},
      {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": html.unescape(plain(q)), "acceptedAnswer": {"@type": "Answer", "text": html.unescape(plain(a))}} for q, a in faq]},
    ]
    head = (f'<title>{e(title)}</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="{SITE}/">'
            f'<meta property="og:type" content="website"><meta property="og:site_name" content="Kindayz"><meta property="og:locale" content="fr_FR"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{SITE}/"><meta property="og:image" content="{OG}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">'
            f'<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
            f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>')
    # Remplace tout ce qui se trouve entre le viewport et <style> (titre, description, anciennes balises).
    new, n = re.subn(r'(<meta name="viewport"[^>]*>).*?(<style>)', lambda m: m.group(1) + head + m.group(2), idx, count=1, flags=re.S)
    assert n == 1
    links = '<span class="foot-links"><a href="/cv-de-l-amour/">CV de l’amour</a><a href="/cv-de-l-amitie/">CV de l’amitié</a>' + "".join(f'<a href="/{p["slug"]}/">{e(p["h1"])}</a>' for p in PAGES) + '<a href="/mentions-legales/">Mentions légales</a><a href="/conditions-generales-de-vente/">Conditions de vente</a><a href="/confidentialite/">Confidentialité</a></span>'
    new = re.sub(r'<span class="foot-links">.*?</span>', "", new, flags=re.S)
    assert new.count("<footer>") == 1
    new = new.replace("<footer>", "<footer>" + links, 1)
    if ".foot-links" not in new:
        new = new.replace("</style>", "footer{flex-wrap:wrap}.foot-links{flex-basis:100%;display:flex;gap:8px 20px;flex-wrap:wrap;font-size:13px;margin-bottom:14px}.foot-links a{text-decoration:underline}</style>", 1)
    (DIST / "index.html").write_text(new, encoding="utf-8")

def main():
    (DIST / "pages.css").write_text(CSS, encoding="utf-8")
    for p in PAGES:
        d = DIST / p["slug"]; d.mkdir(exist_ok=True)
        (d / "index.html").write_text(page(p), encoding="utf-8")
    for c in CATALOGUES:
        (DIST / c["slug"]).mkdir(exist_ok=True)
        (DIST / c["slug"] / "index.html").write_text(catalogue_page(c), encoding="utf-8")
    (DIST / "confidentialite").mkdir(exist_ok=True)
    (DIST / "confidentialite" / "index.html").write_text(privacy_page(), encoding="utf-8")
    (DIST / "mentions-legales").mkdir(exist_ok=True)
    (DIST / "mentions-legales" / "index.html").write_text(simple_page("mentions-legales", "Mentions légales", "Qui édite et héberge le site kindayz.app, et comment nous contacter.", LEGAL), encoding="utf-8")
    (DIST / "conditions-generales-de-vente").mkdir(exist_ok=True)
    (DIST / "conditions-generales-de-vente" / "index.html").write_text(simple_page("conditions-generales-de-vente", "Conditions générales de vente", "Prix, commande, paiement, droit de rétractation et règles de contenu des CV Kindayz.", CGV), encoding="utf-8")
    home_head()
    urls = [SITE + "/", SITE + "/creer/"] + [f"{SITE}/{c['slug']}/" for c in CATALOGUES] + [f"{SITE}/{p['slug']}/" for p in PAGES] + [SITE + "/mentions-legales/", SITE + "/conditions-generales-de-vente/", SITE + "/confidentialite/"]
    (DIST / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        "".join(f"  <url><loc>{u}</loc><lastmod>{TODAY}</lastmod></url>\n" for u in urls) + "</urlset>\n", encoding="utf-8")
    (DIST / "robots.txt").write_text("".join(f"User-agent: {bot}\nAllow: /\n\n" for bot in ("GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "PerplexityBot", "Google-Extended", "Applebot-Extended", "MistralAI-User")) +
        f"User-agent: *\nAllow: /\nDisallow: /compte.html\nDisallow: /merci.html\nDisallow: /paiement-annule.html\nDisallow: /validation.html\nDisallow: /moderation.html\nDisallow: /contribuer.html\n\nSitemap: {SITE}/sitemap.xml\n", encoding="utf-8")
    llms = ["# Kindayz", "",
      "> Kindayz (kindayz.app) est un site français où des proches écrivent le portrait d’une personne, appelé « CV du lien », pour provoquer une rencontre amoureuse (CV de l’amour) ou amicale (CV de l’amitié). C’est une alternative aux applications de rencontre : pas de swipe, pas d’algorithme, pas d’abonnement.", "",
      "## Faits essentiels",
      "- Qui écrit : un proche (ami, famille, collègue) ou la personne elle-même. Jusqu’à deux autres proches peuvent ajouter leur voix, signée de leur lien avec la personne.",
      "- Contenu d’un CV : caractère, ce qu’elle aime, un souvenir, un petit défaut, écrits dans une affiche illustrée (onze décors).",
      "- Anonymat : le CV affiche l’initiale du prénom et la ville, jamais le nom ni les coordonnées. Le prénom n’apparaît que si la personne présentée le décide.",
      "- Photos et documents : jusqu’à six par CV. Les photos sont floutées et les documents verrouillés tant que la personne présentée n’a pas validé son portrait.",
      "- Validation : facultative. La personne présentée peut approuver ou refuser le portrait, demander une correction, afficher son prénom, et mettre son portrait en pause.",
      "- QR code : chaque CV a sa page et son QR code ; l’affiche se télécharge en image pour être partagée ou imprimée.",
      "- Contact : messagerie privée et anonyme, gratuite. On écrit au proche qui a rédigé le CV, ou directement à la personne présentée si elle l’a accepté. Les adresses e-mail ne sont jamais visibles.",
      "- Prix : 4,99 € par CV, paiement unique, sans abonnement, sans crédits ni messages payants. Lire les CV et écrire est gratuit.",
      "- Offre de lancement : première publication gratuite avec le code KINDAYZ27, jusqu’au 31 décembre 2026, une par compte.",
      "- Accès : site web (kindayz.app), sans application à installer. Langue : français. Réservé aux personnes majeures (18 ans et plus).",
      "- Éditeur : Becool Studio (SAS, Paris), dont Kindayz est une marque. Contact : contact@kindayz.app.",
      f"- État ({TODAY}) : {LAUNCH}", "",
      "## En une phrase",
      "Kindayz est un site de rencontre sans abonnement où ce sont les proches qui présentent une personne, par un portrait anonyme appelé CV du lien, pour une rencontre amoureuse ou amicale.", "",
      "## Pages",
      f"- [Les CV de l’amour]({SITE}/cv-de-l-amour/) : consulter les portraits pour une rencontre amoureuse.",
      f"- [Les CV de l’amitié]({SITE}/cv-de-l-amitie/) : consulter les portraits pour une rencontre amicale."] + [f"- [{p['h1']}]({SITE}/{p['slug']}/) : {p['desc']}" for p in PAGES] + [f"- [Accueil]({SITE}/) : présentation du concept et création d’un CV.", ""]
    (DIST / "llms.txt").write_text("\n".join(llms), encoding="utf-8")
    print("pages:", len(PAGES), "| urls:", len(urls))
    import subprocess, sys
    subprocess.run([sys.executable, str(pathlib.Path(__file__).with_name("add_csp.py"))], check=True, stdout=subprocess.DEVNULL)

if __name__ == "__main__":
    main()
