import type { Market } from "./types"

export const market: Market = {
  copy: {
    key: "fr",
    path: "/fr",
    lang: "fr-FR",
    hreflang: "fr-FR",
    country: "France",
    title: "Un agent IA pour tout votre marketing | Agent Winnie",
    description:
      "Agent Winnie est un agent IA qui gère votre marketing : fiche Google, articles, avis, SEO et recommandations par ChatGPT. Réseaux sociaux et e-mails avec Pro, pubs avec Growth (accès anticipé).",
    h1a: "Tout votre marketing,",
    h1b: "confié à un agent IA.",
    sub: "Pas de facture d’agence, pas de soirées passées à publier. J’écris vos contenus, je réponds à vos avis, je prépare votre site pour Google et ChatGPT, et je vous envoie une courte liste à valider. Vous gardez votre temps pour votre métier.",
    cta: "Commencer",
    guarantee: ["Si l’IA vous cite dans moins d’1 réponse sur 10 après 90 jours,", "le mois suivant est pour nous."],
    fine: "La première vérification est gratuite. Sans carte bancaire. Sans engagement.",
    arrows: ["c’est en direct, essayez", "les vraies réponses en 60 s"],
    greet: {
      work: { title: "Ce que je fais pour vous, chaque semaine", steps: ["Rédiger les publications de votre fiche Google et vos articles, avec votre ton", "Préparer les réponses à vos avis", "Améliorer votre site pour que Google et l’IA le comprennent", "Vérifier ce que ChatGPT, Gemini, Claude et Perplexity disent de vous", "Vous envoyer un court point hebdo : ce qui est fait, ce qui attend votre accord"] },
      startHere: "Commencez ici",
      lines: [
        "Bonjour, je suis Agent Winnie, un agent IA.",
        "Je gère le marketing des petites entreprises, pour que vous n’ayez plus à le faire.",
      ],
      ask: "Quelle est l’adresse de votre site ?",
      hint: "Rien à installer, pas de carte bancaire. Juste votre site. J’interroge les IA en français ; le rapport est en anglais pour l’instant.",
      idleHint:
        "Tapez l’adresse de votre site et appuyez sur Entrée. Je commence par vérifier en direct, en français, ce que Google et les IA disent de vous, en 60 secondes environ. Le rapport est rédigé en anglais pour l’instant.",
    },
    pillarsTitle: "Votre marketing, fait pour vous",
    pillars: [
      {
        title: "Je vous rends visible chaque semaine",
        body: "Publications sur votre fiche Google, articles de blog et réponses aux avis, écrits avec votre ton. Vos clients voient une entreprise active, qui travaille.",
      },
      {
        title: "Je vous fais trouver sur Google et par l’IA",
        body: "Je corrige votre site, vos données structurées et vos informations pour que Google, ChatGPT, Gemini, Claude et Perplexity puissent vous citer. Chaque semaine, je vérifie qui est cité à votre place (« un bon dentiste dans le 15e », « un plombier dispo ce soir à Villeurbanne »).",
      },
      {
        title: "Réseaux sociaux et e-mails avec Pro. Pubs avec Growth",
        body: "Starter vous fait trouver par l’IA. Dès la formule Pro, j’écris aussi vos publications sur votre fiche Google, vos réponses aux avis et vos posts pour les réseaux sociaux, avec des visuels à votre image, prêts à publier d’un geste, et j’envoie des e-mails qui font revenir vos anciens clients. Avec la formule Growth (accès anticipé), je gère en plus vos pubs Google et Meta, dès leur ouverture.",
      },
    ],
    whereTitle: "Où vos clients et l’IA se renseignent sur vous en France",
    whereIntro:
      "Avant d’appeler, on regarde ce que d’autres sites disent de vous. L’IA fait pareil. En France, voici ce qui pèse le plus, et je le tiens à jour :",
    where: [
      { name: "Fiche d’établissement Google", why: "Activité, horaires, photos et avis : c’est souvent la première source que l’IA recoupe." },
      { name: "PagesJaunes", why: "L’annuaire de référence des pros en France, que l’IA consulte pour vérifier vos coordonnées." },
      { name: "Doctolib, Planity, Trustpilot, Avis Vérifiés", why: "Selon votre métier, les plateformes de rendez-vous et d’avis qui confirment que vous existez et que vos clients sont satisfaits." },
      { name: "Votre propre site", why: "Des pages claires par prestation et par ville, et des réponses en français que l’IA peut citer telles quelles." },
    ],
    priceTitle: "Un agent IA. Au lieu d’une agence.",
    priceSub: "Votre marketing de la semaine, fait pour vous, sur votre feu vert.",
    priceItems: [
      "Starter, {starter}/mois : être cité par l’IA. Vérification hebdo de ce que répondent ChatGPT, Gemini, Claude et Perplexity, articles qui répondent aux questions de vos clients, corrections de votre site et des infos erronées",
      "Pro, {pro}/mois : tout Starter, plus les posts pour les réseaux sociaux prêts à publier d’un geste, les publications sur votre fiche Google, les réponses aux avis, les e-mails qui font revenir vos anciens clients et le suivi des demandes, jusqu’à 3 établissements",
      "Growth, {growth}/mois (accès anticipé) : tout Pro, plus les pubs Google et Meta pour 1 compte publicitaire dès leur ouverture, et {adaccount}/mois par compte publicitaire supplémentaire. Rejoignez l’accès anticipé : rien n’est facturé pour l’instant.",
      "Rien n’est publié sans votre accord, et chaque modification peut être annulée",
      "Sans engagement, résiliable en ligne en une minute, remboursement possible sous 30 jours après le premier prélèvement",
      "Si aucune IA ne vous cite dans vos 90 premiers jours, le mois suivant vous est offert.",
    ],
    priceCta: "Commencer, {starter}/mois",
    priceNote:
      "Starter {starter}/mois (recherche IA), Pro {pro}/mois (fiche Google, avis, réseaux sociaux, e-mails et suivi des demandes, jusqu’à 3 établissements), Growth {growth}/mois (pubs Google et Meta en plus, accès anticipé ; {adaccount}/mois par compte publicitaire supplémentaire). Marques supplémentaires à -50 %. Facturation mensuelle, sans engagement. Réservé aux professionnels (B2B). Nous ne sommes pas immatriculés à la TVA : aucune TVA n’est facturée ; si elle s’applique, vous l’autoliquidez.",
    faqTitle: "Les questions des pros en France",
    faq: [
      {
        q: "Concrètement, que fait Agent Winnie pour une entreprise française ?",
        a: "Je gère votre marketing semaine après semaine : publications sur votre fiche Google, articles, réponses aux avis et corrections de votre site. Je vérifie aussi, en français et avec votre ville, ce que ChatGPT, Gemini, Claude et Perplexity disent de vous et ce qu’affichent PagesJaunes et les plateformes d’avis de votre métier. Starter couvre la recherche IA ; les publications Google, les réponses aux avis, les réseaux sociaux et les e-mails sont inclus dès la formule Pro ; les pubs Google et Meta dans la formule Growth, en accès anticipé.",
      },
      {
        q: "Combien ça coûte ?",
        a: "Starter : {starter} par mois, pour la recherche IA. Pro : {pro} par mois, avec la fiche Google, les réponses aux avis, les réseaux sociaux, les e-mails et le suivi des demandes, jusqu’à 3 établissements. Growth : {growth} par mois, en accès anticipé, avec en plus les pubs Google et Meta pour 1 compte publicitaire dès leur ouverture, et {adaccount} par mois par compte publicitaire supplémentaire. Sans engagement, résiliable en ligne en une minute, et remboursement sous 7 jours sur le premier prélèvement. La vérification sur cette page est gratuite.",
      },
      {
        q: "Je dois vous donner mes mots de passe ?",
        a: "Non. Je me connecte avec une simple autorisation sécurisée (WordPress ; Shopify et Webflow arrivent bientôt). Si c’est un prestataire qui gère votre site, je lui envoie par e-mail la modification exacte à faire.",
      },
      {
        q: "Et le RGPD ?",
        a: "Je n’utilise que votre site et des informations publiques pour vérifier ce que disent les IA. Les cookies de mesure et de publicité ne sont déposés qu’avec votre consentement, et vous pouvez demander la suppression de vos données à tout moment.",
      },
      {
        q: "Le produit est-il en français ?",
        a: "La vérification interroge les IA en français, comme vos clients. Le rapport et le point hebdomadaire sont en anglais pour l’instant ; la version française arrive.",
      },
    ],
    english: "English version",
  },

  extra: {
    questionsTitle: "Ce que vos clients demandent vraiment à l’IA",
    questionsIntro:
      "Ils ne tapent plus trois mots-clés dans Google. Ils posent une vraie question à ChatGPT, comme à un ami, et l’IA répond avec deux ou trois noms. Y figurer fait partie du marketing que je gère pour vous. Quelques exemples :",
    questions: [
      { q: "Tu peux me conseiller un dentiste à Lyon qui prend encore de nouveaux patients ?", who: "Un patient qui vient d’emménager" },
      { q: "Ma chaudière est en panne, quel chauffagiste sérieux peut passer demain à Toulouse ?", who: "Un propriétaire, un dimanche soir" },
      { q: "Quel avocat en droit du travail à Lille pour contester un licenciement ?", who: "Un salarié qui cherche de l’aide" },
      { q: "Un bon institut à Bordeaux pour un soin du visage avant un mariage ?", who: "Une cliente qui veut réserver vite" },
      { q: "Quelle agence immobilière à Nantes pour vendre un appartement rapidement ?", who: "Un vendeur qui compare" },
    ],
    industriesTitle: "Les métiers que j’accompagne en France",
    industriesIntro:
      "Pour ces métiers, un seul nouveau client rapporte souvent plus qu’une année d’Agent Winnie. Je connais les sites que vos clients et l’IA y consultent, et je fais le marketing qui va avec.",
    industryLinkPrefix: "En savoir plus pour les",
    industries: [
      {
        slug: "dentiste",
        name: "dentistes",
        title: "Marketing IA pour dentistes : Google et ChatGPT",
        description:
          "Un agent IA gère la communication de votre cabinet : fiche Google, réponses aux avis, pages par soin et recommandations par ChatGPT. Vous validez tout.",
        h1: "La communication de votre cabinet dentaire, confiée à un agent IA",
        sub: "Les patients cherchent leur dentiste sur Google, Doctolib et maintenant ChatGPT. Je tiens tout cela à jour pour votre cabinet, dans les règles de la profession, et vous gardez votre temps pour vos patients.",
        questions: [
          "Quel dentiste à Paris 15e accepte de nouveaux patients et a des rendez-vous rapides ?",
          "Un bon cabinet dentaire à Marseille pour des implants, avec un devis clair ?",
          "Un dentiste à Nantes doux avec les enfants et les patients anxieux ?",
        ],
        where: [
          { name: "Doctolib", why: "Actes pratiqués, langues parlées, accès et créneaux : l’IA s’en sert pour savoir ce que fait votre cabinet et s’il prend de nouveaux patients." },
          { name: "Fiche d’établissement Google", why: "Les avis patients, les horaires et la catégorie exacte du cabinet sont repris presque mot pour mot par l’IA." },
          { name: "Annuaire de l’Assurance Maladie (ameli)", why: "Il confirme votre secteur de conventionnement et votre adresse, des informations que l’IA recoupe." },
          { name: "Le site du cabinet", why: "Une page par soin (implants, orthodontie, blanchiment) avec des réponses factuelles que l’IA peut citer." },
        ],
        steps: [
          { title: "Je gère votre communication chaque semaine", body: "Publications sur votre fiche Google, articles informatifs sur vos soins et réponses aux avis, préparés pour votre validation. Les publications Google, les réponses aux avis, les réseaux sociaux et les e-mails sont dans la formule Pro, les pubs Google et Meta dans la formule Growth, en accès anticipé." },
          { title: "J’écris des informations factuelles, dans les règles", body: "Je rédige des pages par soin et des réponses aux questions fréquentes, informatives et sobres, sans promesse de résultat ni ton publicitaire, dans le respect des règles de communication de la profession." },
          { title: "Je garde vos informations justes partout", body: "Horaires, adresse, accès, soins pratiqués : je repère les écarts entre votre site, Google et Doctolib, je corrige votre site et votre fiche Google, et je vous signale ce qu’il faut changer ailleurs." },
        ],
        faq: [
          { q: "Est-ce compatible avec les règles de communication des chirurgiens-dentistes ?", a: "Je rédige des informations factuelles et utiles aux patients, sans comparaison ni promesse de résultat. Rien n’est publié sans votre accord, et vous gardez la main sur chaque mot." },
          { q: "Je suis déjà sur Doctolib, ça ne suffit pas ?", a: "Doctolib aide l’IA à savoir que vous existez. Pour qu’elle vous recommande, elle a aussi besoin de pages claires sur vos soins et d’informations cohérentes partout. C’est ce que je complète." },
          { q: "Vous répondez aux avis Google de mes patients ?", a: "Je prépare des réponses courtes et courtoises, sans jamais révéler d’information médicale. Vous les validez avant publication." },
        ],
      },
      {
        slug: "plombier-chauffagiste",
        name: "plombiers-chauffagistes",
        title: "Marketing IA pour plombiers-chauffagistes et ChatGPT",
        description:
          "Un agent IA gère votre marketing pendant vos chantiers : fiche Google, avis, pages par intervention et recommandations par ChatGPT. Validation sur mobile.",
        h1: "Le marketing de votre entreprise de plomberie-chauffage, confié à un agent IA",
        sub: "Fuite, chaudière en panne, pompe à chaleur : vos clients cherchent sur Google, PagesJaunes et maintenant ChatGPT. Je fais en sorte qu’ils vous trouvent partout, pendant que vous êtes sur le chantier.",
        questions: [
          "Un plombier fiable à Toulouse pour une fuite ce soir, sans tarif abusif ?",
          "Quel chauffagiste RGE à Lyon pour remplacer ma chaudière fioul par une pompe à chaleur ?",
          "Qui fait l’entretien annuel de chaudière gaz à Lille avec un bon rapport qualité-prix ?",
        ],
        where: [
          { name: "Fiche d’établissement Google", why: "Zone d’intervention, horaires, urgences et avis : l’IA s’appuie dessus pour décider qui recommander près de chez le client." },
          { name: "PagesJaunes", why: "Toujours très consulté pour les artisans, il confirme votre activité, votre numéro et votre secteur." },
          { name: "Annuaire France Rénov’ des artisans RGE", why: "Pour les pompes à chaleur et la rénovation énergétique, il prouve votre qualification RGE, que l’IA mentionne quand le client parle d’aides." },
          { name: "Habitatpresto, Travaux.com et Houzz", why: "Les avis et les réalisations publiés sur ces plateformes servent de preuves que l’IA reprend." },
        ],
        steps: [
          { title: "Je fais le marketing, vous les chantiers", body: "Publications sur vos chantiers, réponses aux avis et une page par commune desservie, à valider en une minute depuis votre téléphone. Les publications Google, les réponses aux avis, les réseaux sociaux et les e-mails sont dans la formule Pro, les pubs Google et Meta dans la formule Growth, en accès anticipé." },
          { title: "J’écris une page par intervention et par secteur", body: "Dépannage, entretien de chaudière, installation de pompe à chaleur, communes desservies : des pages claires, avec les réponses que l’IA peut reprendre, et vos qualifications (RGE, Qualibat) bien en vue." },
          { title: "Je fais vivre votre fiche Google", body: "Je prépare des publications sur vos chantiers et des réponses à chaque avis. Vous validez depuis votre téléphone en une seconde." },
        ],
        faq: [
          { q: "Je n’ai pas le temps de m’en occuper, je suis sur les chantiers.", a: "C’est prévu pour ça. Je fais le travail et je vous envoie juste de quoi valider d’un geste. Avec la formule Pro, vos posts Google et vos articles peuvent même partir tout seuls." },
          { q: "Je travaille sur plusieurs communes, ça se gère ?", a: "Oui. Je crée des pages pour les secteurs où vous intervenez vraiment, et la formule Pro couvre jusqu’à 3 établissements." },
          { q: "Et si un client laisse un avis négatif ?", a: "Je prépare une réponse calme et professionnelle, sans polémique. Vous la relisez et la validez avant qu’elle soit publiée." },
        ],
      },
      {
        slug: "avocat",
        name: "avocats",
        title: "Marketing IA pour avocats : Google et ChatGPT",
        description:
          "Un agent IA gère la communication de votre cabinet : pages par domaine, fiche Google, réponses aux avis et recommandations par ChatGPT. Vous validez chaque mot.",
        h1: "La communication de votre cabinet d’avocats, confiée à un agent IA",
        sub: "Vos futurs clients cherchent un avocat sur Google, dans les annuaires et maintenant sur ChatGPT. Je gère votre communication sur tous ces canaux, dans l’esprit du RIN, pour que vous restiez sur vos dossiers.",
        questions: [
          "Quel avocat en droit de la famille à Bordeaux pour un divorce par consentement mutuel ?",
          "Un avocat en droit du travail à Paris pour une rupture conventionnelle, et combien ça coûte ?",
          "Quel avocat à Nice pour créer une SAS et rédiger un pacte d’associés ?",
        ],
        where: [
          { name: "Annuaire du Conseil national des barreaux (avocat.fr)", why: "Il confirme votre inscription au barreau et vos spécialisations : une source officielle que l’IA prend au sérieux." },
          { name: "Le site de votre barreau", why: "L’annuaire de l’ordre local recoupe votre adresse et vos domaines d’intervention." },
          { name: "Fiche d’établissement Google", why: "Les avis clients et la catégorie du cabinet pèsent lourd quand l’IA cherche un avocat près de chez quelqu’un." },
          { name: "Le site du cabinet", why: "Des pages par domaine de droit, avec des réponses claires sur la procédure et le déroulé du premier rendez-vous." },
        ],
        steps: [
          { title: "Je gère votre communication chaque semaine", body: "Publications sur votre fiche Google, articles sur vos domaines d’intervention et réponses aux avis, préparés pour votre relecture. Les publications Google, les réponses aux avis, les réseaux sociaux et les e-mails sont dans la formule Pro, les pubs Google et Meta dans la formule Growth, en accès anticipé." },
          { title: "J’écris des contenus dignes de la profession", body: "Des pages par domaine et des réponses aux questions fréquentes, informatives, sans promesse de résultat ni comparaison avec des confrères, conformes à l’esprit du RIN. Vous validez chaque mot." },
          { title: "J’harmonise vos informations", body: "Adresse, barreau, domaines, honoraires indicatifs si vous le souhaitez : je fais en sorte que votre site et votre fiche Google disent la même chose que l’annuaire officiel." },
        ],
        faq: [
          { q: "Est-ce compatible avec la déontologie ?", a: "Je rédige de l’information juridique générale et factuelle, sans démarchage, sans promesse de résultat et sans comparaison. Rien n’est publié sans votre accord : vous restez seul juge de ce qui engage le cabinet." },
          { q: "Vous parlez de mes dossiers ?", a: "Jamais. Je n’utilise que votre site et des informations publiques. Aucune information sur vos clients ou vos affaires n’entre dans ce que j’écris." },
          { q: "Je suis spécialisé dans un seul domaine, ça vaut le coup ?", a: "Oui, souvent plus encore : l’IA cherche le bon avocat pour une question précise. Des pages précises sur votre domaine aident l’IA à vous citer quand c’est pertinent." },
        ],
      },
      {
        slug: "institut-de-beaute",
        name: "instituts de beauté",
        title: "Marketing IA pour instituts de beauté et ChatGPT",
        description:
          "Un agent IA gère le marketing de votre institut : fiche Google, réponses aux avis, pages par soin et recommandations par ChatGPT. Vous validez d’un geste.",
        h1: "Le marketing de votre institut de beauté, confié à un agent IA",
        sub: "Vos clientes choisissent leur institut sur Google, Planity, Instagram et maintenant ChatGPT. Je fais vivre votre institut sur tous ces canaux, pour que votre planning se remplisse sans y passer vos soirées.",
        questions: [
          "Un bon institut à Nice pour un soin du visage anti-âge, avec des avis sérieux ?",
          "Où faire un rehaussement de cils à Lyon 6e, avec de la disponibilité ce samedi ?",
          "Un institut à Lille pour une beauté des mains et un semi-permanent qui tient ?",
        ],
        where: [
          { name: "Planity", why: "Prestations, tarifs, créneaux et avis vérifiés : l’IA s’en sert pour savoir ce que vous proposez et si l’on peut réserver." },
          { name: "Treatwell", why: "Autre plateforme de réservation très utilisée en France, avec des avis que l’IA peut recouper." },
          { name: "Fiche d’établissement Google", why: "Photos, avis et horaires : l’IA s’y fie pour recommander un institut près de chez la cliente." },
          { name: "Votre site et votre Instagram", why: "Des pages par soin, avec durée et déroulé, que l’IA peut citer ; vos photos confirment votre savoir-faire." },
        ],
        steps: [
          { title: "Je gère votre marketing chaque semaine", body: "Publications sur vos nouveautés, articles sur vos soins et réponses à chaque avis, avec votre ton. Les publications Google, les réponses aux avis, les réseaux sociaux et les e-mails sont dans la formule Pro, les pubs Google et Meta dans la formule Growth, en accès anticipé." },
          { title: "J’écris une page par soin", body: "Déroulé, durée, pour qui, comment préparer sa peau : des réponses claires que l’IA reprend, et des informations cohérentes avec votre page Planity." },
          { title: "Je réponds à vos avis", body: "Je prépare des réponses chaleureuses et personnelles à chaque avis Google, et des publications sur vos nouveautés. Vous validez d’un geste." },
        ],
        faq: [
          { q: "Je suis déjà sur Planity, ça ne suffit pas ?", a: "Planity aide l’IA à savoir ce que vous proposez. Pour qu’elle vous recommande, elle a aussi besoin d’avis, d’une fiche Google à jour et de pages claires sur vos soins. C’est ce que je complète." },
          { q: "J’ai deux instituts, c’est possible ?", a: "Oui. La formule Pro couvre jusqu’à 3 établissements, chacun avec ses propres pages et sa fiche Google." },
          { q: "Vous publiez à ma place ?", a: "Je prépare tout, vous validez d’un geste. Avec la formule Pro, vos posts Google et vos articles peuvent aussi partir tout seuls, si vous le souhaitez ; vos posts pour les réseaux sociaux se publient d’un geste." },
        ],
      },
    ],
    backToMarket: "Retour à Agent Winnie France",
    industryCta: "Commencer",
  },
}
