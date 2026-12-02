import { isSupabaseConfigured, pageUrl, supabase } from "./supabase-client.js";
import { applySiteLogo, loadSiteLogo } from "./site-brand.js";

const root = document.querySelector("#portal-root");
const page = document.body.dataset.page;
const mediaBucket = "ofm-media";
const chatMediaBucket = "ofm-chat-media";
const maxImageSize = 5 * 1024 * 1024;
const imageExtensions = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/avif", "avif"],
]);
const platforms = [
  { id: "instagram", label: "Instagram", icon: "assets/brands/instagram.svg" },
  { id: "tiktok", label: "TikTok", icon: "assets/brands/tiktok.svg" },
  { id: "youtube", label: "YouTube", icon: "assets/brands/youtube.svg" },
  { id: "facebook", label: "Facebook", icon: "assets/brands/facebook.svg" },
  { id: "x", label: "X", icon: "assets/brands/x.svg" },
  { id: "linkedin", label: "LinkedIn", icon: "assets/brands/linkedin.svg" },
  { id: "whatsapp", label: "WhatsApp", icon: "assets/brands/whatsapp.svg" },
  { id: "telegram", label: "Telegram", icon: "assets/brands/telegram.svg" },
  { id: "chatteur", label: "Chatteur", glyph: "chat-bubble" },
];

function iconMarkup(name, className = "ui-icon") {
  return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="./assets/ui-icons.svg#${name}"></use></svg>`;
}

function createIcon(name, className = "ui-icon") {
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("class", className);
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("focusable", "false");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `./assets/ui-icons.svg#${name}`);
  icon.append(use);
  return icon;
}

const pageInfo = {
  offers: { title: "Opportunités", subtitle: "Des offres sélectionnées par réseau social ou poste." },
  profile: { title: "Mon profil", subtitle: "Gérez votre photo et vos informations personnelles." },
  community: { title: "Communauté", subtitle: "Retrouvez des assistants virtuels et échangez avec eux." },
  settings: { title: "Paramètres", subtitle: "Gérez votre compte et votre accès." },
  admin: { title: "Administration", subtitle: "Gérez les offres et l'identité visuelle du site." },
};

const pageMarkup = {
  offers: `
    <section class="page-heading-row">
      <div><h2>Offres d'emploi</h2><p>Filtrez les opportunités par réseau ou poste.</p></div>
      <a class="button button-primary admin-only" id="admin-publish-link" href="./admin.html" hidden>Publier une offre <span class="button-icon">${iconMarkup("arrow-right")}</span></a>
    </section>
    <section class="panel offer-toolbar" aria-label="Rechercher et filtrer les offres">
      <label class="search-field"><span class="search-field-icon">${iconMarkup("search")}</span><input id="offer-search" type="search" placeholder="Rechercher une offre..." autocomplete="off"></label>
      <div class="platform-filters" id="platform-filters" aria-label="Filtrer par réseau ou poste"></div>
    </section>
    <div class="list-heading"><span id="offer-count">Chargement des offres…</span><span class="live-note"><i></i> Actualisé à l'ouverture</span></div>
    <div class="offer-grid" id="offer-list" aria-live="polite"></div>
  `,
  profile: `
    <section class="panel profile-panel">
      <div class="panel-heading"><div><h2>Votre profil</h2><p>Votre nom et votre photo sont visibles dans la communauté. Les autres informations restent privées.</p></div><span class="panel-icon">${iconMarkup("user")}</span></div>
      <form id="profile-form" class="stack-form">
        <div class="field"><label for="profile-username">Nom d’utilisateur unique</label><input id="profile-username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" minlength="3" maxlength="24" pattern="[a-zA-Z0-9][a-zA-Z0-9._]{1,22}[a-zA-Z0-9]" aria-describedby="profile-username-hint" required><span class="field-hint" id="profile-username-hint">3 à 24 caractères : lettres, chiffres, point ou tiret bas.</span></div>
        <section class="profile-photo-section" aria-labelledby="profile-photo-title">
          <span class="user-avatar profile-avatar" id="profile-avatar" aria-hidden="true">VA</span>
          <div class="profile-photo-copy">
            <h3 id="profile-photo-title">Photo de profil</h3>
            <p>Visible par les membres. JPG, PNG, WebP ou AVIF, 5 Mo maximum.</p>
            <div class="profile-photo-actions">
              <input class="sr-only" id="profile-avatar-file" type="file" accept="image/jpeg,image/png,image/webp,image/avif">
              <label class="button button-subtle file-picker" for="profile-avatar-file">Choisir une photo</label>
              <button class="text-button" id="remove-profile-avatar" type="button" hidden>Retirer la photo</button>
            </div>
          </div>
        </section>
        <div class="field"><label for="profile-name">Nom affiché</label><input id="profile-name" type="text" maxlength="80" autocomplete="name" required></div>
        <div class="field"><label for="profile-about">À propos <span class="field-hint">Privé</span></label><textarea id="profile-about" maxlength="800" rows="4" placeholder="Notez quelques informations personnelles sur votre activité de VA."></textarea><span class="field-hint">Visible uniquement par vous · 800 caractères maximum</span></div>
        <div class="field"><label for="profile-location">Ville ou pays <span class="field-hint">Privé</span></label><input id="profile-location" type="text" maxlength="120" autocomplete="country-name" placeholder="Ex. Montréal, Canada"></div>
        <div class="field"><label for="profile-website">Site ou portfolio <span class="field-hint">Privé</span></label><input id="profile-website" type="url" maxlength="2048" inputmode="url" placeholder="https://…"></div>
        <p class="page-status" id="profile-status" role="status" aria-live="polite" hidden></p>
        <button class="button button-primary button-fit" type="submit">Enregistrer le profil <span class="button-icon">${iconMarkup("arrow-right")}</span></button>
      </form>
    </section>
    <section class="quiet-note"><span class="note-mark">i</span><p>Votre adresse e-mail et les informations marquées « privé » ne sont pas visibles par les autres membres.</p></section>
  `,
  community: `
    <section class="community-layout">
      <aside class="community-side" aria-label="Discussions et contacts">
        <section class="panel conversation-panel">
          <div class="conversation-heading"><div><h2>Discussions</h2><p>Vos échanges et contacts.</p></div></div>
          <nav class="conversation-list" aria-label="Conversations">
            <button class="conversation-item is-active" type="button" data-chat-mode="public" aria-pressed="true">
              <span class="conversation-avatar is-public" aria-hidden="true">${iconMarkup("users")}</span>
              <span class="conversation-copy"><strong>Salon public</strong><small>La communauté</small></span>
              <span class="chat-unread" data-chat-unread="public" hidden></span>
            </button>
          </nav>
          <div class="conversation-section-heading"><h3>Contacts</h3><span class="chat-unread" data-chat-unread="private" hidden></span><span class="count-pill" id="friend-count">0</span></div>
          <div class="friend-list" id="friend-list"><p class="muted-copy">Chargement des contacts…</p></div>
          <details class="member-discovery">
            <summary><span class="discovery-icon">${iconMarkup("search")}</span> Trouver des VAs</summary>
            <form id="member-search-form" class="member-search"><input id="member-search" type="search" placeholder="Nom d'un membre" autocomplete="off" aria-label="Rechercher un membre"><button class="icon-button" type="submit" aria-label="Rechercher">${iconMarkup("search")}</button></form>
            <div class="member-results" id="member-results"><p class="muted-copy">Les résultats apparaîtront ici.</p></div>
          </details>
        </section>
      </aside>
      <section class="panel chat-panel">
        <div class="chat-heading">
          <div class="chat-heading-identity">
            <span class="chat-heading-avatar is-public" id="chat-heading-avatar" aria-hidden="true">${iconMarkup("users")}</span>
            <div class="chat-heading-copy">
              <h2 id="chat-title">Salon public</h2>
              <p class="chat-privacy" id="chat-privacy">Salon visible par les membres connectés. Mentionnez quelqu’un avec @nom affiché.</p>
            </div>
          </div>
          <button class="icon-button" id="refresh-chat" type="button" aria-label="Actualiser les messages">${iconMarkup("refresh")}</button>
        </div>
        <div class="chat-notices" id="chat-notices" aria-live="polite" aria-relevant="additions text"></div>
        <div class="message-list" id="message-list" aria-live="polite"><p class="muted-copy">Chargement des messages…</p></div>
        <form class="message-form" id="message-form">
          <div class="message-compose-main">
            <label class="sr-only" for="message-body">Votre message</label>
            <textarea id="message-body" rows="2" maxlength="2000" placeholder="Écrire un message ou mentionner @nom…"></textarea>
            <div class="message-attachment-preview" id="message-attachment-preview" hidden></div>
          </div>
          <div class="message-compose-actions">
            <input class="sr-only" id="message-image" type="file" accept="image/jpeg,image/png,image/webp,image/avif">
            <label class="button button-subtle chat-attach-button" for="message-image" aria-label="Ajouter une photo">
              ${iconMarkup("image")}<span>Photo</span>
            </label>
            <button class="button button-primary" id="send-message" type="submit">Envoyer <span class="button-icon">${iconMarkup("send")}</span></button>
          </div>
        </form>
        <p class="page-status" id="community-status" role="status" aria-live="polite" hidden></p>
      </section>
    </section>
  `,
  settings: `
    <section class="panel settings-panel">
      <div class="panel-heading"><div><h2>Compte</h2><p>Vos identifiants sont gérés par Supabase Auth.</p></div><span class="panel-icon">${iconMarkup("shield-check")}</span></div>
      <div class="account-row"><span>Adresse e-mail</span><strong id="settings-email"></strong></div>
      <p class="settings-privacy-note">Votre adresse IP est transmise à ipapi.co pour estimer le pays de connexion. OFM VA ne conserve pas l’adresse IP; le pays, la dernière activité et la date de vérification du pays sont accessibles uniquement à l’administration.</p>
      <form id="password-update-form" class="stack-form settings-form">
        <h3>Changer de mot de passe</h3>
        <div class="field"><label for="new-password">Nouveau mot de passe</label><input id="new-password" type="password" minlength="8" autocomplete="new-password" required></div>
        <div class="field"><label for="confirm-password">Confirmer le mot de passe</label><input id="confirm-password" type="password" minlength="8" autocomplete="new-password" required></div>
        <p class="page-status" id="settings-status" role="status" aria-live="polite" hidden></p>
        <button class="button button-primary button-fit" type="submit">Mettre à jour le mot de passe <span class="button-icon">${iconMarkup("arrow-right")}</span></button>
      </form>
    </section>
    <section class="panel danger-panel">
      <div><h2>Fin de session</h2><p>Déconnectez votre compte de cet appareil.</p></div>
      <button class="button button-subtle" id="settings-signout" type="button">Se déconnecter</button>
    </section>
  `,
  admin: `
    <section class="admin-layout">
      <section class="panel admin-form-panel">
        <div class="panel-heading"><div><h2>Nouvelle offre</h2><p>Les offres publiées sont visibles par tous les membres.</p></div><span class="panel-icon">${iconMarkup("plus-circle")}</span></div>
        <form id="offer-form" class="stack-form">
          <div class="field"><label for="offer-title">Titre de l'offre</label><input id="offer-title" type="text" minlength="3" maxlength="120" placeholder="Ex. Assistant virtuel — gestion de communauté" required></div>
          <div class="field"><label for="offer-description">Description</label><textarea id="offer-description" rows="5" minlength="10" maxlength="5000" placeholder="Décrivez les missions et les informations utiles." required></textarea></div>
          <fieldset class="network-fieldset">
            <legend>Réseaux sociaux ou poste</legend>
            <p class="network-selection-help">Choisissez de 1 à 3 options. « Chatteur » désigne un poste.</p>
            <div class="network-picker" id="network-picker" role="group" aria-label="Choisir de 1 à 3 réseaux sociaux ou postes"></div>
            <p class="network-selection-count" id="network-selection-count" aria-live="polite">Aucune option sélectionnée</p>
          </fieldset>
          <div class="field"><label for="offer-link">Lien vers l'offre</label><input id="offer-link" type="url" inputmode="url" placeholder="https://…" required></div>
          <p class="page-status" id="admin-status" role="status" aria-live="polite" hidden></p>
          <button class="button button-primary button-fit" type="submit">Publier l'offre <span class="button-icon">${iconMarkup("arrow-right")}</span></button>
        </form>
      </section>
      <section class="panel admin-list-panel">
        <div class="panel-heading"><div><h2>Offres publiées</h2><p>Gérez les annonces de la communauté.</p></div><span class="count-pill" id="admin-offer-count">0</span></div>
        <div class="admin-offer-list" id="admin-offer-list"><p class="muted-copy">Chargement des offres…</p></div>
      </section>
    </section>
    <section class="panel admin-analytics-panel" aria-labelledby="admin-analytics-title">
      <div class="panel-heading">
        <div><h2 id="admin-analytics-title">Présence des membres</h2><p>Connexions actives durant les 5 dernières minutes, actualisées toutes les 15 secondes.</p></div>
        <button class="button button-subtle" id="refresh-admin-analytics" type="button">Actualiser</button>
      </div>
      <div class="admin-analytics-content">
        <div class="admin-active-summary"><strong id="admin-active-user-count">—</strong><span>membres actifs</span></div>
        <div class="admin-country-chart" id="admin-country-chart" aria-label="Membres actifs par pays"></div>
        <p class="admin-analytics-updated" id="admin-analytics-updated">Chargement des données…</p>
        <p class="page-status" id="admin-analytics-status" role="status" aria-live="polite" hidden></p>
        <p class="page-status" id="admin-presence-status" role="status" aria-live="polite" hidden></p>
      </div>
    </section>
    <section class="panel admin-brand-panel">
      <div class="panel-heading"><div><h2>Logo du site</h2><p>Ajoutez ou remplacez le logo affiché dans l’espace membre et sur la page de connexion.</p></div><span class="panel-icon">${iconMarkup("info")}</span></div>
      <div class="admin-brand-content">
        <span class="brand-logo-slot brand-logo-preview" id="admin-logo-preview" data-site-logo-slot role="img" aria-label="Emplacement vide pour le logo du site"></span>
        <div class="admin-brand-controls">
          <p>Image JPG, PNG, WebP ou AVIF · 5 Mo maximum</p>
          <input class="sr-only" id="site-logo-file" type="file" accept="image/jpeg,image/png,image/webp,image/avif">
          <label class="button button-subtle file-picker" for="site-logo-file">Choisir un logo</label>
          <span class="field-hint" id="site-logo-file-name">Aucun nouveau fichier choisi</span>
          <div class="admin-brand-actions">
            <button class="button button-primary" id="save-site-logo" type="button">Enregistrer le logo</button>
            <button class="button button-subtle" id="remove-site-logo" type="button">Retirer le logo</button>
          </div>
          <p class="page-status" id="site-logo-status" role="status" aria-live="polite" hidden></p>
        </div>
      </div>
    </section>
  `,
};

let currentUser = null;
let currentProfile = null;
let currentPageStatus = null;
let chatMode = "public";
let selectedFriendId = "";
let refreshTimer = null;
let presenceTimer = null;
let adminAnalyticsTimer = null;
let adminAnalyticsRequestPending = false;
let presenceErrorReported = false;
let messageRequestPending = false;
let messageSendPending = false;
let editingMessageId = null;
let confirmingDeleteMessageId = null;
let messageImagePreviewUrl = "";
const messageImageUrls = new Map();
let notificationRequestPending = false;
let friendshipRows = [];
let profileById = new Map();
let seenMessageIds = new Set();
const unreadMessages = { public: 0, private: 0 };
let offers = [];
let selectedPlatforms = new Set();
let offerViewObserver = null;
const offerViewCounts = new Map();
const recordedOfferViews = new Set();
const pendingOfferViews = new Set();

function element(tagName, className, text) {
  const node = document.createElement(tagName);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "VA";
}

function showAvatar(node, path, name) {
  node.replaceChildren();
  node.classList.toggle("has-avatar", Boolean(path));
  if (!path) {
    node.textContent = initials(name || "");
    return;
  }
  const image = document.createElement("img");
  image.src = supabase.storage.from(mediaBucket).getPublicUrl(path).data.publicUrl;
  image.alt = "";
  image.loading = "lazy";
  image.decoding = "async";
  image.addEventListener("error", () => {
    node.classList.remove("has-avatar");
    node.textContent = initials(name || "");
  }, { once: true });
  node.append(image);
}

function setShellAvatar(path, name) {
  showAvatar(root.querySelector("#sidebar-avatar"), path, name);
  showAvatar(root.querySelector("#top-avatar"), path, name);
}

function platformFor(id) {
  return platforms.find((platform) => platform.id === id) ?? { id: "other", label: "Autre réseau" };
}

function offerPlatformIds(offer) {
  const ids = Array.isArray(offer.platforms) && offer.platforms.length
    ? offer.platforms
    : [offer.platform];
  return [...new Set(ids.filter((id) => typeof id === "string" && id.length > 0))];
}

function renderPlatformBadges(ids, className = "") {
  const badges = element("div", `network-badges ${className}`.trim());
  ids.forEach((id) => {
    const platform = platformFor(id);
    const badge = element("span", "network-badge");
    badge.append(renderPlatformMark(platform));
    badge.append(element("span", "", platform.label));
    badges.append(badge);
  });
  return badges;
}

function formatMemberCount(value) {
  const count = Number(value);
  const safeCount = Number.isSafeInteger(count) && count >= 0 ? count : 0;
  const formattedCount = new Intl.NumberFormat("fr-FR").format(safeCount);
  return `${formattedCount} ${safeCount === 1 ? "membre" : "membres"}`;
}

function updateOfferViewCount(offerId, count) {
  count = Math.max(offerViewCounts.get(offerId) ?? 0, count);
  offerViewCounts.set(offerId, count);
  const label = `${formatMemberCount(count)} connectés ont consulté cette offre`;
  root.querySelectorAll("[data-offer-view-count]").forEach((node) => {
    if (node.dataset.offerViewCount === offerId) {
      node.textContent = formatMemberCount(count);
      node.setAttribute("aria-label", label);
    }
  });
}

async function recordOfferView(offerId) {
  if (!offerId || recordedOfferViews.has(offerId) || pendingOfferViews.has(offerId)) return;
  pendingOfferViews.add(offerId);
  let result;
  try {
    result = await supabase.rpc("register_offer_view", { p_offer_id: offerId });
  } catch (error) {
    pendingOfferViews.delete(offerId);
    setStatus(
      currentPageStatus,
      `Impossible d'enregistrer la consultation de l'offre : ${error instanceof Error ? error.message : "erreur réseau inconnue"}`,
      true,
    );
    return;
  }
  const { data, error } = result;
  pendingOfferViews.delete(offerId);
  if (error) {
    setStatus(currentPageStatus, `Impossible d'enregistrer la consultation de l'offre : ${error.message}`, true);
    return;
  }
  const count = Number(data);
  if (!Number.isSafeInteger(count) || count < 0) {
    setStatus(currentPageStatus, "Le compteur de visiteurs a renvoyé un résultat invalide.", true);
    return;
  }
  recordedOfferViews.add(offerId);
  updateOfferViewCount(offerId, count);
}

function observeOfferView(card, offerId) {
  if (recordedOfferViews.has(offerId) || offerViewCounts.has(offerId)) return;
  if (typeof window.IntersectionObserver !== "function") {
    void recordOfferView(offerId);
    return;
  }
  if (!offerViewObserver) {
    offerViewObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        void recordOfferView(entry.target.dataset.offerId);
      });
    }, { threshold: 0.1 });
  }
  card.dataset.offerId = offerId;
  offerViewObserver.observe(card);
}

function setStatus(target, message, isError = false) {
  target.textContent = message;
  target.classList.toggle("is-error", isError);
  target.hidden = !message;
}

function pageError(message) {
  root.innerHTML = `
    <main class="setup-screen">
      <a class="wordmark" href="./index.html"><span class="brand-logo-slot" data-site-logo-slot aria-hidden="true"></span><span>OFM <span class="wordmark-muted">VA</span></span></a>
      <section class="panel setup-panel"><span class="setup-mark">${iconMarkup("alert")}</span><h1>Espace en cours de configuration</h1><p id="setup-copy"></p><a class="button button-primary" href="https://github.com/Nomena137/ofm-va#configuration-de-supabase">Voir les étapes de configuration <span class="button-icon">${iconMarkup("external-link")}</span></a></section>
    </main>`;
  root.querySelector("#setup-copy").textContent = message;
}

function renderShell() {
  const info = pageInfo[page] ?? pageInfo.offers;
  document.title = `${info.title} — OFM VA`;
  root.innerHTML = `
    <div class="portal-layout">
      <aside class="sidebar" id="sidebar">
        <a class="wordmark sidebar-brand" href="./dashboard.html" aria-label="OFM VA, tableau de bord"><span class="brand-logo-slot" data-site-logo-slot aria-hidden="true"></span><span>OFM <span class="wordmark-muted">VA</span></span></a>
        <p class="nav-caption">ESPACE DE TRAVAIL</p>
        <nav class="main-nav" aria-label="Navigation principale">
          <a class="nav-link" data-page-link="offers" href="./dashboard.html"><span class="nav-icon">${iconMarkup("briefcase")}</span><span>Offres</span></a>
          <a class="nav-link" data-page-link="community" href="./community.html"><span class="nav-icon">${iconMarkup("users")}</span><span>Communauté</span></a>
          <a class="nav-link" data-page-link="profile" href="./profile.html"><span class="nav-icon">${iconMarkup("user")}</span><span>Mon profil</span></a>
          <a class="nav-link" data-page-link="settings" href="./settings.html"><span class="nav-icon">${iconMarkup("settings")}</span><span>Paramètres</span></a>
          <a class="nav-link admin-only" data-page-link="admin" href="./admin.html" hidden><span class="nav-icon">${iconMarkup("plus-circle")}</span><span>Administration</span></a>
        </nav>
        <div class="sidebar-bottom">
          <div class="sidebar-user"><span class="user-avatar" id="sidebar-avatar">VA</span><span class="sidebar-user-name" id="sidebar-name"></span></div>
          <button class="nav-link signout-link" id="sidebar-signout" type="button"><span class="nav-icon">${iconMarkup("log-out")}</span><span>Se déconnecter</span></button>
          <span class="sidebar-version">OFM VA <span>•</span> Espace membre</span>
        </div>
      </aside>
      <div class="portal-main">
        <header class="portal-topbar">
          <button class="menu-toggle" id="menu-toggle" type="button" aria-label="Ouvrir le menu" aria-expanded="false">${iconMarkup("menu")}</button>
          <div class="breadcrumb"><span>OFM VA</span><span class="crumb-separator">/</span><strong>${info.title}</strong></div>
          <a class="topbar-profile" href="./profile.html"><span class="user-avatar small-avatar" id="top-avatar">VA</span><span id="top-name"></span></a>
        </header>
        <main class="portal-content">
          <div class="content-heading"><div><h1>${info.title}</h1><p>${info.subtitle}</p></div><span class="workspace-state"><i></i> Espace actif</span></div>
          <div id="page-status" class="page-status global-status" role="status" aria-live="polite" hidden></div>
          <div id="page-content">${pageMarkup[page] ?? pageMarkup.offers}</div>
        </main>
      </div>
    </div>`;

  currentPageStatus = root.querySelector("#page-status");
  root.querySelectorAll("[data-page-link]").forEach((link) => {
    if (link.dataset.pageLink === page) link.classList.add("is-active");
  });
  root.querySelectorAll(".admin-only").forEach((link) => {
    link.hidden = currentProfile.role !== "admin";
  });
  root.querySelector("#sidebar-name").textContent = currentProfile.display_name || currentUser.email || "Membre";
  root.querySelector("#top-name").textContent = currentProfile.display_name || "Mon compte";
  setShellAvatar(currentProfile.avatar_path, currentProfile.display_name || currentUser.email || "");
  root.querySelector("#sidebar-signout").addEventListener("click", signOut);
  root.querySelector("#menu-toggle").addEventListener("click", () => {
    const sidebar = root.querySelector("#sidebar");
    const isOpen = sidebar.classList.toggle("is-open");
    const menuButton = root.querySelector("#menu-toggle");
    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.setAttribute("aria-label", isOpen ? "Fermer le menu" : "Ouvrir le menu");
    menuButton.innerHTML = iconMarkup(isOpen ? "close" : "menu");
  });
}

async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    setStatus(currentPageStatus, "La déconnexion n'a pas abouti. Réessayez.", true);
    return;
  }
  window.location.replace(pageUrl("index.html"));
}

function renderPlatformMark(platform, extraClass = "") {
  const mark = element("span", `network-mark network-${platform.id} ${extraClass}`);
  mark.setAttribute("aria-hidden", "true");
  if (platform.icon) {
    const image = element("img", "brand-icon");
    image.src = new URL(platform.icon, import.meta.url).href;
    image.alt = "";
    mark.append(image);
  } else {
    mark.append(createIcon(platform.glyph ?? "external-link"));
  }
  return mark;
}

function renderOffers(items, container, emptyMessage) {
  offerViewObserver?.disconnect();
  container.replaceChildren();
  if (items.length === 0) {
    const empty = element("div", "empty-state");
    const emptySymbol = element("span", "empty-symbol");
    emptySymbol.append(createIcon("search"));
    empty.append(emptySymbol);
    empty.append(element("h3", "", emptyMessage));
    empty.append(element("p", "", "Les annonces publiées par OFM VA apparaîtront dans cet espace."));
    container.append(empty);
    return;
  }

  items.forEach((offer) => {
    const platformIds = offerPlatformIds(offer);
    const card = element("article", "offer-card");
    card.dataset.offerId = offer.id;
    const header = element("div", "offer-card-header");
    header.append(renderPlatformBadges(platformIds, "offer-networks"));
    const metadata = element("div", "offer-card-meta");
    const date = new Date(offer.created_at);
    metadata.append(element("time", "offer-date", Number.isNaN(date.valueOf()) ? "" : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(date)));
    const views = element("span", "offer-views");
    views.append(createIcon("eye"));
    const count = offerViewCounts.get(offer.id) ?? offer.view_count ?? 0;
    const viewCount = element("span", "offer-view-count", formatMemberCount(count));
    viewCount.dataset.offerViewCount = offer.id;
    viewCount.setAttribute("aria-label", `${formatMemberCount(count)} connectés ont consulté cette offre`);
    views.append(viewCount);
    metadata.append(views);
    header.append(metadata);
    card.append(header);
    card.append(element("h3", "", offer.title));
    const description = element("p", "offer-description", offer.description);
    card.append(description);
    const url = safeHttpUrl(offer.link);
    if (url) {
      const link = element("a", "offer-link", "Consulter l'offre");
      link.append(createIcon("external-link"));
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      card.append(link);
    }
    container.append(card);
    observeOfferView(card, offer.id);
  });
}

function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

function isSupportedImage(file) {
  return imageExtensions.has(file.type) && file.size > 0 && file.size <= maxImageSize;
}

async function initializeSiteBranding() {
  const fileInput = root.querySelector("#site-logo-file");
  const fileName = root.querySelector("#site-logo-file-name");
  const saveButton = root.querySelector("#save-site-logo");
  const removeButton = root.querySelector("#remove-site-logo");
  const status = root.querySelector("#site-logo-status");
  const preview = root.querySelector("#admin-logo-preview");
  let selectedFile = null;
  let logoPath = "";
  let previewUrl = "";

  const { data, error } = await supabase.from("site_settings").select("logo_path").eq("id", true).maybeSingle();
  if (error) {
    setStatus(status, `Impossible de charger le logo actuel : ${error.message}`, true);
    return;
  }
  logoPath = data?.logo_path ?? "";
  applySiteLogo(supabase, document, logoPath);
  removeButton.hidden = !logoPath;

  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (!isSupportedImage(file)) {
      fileInput.value = "";
      selectedFile = null;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = "";
      fileName.textContent = "Aucun nouveau fichier choisi";
      applySiteLogo(supabase, document, logoPath);
      setStatus(status, "Choisissez une image JPG, PNG, WebP ou AVIF de 5 Mo maximum.", true);
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
    selectedFile = file;
    fileName.textContent = file.name;
    const image = document.createElement("img");
    image.src = previewUrl;
    image.alt = "";
    preview.replaceChildren(image);
    preview.classList.add("has-logo");
    setStatus(status, "");
  });

  saveButton.addEventListener("click", async () => {
    if (!selectedFile) {
      setStatus(status, "Choisissez d'abord le fichier du logo à enregistrer.", true);
      return;
    }
    saveButton.disabled = true;
    removeButton.disabled = true;
    const nextPath = `site/${crypto.randomUUID()}.${imageExtensions.get(selectedFile.type)}`;
    const { error: uploadError } = await supabase.storage.from(mediaBucket).upload(nextPath, selectedFile, {
      cacheControl: "3600",
      contentType: selectedFile.type,
      upsert: false,
    });
    if (uploadError) {
      saveButton.disabled = false;
      removeButton.disabled = false;
      setStatus(status, `Le logo n'a pas été téléversé : ${uploadError.message}`, true);
      return;
    }
    const { error: updateError } = await supabase
      .from("site_settings")
      .update({ logo_path: nextPath })
      .eq("id", true)
      .select("logo_path")
      .single();
    if (updateError) {
      const { error: cleanupError } = await supabase.storage.from(mediaBucket).remove([nextPath]);
      if (cleanupError) console.error("Le nouveau logo temporaire n'a pas pu être supprimé :", cleanupError);
      saveButton.disabled = false;
      removeButton.disabled = false;
      setStatus(status, `Le logo a été téléversé, mais n'a pas pu être appliqué : ${updateError.message}`, true);
      return;
    }

    const previousPath = logoPath;
    logoPath = nextPath;
    selectedFile = null;
    fileInput.value = "";
    fileName.textContent = "Aucun nouveau fichier choisi";
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = "";
    applySiteLogo(supabase, document, logoPath);
    removeButton.hidden = false;
    saveButton.disabled = false;
    removeButton.disabled = false;
    if (previousPath.startsWith("site/")) {
      const { error: cleanupError } = await supabase.storage.from(mediaBucket).remove([previousPath]);
      if (cleanupError) {
        setStatus(status, `Le logo est remplacé, mais l'ancienne image n'a pas pu être supprimée : ${cleanupError.message}`, true);
        return;
      }
    }
    setStatus(status, "Le logo du site a été mis à jour.");
  });

  removeButton.addEventListener("click", async () => {
    if (!logoPath) return;
    saveButton.disabled = true;
    removeButton.disabled = true;
    const previousPath = logoPath;
    const { error: updateError } = await supabase
      .from("site_settings")
      .update({ logo_path: "" })
      .eq("id", true)
      .select("logo_path")
      .single();
    if (updateError) {
      saveButton.disabled = false;
      removeButton.disabled = false;
      setStatus(status, `Le logo n'a pas pu être retiré : ${updateError.message}`, true);
      return;
    }
    logoPath = "";
    selectedFile = null;
    fileInput.value = "";
    fileName.textContent = "Aucun nouveau fichier choisi";
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = "";
    applySiteLogo(supabase, document, "");
    removeButton.hidden = true;
    saveButton.disabled = false;
    removeButton.disabled = false;
    if (previousPath.startsWith("site/")) {
      const { error: cleanupError } = await supabase.storage.from(mediaBucket).remove([previousPath]);
      if (cleanupError) {
        setStatus(status, `Le logo est masqué, mais l'ancienne image n'a pas pu être supprimée : ${cleanupError.message}`, true);
        return;
      }
    }
    setStatus(status, "Le logo du site a été retiré.");
  });
}

async function initializeOffers() {
  const filterContainer = root.querySelector("#platform-filters");
  const list = root.querySelector("#offer-list");
  const count = root.querySelector("#offer-count");
  const search = root.querySelector("#offer-search");
  let selected = "all";

  const filterOptions = [{ id: "all", label: "Tous" }, ...platforms];
  filterOptions.forEach((platform) => {
    const button = element("button", `filter-chip${platform.id === "all" ? " is-active" : ""}`);
    button.type = "button";
    button.dataset.platform = platform.id;
    button.setAttribute("aria-pressed", String(platform.id === "all"));
    if (platform.id !== "all") button.append(renderPlatformMark(platform));
    button.append(element("span", "", platform.label));
    button.addEventListener("click", () => {
      selected = platform.id;
      filterContainer.querySelectorAll(".filter-chip").forEach((chip) => {
        const active = chip.dataset.platform === selected;
        chip.classList.toggle("is-active", active);
        chip.setAttribute("aria-pressed", String(active));
      });
      applyFilters();
    });
    filterContainer.append(button);
  });

  function applyFilters() {
    const query = search.value.trim().toLocaleLowerCase("fr");
    const filtered = offers.filter((offer) => {
      const matchesPlatform = selected === "all" || offerPlatformIds(offer).includes(selected);
      const matchesText = !query || `${offer.title} ${offer.description}`.toLocaleLowerCase("fr").includes(query);
      return matchesPlatform && matchesText;
    });
    count.textContent = `${filtered.length} ${filtered.length === 1 ? "offre" : "offres"}`;
    const empty = offers.length === 0
      ? "Aucune offre n'est publiée pour le moment."
      : "Aucune offre ne correspond à ces filtres.";
    renderOffers(filtered, list, empty);
  }

  search.addEventListener("input", applyFilters);
  const { data, error } = await supabase
    .from("offers")
    .select("id,title,description,platform,platforms,view_count,link,created_at")
    .eq("is_published", true)
    .order("created_at", { ascending: false });

  if (error) {
    setStatus(currentPageStatus, `Impossible de charger les offres : ${error.message}`, true);
    return;
  }
  offers = data ?? [];
  applyFilters();
}

async function initializeProfile() {
  const form = root.querySelector("#profile-form");
  const usernameInput = root.querySelector("#profile-username");
  const nameInput = root.querySelector("#profile-name");
  const aboutInput = root.querySelector("#profile-about");
  const locationInput = root.querySelector("#profile-location");
  const websiteInput = root.querySelector("#profile-website");
  const avatarPreview = root.querySelector("#profile-avatar");
  const avatarInput = root.querySelector("#profile-avatar-file");
  const removeAvatarButton = root.querySelector("#remove-profile-avatar");
  const status = root.querySelector("#profile-status");
  let avatarFile = null;
  let removeAvatar = false;
  let previewUrl = "";

  usernameInput.value = currentProfile.username ?? "";
  nameInput.value = currentProfile.display_name ?? "";
  showAvatar(avatarPreview, currentProfile.avatar_path, currentProfile.display_name || currentUser.email || "");
  removeAvatarButton.hidden = !currentProfile.avatar_path;
  const { data: details, error: detailsError } = await supabase
    .from("profile_details")
    .select("about,location,website_url")
    .eq("id", currentUser.id)
    .maybeSingle();
  if (detailsError) {
    setStatus(status, `Impossible de charger vos informations privées : ${detailsError.message}`, true);
    return;
  }
  aboutInput.value = details?.about ?? "";
  locationInput.value = details?.location ?? "";
  websiteInput.value = details?.website_url ?? "";

  avatarInput.addEventListener("change", () => {
    const file = avatarInput.files?.[0];
    if (!file) return;
    if (!isSupportedImage(file)) {
      avatarInput.value = "";
      avatarFile = null;
      removeAvatar = false;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = "";
      showAvatar(avatarPreview, currentProfile.avatar_path, nameInput.value || currentUser.email || "");
      removeAvatarButton.hidden = !currentProfile.avatar_path;
      setStatus(status, "Choisissez une image JPG, PNG, WebP ou AVIF de 5 Mo maximum.", true);
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
    avatarFile = file;
    removeAvatar = false;
    const image = document.createElement("img");
    image.src = previewUrl;
    image.alt = "";
    avatarPreview.replaceChildren(image);
    avatarPreview.classList.add("has-avatar");
    removeAvatarButton.hidden = false;
    setStatus(status, "");
  });

  removeAvatarButton.addEventListener("click", () => {
    avatarFile = null;
    removeAvatar = true;
    avatarInput.value = "";
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = "";
    showAvatar(avatarPreview, "", nameInput.value || currentUser.email || "");
    removeAvatarButton.hidden = true;
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setStatus(status, "");
    const displayName = nameInput.value.trim();
    const username = usernameInput.value.trim().toLowerCase();
    if (!displayName) {
      setStatus(status, "Saisissez un nom affiché pour votre profil.", true);
      return;
    }
    if (!/^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$/.test(username)) {
      setStatus(status, "Le nom d’utilisateur doit contenir 3 à 24 lettres minuscules, chiffres, points ou tirets bas; il doit commencer et finir par une lettre ou un chiffre.", true);
      return;
    }
    usernameInput.value = username;
    const websiteUrl = websiteInput.value.trim() ? safeHttpUrl(websiteInput.value.trim()) : "";
    if (websiteInput.value.trim() && !websiteUrl) {
      setStatus(status, "Saisissez un lien de site commençant par http:// ou https://.", true);
      return;
    }
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    const previousAvatarPath = currentProfile.avatar_path ?? "";
    let nextAvatarPath = previousAvatarPath;
    let uploadedAvatarPath = "";
    if (avatarFile) {
      uploadedAvatarPath = `avatars/${currentUser.id}/${crypto.randomUUID()}.${imageExtensions.get(avatarFile.type)}`;
      const { error: uploadError } = await supabase.storage.from(mediaBucket).upload(uploadedAvatarPath, avatarFile, {
        cacheControl: "3600",
        contentType: avatarFile.type,
        upsert: false,
      });
      if (uploadError) {
        submit.disabled = false;
        setStatus(status, `La photo n'a pas été téléversée : ${uploadError.message}`, true);
        return;
      }
      nextAvatarPath = uploadedAvatarPath;
    } else if (removeAvatar) {
      nextAvatarPath = "";
    }

    const { data, error } = await supabase
      .from("profiles")
      .update({ username, display_name: displayName, avatar_path: nextAvatarPath })
      .eq("id", currentUser.id)
      .select("id,username,display_name,avatar_path,role")
      .single();

    if (error) {
      if (uploadedAvatarPath) {
        const { error: cleanupError } = await supabase.storage.from(mediaBucket).remove([uploadedAvatarPath]);
        if (cleanupError) console.error("La photo temporaire n'a pas pu être supprimée :", cleanupError);
      }
      submit.disabled = false;
      setStatus(status, error.code === "23505"
        ? "Ce nom d’utilisateur est déjà utilisé. Choisissez-en un autre."
        : `Le profil n'a pas été enregistré : ${error.message}`, true);
      return;
    }

    const { error: detailsSaveError } = await supabase.from("profile_details").upsert({
      id: currentUser.id,
      about: aboutInput.value.trim(),
      location: locationInput.value.trim(),
      website_url: websiteUrl,
    }, { onConflict: "id" });
    currentProfile = data;
    root.querySelector("#sidebar-name").textContent = data.display_name || currentUser.email || "Membre";
    root.querySelector("#top-name").textContent = data.display_name || "Mon compte";
    setShellAvatar(data.avatar_path, data.display_name || currentUser.email || "");

    let avatarCleanupError = null;
    if (previousAvatarPath && previousAvatarPath !== nextAvatarPath && previousAvatarPath.startsWith(`avatars/${currentUser.id}/`)) {
      const { error: removeError } = await supabase.storage.from(mediaBucket).remove([previousAvatarPath]);
      avatarCleanupError = removeError;
    }

    avatarFile = null;
    removeAvatar = false;
    avatarInput.value = "";
    removeAvatarButton.hidden = !data.avatar_path;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = "";

    if (detailsSaveError) {
      submit.disabled = false;
      const cleanupMessage = avatarCleanupError ? ` L'ancienne photo n'a pas pu être supprimée : ${avatarCleanupError.message}` : "";
      setStatus(status, `Votre nom et votre photo sont enregistrés, mais les informations privées n'ont pas été enregistrées : ${detailsSaveError.message}.${cleanupMessage}`, true);
      return;
    }

    submit.disabled = false;
    if (avatarCleanupError) {
      setStatus(status, `Votre profil est enregistré, mais l'ancienne photo n'a pas pu être supprimée : ${avatarCleanupError.message}`, true);
      return;
    }
    setStatus(status, "Votre profil a été mis à jour. Les informations privées restent visibles uniquement par vous.");
  });
}

function pairIds(otherId) {
  return [currentUser.id, otherId].sort((a, b) => a.localeCompare(b));
}

function getFriendship(otherId) {
  const [userA, userB] = pairIds(otherId);
  return friendshipRows.find((row) => row.user_a === userA && row.user_b === userB);
}

function memberCard(member, friendship = null) {
  const card = element("article", "member-card");
  const avatar = element("span", "user-avatar");
  showAvatar(avatar, member.avatar_path, member.display_name || "");
  card.append(avatar);
  const copy = element("div", "member-copy");
  copy.append(element("strong", "", member.display_name || "Membre OFM VA"));
  if (member.username) copy.append(element("small", "", `@${member.username}`));
  card.append(copy);
  const action = element("button", "small-action");
  action.type = "button";

  if (!friendship) {
    action.textContent = "Ajouter";
    action.addEventListener("click", () => sendFriendRequest(member.id, action));
  } else if (friendship.status === "accepted") {
    action.textContent = "Message";
    action.addEventListener("click", () => openPrivateChat(member.id));
  } else if (friendship.status === "pending" && friendship.requested_by === currentUser.id) {
    action.textContent = "Demandée";
    action.disabled = true;
  } else if (friendship.status === "pending") {
    action.textContent = "Accepter";
    action.addEventListener("click", () => respondToFriendRequest(friendship, "accepted"));
  } else {
    action.textContent = "Ajouter";
    action.addEventListener("click", () => restartFriendRequest(friendship, member.id, action));
  }
  card.append(action);
  return card;
}

async function loadFriendships() {
  const { data, error } = await supabase
    .from("friendships")
    .select("user_a,user_b,requested_by,status,created_at")
    .or(`user_a.eq.${currentUser.id},user_b.eq.${currentUser.id}`)
    .order("created_at", { ascending: false });
  if (error) throw error;

  friendshipRows = data ?? [];
  const ids = [...new Set(friendshipRows.flatMap((row) => [row.user_a, row.user_b]).filter((id) => id !== currentUser.id))];
  if (ids.length === 0) {
    profileById = new Map();
    return;
  }

  const { data: profiles, error: profileError } = await supabase
    .from("profiles")
    .select("id,username,display_name,avatar_path")
    .in("id", ids);
  if (profileError) throw profileError;
  profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
}

function renderFriendships() {
  const list = root.querySelector("#friend-list");
  const accepted = friendshipRows.filter((row) => row.status === "accepted");
  root.querySelector("#friend-count").textContent = String(accepted.length);
  if (chatMode === "private" && !accepted.some((row) => row.user_a === selectedFriendId || row.user_b === selectedFriendId)) {
    selectedFriendId = "";
    chatMode = "public";
    updateChatHeading();
  }
  list.replaceChildren();

  if (accepted.length === 0 && friendshipRows.length === 0) {
    list.append(element("p", "muted-copy", "Aucun contact pour le moment. Recherchez des VAs pour démarrer une discussion."));
    syncConversationSelection();
    return;
  }

  friendshipRows.forEach((row) => {
    const otherId = row.user_a === currentUser.id ? row.user_b : row.user_a;
    const member = profileById.get(otherId) ?? { id: otherId, display_name: "Membre OFM VA" };
    if (row.status === "accepted") {
      const conversation = element("button", "conversation-item conversation-friend");
      conversation.type = "button";
      conversation.dataset.chatFriendId = otherId;
      conversation.setAttribute("aria-pressed", "false");
      const avatar = element("span", "conversation-avatar");
      showAvatar(avatar, member.avatar_path, member.display_name || "");
      const copy = element("span", "conversation-copy");
      copy.append(element("strong", "", member.display_name || "Membre OFM VA"));
      copy.append(element("small", "", "Discussion privée"));
      conversation.append(avatar, copy);
      conversation.addEventListener("click", () => openPrivateChat(otherId));
      list.append(conversation);
      return;
    }

    const card = memberCard(member, row);
    card.classList.add("friend-request");
    if (row.status === "pending" && row.requested_by !== currentUser.id) {
      const decline = element("button", "text-button decline-button", "Refuser");
      decline.type = "button";
      decline.addEventListener("click", () => respondToFriendRequest(row, "declined"));
      card.append(decline);
    }
    list.append(card);
  });
  syncConversationSelection();
}

async function sendFriendRequest(memberId, button) {
  button.disabled = true;
  const [userA, userB] = pairIds(memberId);
  const { error } = await supabase.from("friendships").insert({
    user_a: userA,
    user_b: userB,
    requested_by: currentUser.id,
    status: "pending",
  });
  if (error) {
    setStatus(root.querySelector("#community-status"), `La demande n'a pas été envoyée : ${error.message}`, true);
    button.disabled = false;
    return;
  }
  await refreshFriendships();
  setStatus(root.querySelector("#community-status"), "Demande d'ami envoyée.");
}

async function restartFriendRequest(friendship, memberId, button) {
  button.disabled = true;
  const removeResult = await supabase
    .from("friendships")
    .delete()
    .eq("user_a", friendship.user_a)
    .eq("user_b", friendship.user_b);
  if (removeResult.error) {
    setStatus(root.querySelector("#community-status"), `La demande n'a pas été renouvelée : ${removeResult.error.message}`, true);
    button.disabled = false;
    return;
  }
  await sendFriendRequest(memberId, button);
}

async function respondToFriendRequest(friendship, status) {
  const { error } = await supabase
    .from("friendships")
    .update({ status })
    .eq("user_a", friendship.user_a)
    .eq("user_b", friendship.user_b);
  if (error) {
    setStatus(root.querySelector("#community-status"), `La demande n'a pas été mise à jour : ${error.message}`, true);
    return;
  }
  await refreshFriendships();
  setStatus(root.querySelector("#community-status"), status === "accepted" ? "Vous êtes maintenant amis." : "Demande refusée.");
}

async function refreshFriendships() {
  try {
    await loadFriendships();
    renderFriendships();
  } catch (error) {
    setStatus(root.querySelector("#community-status"), `Impossible de charger les connexions : ${error.message}`, true);
  }
}

async function searchMembers(event) {
  event.preventDefault();
  const results = root.querySelector("#member-results");
  const query = root.querySelector("#member-search").value.trim();
  results.replaceChildren();
  if (query.length < 2) {
    results.append(element("p", "muted-copy", "Saisissez au moins deux caractères."));
    return;
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id,username,display_name,avatar_path")
    .neq("id", currentUser.id)
    .ilike("display_name", `%${query}%`)
    .order("display_name")
    .limit(20);
  if (error) {
    results.append(element("p", "form-error-copy", `Recherche impossible : ${error.message}`));
    return;
  }
  if (!data?.length) {
    results.append(element("p", "muted-copy", "Aucun membre trouvé pour cette recherche."));
    return;
  }

  data.forEach((member) => results.append(memberCard(member, getFriendship(member.id))));
}

function openPrivateChat(friendId) {
  if (messageSendPending || editingMessageId || confirmingDeleteMessageId) return;
  selectedFriendId = friendId;
  setChatMode("private");
  root.querySelector("#chat-title").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function syncConversationSelection() {
  root.querySelectorAll("[data-chat-mode]").forEach((button) => {
    const active = button.dataset.chatMode === chatMode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  root.querySelectorAll("[data-chat-friend-id]").forEach((button) => {
    const active = chatMode === "private" && button.dataset.chatFriendId === selectedFriendId;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function updateChatHeading() {
  const profile = chatMode === "private" ? profileById.get(selectedFriendId) : null;
  root.querySelector("#chat-title").textContent = chatMode === "public"
    ? "Salon public"
    : profile?.display_name || "Message privé";
  root.querySelector("#chat-privacy").textContent = chatMode === "public"
    ? "Salon visible par les membres connectés. Mentionnez quelqu’un avec @nom affiché."
    : "Discussion privée avec un contact accepté.";
  const avatar = root.querySelector("#chat-heading-avatar");
  if (profile) {
    avatar.classList.remove("is-public");
    showAvatar(avatar, profile.avatar_path, profile.display_name || "");
  } else {
    avatar.className = "chat-heading-avatar is-public";
    avatar.innerHTML = iconMarkup("users");
  }
}

function setChatMode(nextMode) {
  if (messageSendPending || editingMessageId || confirmingDeleteMessageId) return;
  chatMode = nextMode;
  syncConversationSelection();
  updateChatHeading();
  unreadMessages[nextMode] = 0;
  updateUnreadBadge(nextMode);
  void loadMessages();
}

function updateUnreadBadge(mode) {
  const badge = root.querySelector(`[data-chat-unread="${mode}"]`);
  if (!badge) return;
  badge.textContent = unreadMessages[mode] > 99 ? "99+" : String(unreadMessages[mode]);
  badge.hidden = unreadMessages[mode] === 0;
}

function setChatNavigationDisabled(disabled) {
  root.querySelectorAll("[data-chat-mode], [data-chat-friend-id]").forEach((button) => { button.disabled = disabled; });
}

function isMentioned(messageBody) {
  const name = currentProfile.display_name?.trim();
  if (!name) return false;
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\p{L}\\p{N}_])@${escapedName}(?=$|[^\\p{L}\\p{N}_])`, "iu").test(messageBody);
}

function showChatNotification(kind, message, senderName) {
  const region = root.querySelector("#chat-notices");
  const notice = element("article", `chat-notice is-${kind}`);
  const openButton = element("button", "chat-notice-open");
  openButton.type = "button";
  openButton.append(element("strong", "", kind === "mention" ? "Vous avez été mentionné dans le salon public" : "Nouveau message privé"));
  openButton.append(element("span", "chat-notice-sender", senderName || "Membre OFM VA"));
  openButton.append(element("span", "chat-notice-preview", message.body || (message.image_path ? "Photo" : "")));
  openButton.addEventListener("click", () => {
    notice.remove();
    if (kind === "mention") {
      setChatMode("public");
      return;
    }
    openPrivateChat(message.sender_id);
  });
  const dismiss = element("button", "chat-notice-dismiss", "×");
  dismiss.type = "button";
  dismiss.setAttribute("aria-label", "Fermer la notification");
  dismiss.addEventListener("click", () => notice.remove());
  notice.append(openButton, dismiss);
  region.prepend(notice);
  while (region.children.length > 3) region.lastElementChild.remove();
  unreadMessages[kind === "mention" ? "public" : "private"] += 1;
  updateUnreadBadge(kind === "mention" ? "public" : "private");
}

async function pollIncomingMessages(isInitial = false) {
  if (notificationRequestPending) return;
  notificationRequestPending = true;
  try {
    const recentSince = new Date(Date.now() - 60_000).toISOString();
    const columns = "id,sender_id,recipient_id,body,image_path,created_at";
    const [publicResult, privateResult] = await Promise.all([
      supabase.from("messages").select(columns).is("recipient_id", null).gte("created_at", recentSince).order("created_at").limit(100),
      supabase.from("messages").select(columns).eq("recipient_id", currentUser.id).gte("created_at", recentSince).order("created_at").limit(100),
    ]);
    if (publicResult.error) throw publicResult.error;
    if (privateResult.error) throw privateResult.error;
    const messages = [...(publicResult.data ?? []), ...(privateResult.data ?? [])];
    const newMessages = messages.filter((message) => !seenMessageIds.has(message.id));
    messages.forEach((message) => {
      seenMessageIds.add(message.id);
      if (seenMessageIds.size > 500) seenMessageIds.delete(seenMessageIds.values().next().value);
    });
    if (isInitial || !newMessages.length) return;

    const senderIds = [...new Set(newMessages.map((message) => message.sender_id).filter((id) => id !== currentUser.id))];
    if (!senderIds.length) return;
    const { data: senders, error } = await supabase.from("profiles").select("id,display_name").in("id", senderIds);
    if (error) throw error;
    const names = new Map((senders ?? []).map((sender) => [sender.id, sender.display_name]));
    newMessages.forEach((message) => {
      if (message.sender_id === currentUser.id) return;
      if (message.recipient_id === currentUser.id) {
        if (chatMode !== "private" || selectedFriendId !== message.sender_id) {
          showChatNotification("private", message, names.get(message.sender_id));
        }
      } else if (message.recipient_id === null && isMentioned(message.body)) {
        showChatNotification("mention", message, names.get(message.sender_id));
      }
    });
  } catch (error) {
    setStatus(root.querySelector("#community-status"), `Impossible de vérifier les nouveaux messages : ${error.message}`, true);
  } finally {
    notificationRequestPending = false;
  }
}

async function loadMessages() {
  if (messageRequestPending || editingMessageId || confirmingDeleteMessageId) return;
  if (chatMode === "private" && !selectedFriendId) {
    const list = root.querySelector("#message-list");
    list.replaceChildren(element("p", "empty-chat", "Choisissez un ami pour ouvrir une discussion privée."));
    return;
  }

  messageRequestPending = true;
  try {
    const columns = "id,sender_id,recipient_id,body,image_path,created_at";
    if (chatMode === "public") {
      const { data, error } = await supabase
        .from("messages")
        .select(columns)
        .is("recipient_id", null)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      await renderMessages((data ?? []).reverse());
      return;
    }

    const [sentResult, receivedResult] = await Promise.all([
      supabase.from("messages").select(columns)
        .eq("sender_id", currentUser.id)
        .eq("recipient_id", selectedFriendId)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase.from("messages").select(columns)
        .eq("sender_id", selectedFriendId)
        .eq("recipient_id", currentUser.id)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    if (sentResult.error) throw sentResult.error;
    if (receivedResult.error) throw receivedResult.error;
    const messages = [...(sentResult.data ?? []), ...(receivedResult.data ?? [])]
      .sort((left, right) => left.created_at.localeCompare(right.created_at))
      .slice(-100);
    await renderMessages(messages);
  } catch (error) {
    setStatus(root.querySelector("#community-status"), `Impossible de charger les messages : ${error.message}`, true);
  } finally {
    messageRequestPending = false;
  }
}

async function renderMessages(messages) {
  if (editingMessageId) return;
  const list = root.querySelector("#message-list");
  const stayAtBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
  if (!messages.length) {
    list.replaceChildren();
    list.append(element("p", "empty-chat", chatMode === "public"
      ? "Le salon est calme pour l’instant. Lancez la discussion."
      : "Aucun message pour le moment. Envoyez le premier message."));
    return;
  }

  const senderIds = [...new Set(messages.map((message) => message.sender_id))];
  const imagePaths = [...new Set(messages.map((message) => message.image_path).filter(Boolean))];
  const now = Date.now();
  const pathsToSign = imagePaths.filter((path) => (messageImageUrls.get(path)?.expiresAt ?? 0) <= now + 30_000);
  if (pathsToSign.length) {
    const { data: signedImages, error: imageError } = await supabase
      .storage
      .from(chatMediaBucket)
      .createSignedUrls(pathsToSign, 300);
    if (imageError) throw imageError;
    signedImages?.forEach(({ path, signedUrl }) => {
      if (path && signedUrl) messageImageUrls.set(path, { url: signedUrl, expiresAt: now + 270_000 });
    });
    const unavailable = imagePaths.filter((path) => (messageImageUrls.get(path)?.expiresAt ?? 0) <= Date.now());
    if (unavailable.length) {
      setStatus(root.querySelector("#community-status"), `${unavailable.length} photo${unavailable.length > 1 ? "s" : ""} ne peut${unavailable.length > 1 ? "vent" : ""} pas être chargée${unavailable.length > 1 ? "s" : ""}.`, true);
    }
  }
  const { data: senders, error } = await supabase.from("profiles").select("id,display_name,avatar_path").in("id", senderIds);
  if (error) throw error;
  const profiles = new Map((senders ?? []).map((sender) => [sender.id, sender]));
  if (editingMessageId) return;
  list.replaceChildren();
  messages.forEach((message) => {
    const row = element("article", `message-row${message.sender_id === currentUser.id ? " is-mine" : ""}`);
    const sender = profiles.get(message.sender_id);
    const avatar = element("span", "message-avatar");
    showAvatar(avatar, sender?.avatar_path, sender?.display_name || "");
    row.append(avatar);
    const bubble = element("div", "message-bubble");
    const meta = element("div", "message-meta");
    meta.append(element("strong", "", message.sender_id === currentUser.id ? "Vous" : sender?.display_name || "Membre"));
    const date = new Date(message.created_at);
    meta.append(element("time", "", Number.isNaN(date.valueOf()) ? "" : new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(date)));
    bubble.append(meta);
    if (message.body) bubble.append(element("p", "", message.body));
    if (message.image_path) {
      const signedImage = messageImageUrls.get(message.image_path);
      if (signedImage && signedImage.expiresAt > Date.now()) {
        const imageLink = element("a", "message-image-link");
        imageLink.href = signedImage.url;
        imageLink.target = "_blank";
        imageLink.rel = "noopener noreferrer";
        imageLink.setAttribute("aria-label", "Ouvrir la photo envoyée");
        const image = element("img", "message-image");
        image.src = signedImage.url;
        image.alt = `Photo envoyée par ${sender?.display_name || "un membre"}`;
        image.loading = "lazy";
        image.decoding = "async";
        imageLink.append(image);
        bubble.append(imageLink);
      } else {
        bubble.append(element("p", "message-image-unavailable", "Photo indisponible."));
      }
    }
    if (message.sender_id === currentUser.id) {
      const actions = element("div", "message-actions");
      const edit = element("button", "message-action", "Modifier");
      edit.type = "button";
      edit.addEventListener("click", () => beginMessageEdit(message, bubble, meta));
      const remove = element("button", "message-action is-destructive", "Supprimer");
      remove.type = "button";
      remove.addEventListener("click", () => beginMessageDelete(message, bubble, actions));
      actions.append(edit, remove);
      meta.append(actions);
    }
    row.append(bubble);
    list.append(row);
  });
  if (stayAtBottom) list.scrollTop = list.scrollHeight;
}

function beginMessageEdit(message, bubble, meta) {
  if (editingMessageId) return;
  editingMessageId = message.id;
  setChatNavigationDisabled(true);
  meta.querySelector(".message-actions")?.remove();
  const form = element("form", "message-edit-form");
  const input = element("textarea", "message-edit-input");
  input.value = message.body;
  input.rows = 3;
  input.maxLength = 2000;
  input.required = !message.image_path;
  input.setAttribute("aria-label", "Modifier le texte du message");
  const actions = element("div", "message-edit-actions");
  const save = element("button", "message-action is-primary", "Enregistrer");
  save.type = "submit";
  const cancel = element("button", "message-action", "Annuler");
  cancel.type = "button";
  cancel.addEventListener("click", () => {
    editingMessageId = null;
    setChatNavigationDisabled(false);
    void loadMessages();
  });
  actions.append(save, cancel);
  form.append(input, actions);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const body = input.value.trim();
    if (!body && !message.image_path) {
      setStatus(root.querySelector("#community-status"), "Un message sans photo ne peut pas être vide.", true);
      return;
    }
    save.disabled = true;
    let result;
    try {
      result = await supabase
        .from("messages")
        .update({ body })
        .eq("id", message.id)
        .eq("sender_id", currentUser.id)
        .select("id")
        .maybeSingle();
    } catch (error) {
      save.disabled = false;
      setStatus(root.querySelector("#community-status"), `Le message n'a pas pu être modifié : ${error instanceof Error ? error.message : "erreur réseau inconnue"}`, true);
      return;
    }
    const { data, error } = result;
    if (error || !data) {
      save.disabled = false;
      setStatus(root.querySelector("#community-status"), error
        ? `Le message n'a pas pu être modifié : ${error.message}`
        : "Ce message n'est plus disponible ou ne vous appartient pas.", true);
      return;
    }
    editingMessageId = null;
    setChatNavigationDisabled(false);
    setStatus(root.querySelector("#community-status"), "Le message a été modifié.");
    await loadMessages();
  });
  bubble.replaceChildren(meta, form);
  input.focus();
}

function beginMessageDelete(message, bubble, actions) {
  if (confirmingDeleteMessageId || editingMessageId) return;
  confirmingDeleteMessageId = message.id;
  setChatNavigationDisabled(true);
  const meta = actions.parentElement;

  const confirmation = element("div", "message-delete-confirmation");
  confirmation.setAttribute("role", "group");
  confirmation.setAttribute("aria-label", "Confirmer la suppression du message");
  confirmation.append(element("p", "message-delete-prompt", "Supprimer définitivement ce message ?"));

  const controls = element("div", "message-edit-actions");
  const cancel = element("button", "message-action", "Annuler");
  cancel.type = "button";
  cancel.addEventListener("click", () => {
    confirmingDeleteMessageId = null;
    confirmation.remove();
    meta.append(actions);
    setChatNavigationDisabled(false);
    actions.querySelector(".is-destructive")?.focus();
  });

  const confirm = element("button", "message-action is-destructive", "Supprimer");
  confirm.type = "button";
  confirm.addEventListener("click", async () => {
    if (confirm.disabled) return;
    confirm.disabled = true;
    cancel.disabled = true;
    confirm.textContent = "Suppression…";
    try {
      await deleteMessage(message);
    } finally {
      confirmingDeleteMessageId = null;
      setChatNavigationDisabled(false);
      await loadMessages();
    }
  });

  controls.append(cancel, confirm);
  confirmation.append(controls);
  actions.remove();
  bubble.append(confirmation);
  cancel.focus();
}

async function removeChatImage(path) {
  try {
    const { error } = await supabase.storage.from(chatMediaBucket).remove([path]);
    return error;
  } catch (error) {
    return error instanceof Error ? error : new Error("erreur réseau inconnue");
  }
}

async function deleteMessage(message) {
  let result;
  try {
    result = await supabase
      .from("messages")
      .delete()
      .eq("id", message.id)
      .eq("sender_id", currentUser.id)
      .select("id,image_path")
      .maybeSingle();
  } catch (error) {
    setStatus(root.querySelector("#community-status"), `Le message n'a pas pu être supprimé : ${error instanceof Error ? error.message : "erreur réseau inconnue"}`, true);
    return;
  }
  const { data, error } = result;
  if (error) {
    setStatus(root.querySelector("#community-status"), `Le message n'a pas pu être supprimé : ${error.message}`, true);
    return;
  }
  if (!data) {
    setStatus(root.querySelector("#community-status"), "Ce message n'est plus disponible ou ne vous appartient pas.", true);
    return;
  }
  if (data.image_path) {
    const cleanupError = await removeChatImage(data.image_path);
    messageImageUrls.delete(data.image_path);
    if (cleanupError) {
      setStatus(root.querySelector("#community-status"), `Le message a été supprimé, mais sa photo n'a pas pu être supprimée du stockage : ${cleanupError.message}`, true);
      await loadMessages();
      return;
    }
  }
  setStatus(root.querySelector("#community-status"), "Le message a été supprimé.");
  await loadMessages();
}

function clearMessageImageSelection() {
  const input = root.querySelector("#message-image");
  const preview = root.querySelector("#message-attachment-preview");
  input.value = "";
  preview.replaceChildren();
  preview.hidden = true;
  if (messageImagePreviewUrl) URL.revokeObjectURL(messageImagePreviewUrl);
  messageImagePreviewUrl = "";
}

function previewMessageImage(file) {
  const preview = root.querySelector("#message-attachment-preview");
  if (messageImagePreviewUrl) URL.revokeObjectURL(messageImagePreviewUrl);
  messageImagePreviewUrl = URL.createObjectURL(file);
  preview.replaceChildren();
  const image = element("img", "message-attachment-thumbnail");
  image.src = messageImagePreviewUrl;
  image.alt = "Aperçu de la photo à envoyer";
  const filename = element("span", "message-attachment-name", file.name);
  const remove = element("button", "message-action", "Retirer");
  remove.type = "button";
  remove.addEventListener("click", clearMessageImageSelection);
  preview.append(image, filename, remove);
  preview.hidden = false;
}

async function sendMessage(event) {
  event.preventDefault();
  const bodyInput = root.querySelector("#message-body");
  const body = bodyInput.value.trim();
  const imageInput = root.querySelector("#message-image");
  const imageFile = imageInput.files?.[0] ?? null;
  if (!body && !imageFile) {
    setStatus(root.querySelector("#community-status"), "Écrivez un message ou ajoutez une photo.", true);
    return;
  }
  if (imageFile && !isSupportedImage(imageFile)) {
    setStatus(root.querySelector("#community-status"), "Choisissez une image JPG, PNG, WebP ou AVIF de 5 Mo maximum.", true);
    return;
  }
  const messageMode = chatMode;
  const recipientId = messageMode === "private" ? selectedFriendId : null;
  if (messageMode === "private" && !recipientId) {
    setStatus(root.querySelector("#community-status"), "Choisissez un ami avant d'envoyer un message privé.", true);
    return;
  }

  const submit = root.querySelector("#send-message");
  messageSendPending = true;
  submit.disabled = true;
  bodyInput.disabled = true;
  imageInput.disabled = true;
  setChatNavigationDisabled(true);
  root.querySelectorAll("#message-attachment-preview button").forEach((button) => { button.disabled = true; });
  let imagePath = "";
  try {
    if (imageFile) {
      imagePath = `messages/${currentUser.id}/${crypto.randomUUID()}.${imageExtensions.get(imageFile.type)}`;
      const { error: uploadError } = await supabase.storage.from(chatMediaBucket).upload(imagePath, imageFile, {
        cacheControl: "3600",
        contentType: imageFile.type,
        upsert: false,
      });
      if (uploadError) throw new Error(`La photo n'a pas pu être envoyée : ${uploadError.message}`);
    }
    const { error } = await supabase.from("messages").insert({
      sender_id: currentUser.id,
      recipient_id: recipientId,
      body,
      image_path: imagePath,
    });
    if (error) {
      const cleanupError = imagePath ? await removeChatImage(imagePath) : null;
      imagePath = "";
      const cleanupMessage = cleanupError ? ` La photo temporaire n'a pas pu être supprimée : ${cleanupError.message}` : "";
      throw new Error(`Le message n'a pas été envoyé : ${error.message}${cleanupMessage}`);
    }
    imagePath = "";
    bodyInput.value = "";
    clearMessageImageSelection();
    setStatus(root.querySelector("#community-status"), "");
    await loadMessages();
  } catch (error) {
    let cleanupMessage = "";
    if (imagePath) {
      const cleanupError = await removeChatImage(imagePath);
      if (cleanupError) cleanupMessage = ` La photo temporaire n'a pas pu être supprimée : ${cleanupError.message}`;
      imagePath = "";
    }
    setStatus(root.querySelector("#community-status"), `Le message n'a pas pu être envoyé : ${error instanceof Error ? error.message : "erreur inconnue"}${cleanupMessage}`, true);
  } finally {
    messageSendPending = false;
    submit.disabled = false;
    bodyInput.disabled = false;
    imageInput.disabled = false;
    setChatNavigationDisabled(false);
  }
}

async function initializeCommunity() {
  root.querySelector("#member-search-form").addEventListener("submit", searchMembers);
  root.querySelector("#message-form").addEventListener("submit", sendMessage);
  root.querySelector("#message-image").addEventListener("change", (event) => {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    if (!isSupportedImage(file)) {
      clearMessageImageSelection();
      setStatus(root.querySelector("#community-status"), "Choisissez une image JPG, PNG, WebP ou AVIF de 5 Mo maximum.", true);
      return;
    }
    previewMessageImage(file);
    setStatus(root.querySelector("#community-status"), "");
  });
  root.querySelector("#refresh-chat").addEventListener("click", loadMessages);
  root.querySelectorAll("[data-chat-mode]").forEach((button) => {
    button.addEventListener("click", () => setChatMode(button.dataset.chatMode));
  });
  try {
    await loadFriendships();
    renderFriendships();
    await loadMessages();
    await pollIncomingMessages(true);
    refreshTimer = window.setInterval(() => {
      void loadMessages();
      void pollIncomingMessages();
    }, 6000);
    window.addEventListener("pagehide", () => window.clearInterval(refreshTimer), { once: true });
  } catch (error) {
    setStatus(root.querySelector("#community-status"), `Impossible de charger la communauté : ${error.message}`, true);
  }
}

function renderPlatformPicker() {
  const picker = root.querySelector("#network-picker");
  const selectionCount = root.querySelector("#network-selection-count");

  function updateSelection() {
    const count = selectedPlatforms.size;
    picker.querySelectorAll(".network-choice").forEach((choice) => {
      const active = selectedPlatforms.has(choice.dataset.platform);
      choice.classList.toggle("is-selected", active);
      choice.setAttribute("aria-pressed", String(active));
      choice.disabled = count >= 3 && !active;
    });
    selectionCount.textContent = count === 0
      ? "Aucune option sélectionnée"
      : `${count} ${count === 1 ? "option sélectionnée" : "options sélectionnées"}`;
  }

  platforms.forEach((platform) => {
    const button = element("button", "network-choice");
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    button.dataset.platform = platform.id;
    button.append(renderPlatformMark(platform));
    button.append(element("span", "", platform.label));
    button.addEventListener("click", () => {
      if (selectedPlatforms.has(platform.id)) {
        selectedPlatforms.delete(platform.id);
      } else if (selectedPlatforms.size < 3) {
        selectedPlatforms.add(platform.id);
      } else {
        setStatus(root.querySelector("#admin-status"), "Vous pouvez sélectionner au maximum 3 options.", true);
        return;
      }
      setStatus(root.querySelector("#admin-status"), "");
      updateSelection();
    });
    picker.append(button);
  });
  updateSelection();
  return updateSelection;
}

async function initializeAdmin() {
  const form = root.querySelector("#offer-form");
  const status = root.querySelector("#admin-status");
  const updatePlatformSelection = renderPlatformPicker();
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setStatus(status, "");
    const link = safeHttpUrl(root.querySelector("#offer-link").value.trim());
    if (!link) {
      setStatus(status, "Saisissez une adresse Web commençant par http:// ou https://.", true);
      return;
    }

    const button = form.querySelector('button[type="submit"]');
    const title = root.querySelector("#offer-title").value.trim();
    const description = root.querySelector("#offer-description").value.trim();
    if (title.length < 3 || description.length < 10) {
      setStatus(status, "Ajoutez un titre d'au moins 3 caractères et une description d'au moins 10 caractères.", true);
      return;
    }
    const selected = [...selectedPlatforms];
    if (selected.length < 1 || selected.length > 3) {
      setStatus(status, "Sélectionnez de 1 à 3 réseaux sociaux ou postes.", true);
      return;
    }
    button.disabled = true;
    const { error } = await supabase.from("offers").insert({
      title,
      description,
      platform: selected[0],
      platforms: selected,
      link,
      created_by: currentUser.id,
    });
    button.disabled = false;
    if (error) {
      setStatus(status, `L'offre n'a pas été publiée : ${error.message}`, true);
      return;
    }
    form.reset();
    selectedPlatforms.clear();
    updatePlatformSelection();
    setStatus(status, "L'offre a été publiée et apparaît dans le tableau des opportunités.");
    await loadAdminOffers();
  });
  await initializeSiteBranding();
  await loadAdminOffers();
  await initializeAdminLoginAnalytics();
}

async function updateLoginPresence() {
  try {
    const { error } = await supabase.functions.invoke("record-login-presence", { body: {} });
    if (error) throw error;
    presenceErrorReported = false;
    const presenceStatus = root.querySelector("#admin-presence-status");
    if (presenceStatus) setStatus(presenceStatus, "");
    return true;
  } catch (error) {
    const presenceStatus = root.querySelector("#admin-presence-status");
    if (presenceStatus) {
      setStatus(presenceStatus, "Le suivi de présence Supabase n’est pas opérationnel. Vérifiez le déploiement de la fonction record-login-presence.", true);
    } else if (!presenceErrorReported) {
      console.error("La présence de connexion n’a pas pu être enregistrée :", error instanceof Error ? error.message : "erreur réseau inconnue");
    }
    presenceErrorReported = true;
    return false;
  }
}

async function initializeLoginPresence() {
  await updateLoginPresence();
  presenceTimer = window.setInterval(() => {
    void updateLoginPresence();
  }, 60_000);
  window.addEventListener("pagehide", () => window.clearInterval(presenceTimer), { once: true });
}

function countryName(countryCode) {
  if (!countryCode) return "Pays indisponible";
  try {
    return new Intl.DisplayNames(["fr"], { type: "region" }).of(countryCode) || countryCode;
  } catch {
    return countryCode;
  }
}

async function loadAdminLoginAnalytics() {
  if (adminAnalyticsRequestPending) return;
  adminAnalyticsRequestPending = true;
  const count = root.querySelector("#admin-active-user-count");
  const chart = root.querySelector("#admin-country-chart");
  const updated = root.querySelector("#admin-analytics-updated");
  const status = root.querySelector("#admin-analytics-status");
  try {
    const { data, error } = await supabase.rpc("admin_login_country_stats");
    if (error) throw error;

    setStatus(status, "");
    const countries = (data ?? []).map(({ country_code: countryCode, active_users: activeUsers }) => ({
      label: countryName(countryCode),
      total: Number(activeUsers),
    }));
    const activeTotal = countries.reduce((total, country) => total + country.total, 0);
    count.textContent = String(activeTotal);
    chart.replaceChildren();
    if (!countries.length) {
      chart.append(element("p", "muted-copy", "Aucun membre actif pour le moment."));
    } else {
      countries
        .sort((left, right) => right.total - left.total || left.label.localeCompare(right.label, "fr"))
        .forEach(({ label, total }) => {
          const row = element("div", "admin-country-row");
          const name = element("strong", "admin-country-name", label);
          const track = element("span", "admin-country-track");
          const bar = element("span", "admin-country-bar");
          bar.style.setProperty("--bar-scale", String(Math.max(0.04, total / activeTotal)));
          track.append(bar);
          row.append(name, track, element("span", "admin-country-count", String(total)));
          chart.append(row);
        });
    }
    updated.textContent = `Actualisé à ${new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date())}.`;
  } catch (error) {
    setStatus(status, `Impossible de charger les statistiques de présence : ${error instanceof Error ? error.message : "erreur réseau inconnue"}`, true);
  } finally {
    adminAnalyticsRequestPending = false;
  }
}

async function initializeAdminLoginAnalytics() {
  root.querySelector("#refresh-admin-analytics").addEventListener("click", () => {
    void loadAdminLoginAnalytics();
  });
  await loadAdminLoginAnalytics();
  adminAnalyticsTimer = window.setInterval(() => {
    void loadAdminLoginAnalytics();
  }, 15_000);
  window.addEventListener("pagehide", () => window.clearInterval(adminAnalyticsTimer), { once: true });
}

async function loadAdminOffers() {
  const list = root.querySelector("#admin-offer-list");
  const count = root.querySelector("#admin-offer-count");
  const { data, error } = await supabase
    .from("offers")
    .select("id,title,platform,platforms,view_count,created_at")
    .order("created_at", { ascending: false });
  if (error) {
    setStatus(currentPageStatus, `Impossible de charger les offres : ${error.message}`, true);
    return;
  }
  count.textContent = String(data?.length ?? 0);
  list.replaceChildren();
  if (!data?.length) {
    list.append(element("p", "muted-copy", "Aucune offre publiée pour le moment."));
    return;
  }

  data.forEach((offer) => {
    const row = element("article", "admin-offer-row");
    const details = element("div", "admin-offer-details");
    details.append(renderPlatformBadges(offerPlatformIds(offer), "admin-network-badges"));
    details.append(element("strong", "", offer.title));
    details.append(element("span", "admin-offer-views", `${formatMemberCount(offer.view_count)} ont consulté l'offre`));
    row.append(details);
    const remove = element("button", "icon-button delete-offer");
    remove.append(createIcon("trash"));
    remove.type = "button";
    remove.setAttribute("aria-label", `Supprimer l’offre ${offer.title}`);
    remove.addEventListener("click", async () => {
      if (!window.confirm(`Supprimer « ${offer.title} » ?`)) return;
      const { error: deleteError } = await supabase.from("offers").delete().eq("id", offer.id);
      if (deleteError) {
        setStatus(currentPageStatus, `L'offre n'a pas été supprimée : ${deleteError.message}`, true);
        return;
      }
      await loadAdminOffers();
    });
    row.append(remove);
    list.append(row);
  });
}

async function initializeSettings() {
  root.querySelector("#settings-email").textContent = currentUser.email ?? "Adresse non disponible";
  root.querySelector("#settings-signout").addEventListener("click", signOut);
  root.querySelector("#password-update-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const status = root.querySelector("#settings-status");
    const password = root.querySelector("#new-password").value;
    const confirmPassword = root.querySelector("#confirm-password").value;
    if (password !== confirmPassword) {
      setStatus(status, "Les deux mots de passe ne correspondent pas.", true);
      return;
    }

    const button = event.currentTarget.querySelector('button[type="submit"]');
    button.disabled = true;
    const { error } = await supabase.auth.updateUser({ password });
    button.disabled = false;
    if (error) {
      setStatus(status, `Le mot de passe n'a pas été modifié : ${error.message}`, true);
      return;
    }
    event.currentTarget.reset();
    setStatus(status, "Votre mot de passe a été modifié.");
  });
}

async function start() {
  if (!isSupabaseConfigured()) {
    pageError("La connexion à Supabase n'est pas configurée. Vérifiez config.js avant d'ouvrir l'espace membre.");
    return;
  }
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    pageError(`Impossible de vérifier votre session : ${error.message}`);
    return;
  }
  if (!data.session?.user) {
    window.location.replace(pageUrl("index.html"));
    return;
  }

  sessionStorage.removeItem("ofm-va-pending-signup-email");
  currentUser = data.session.user;
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id,username,display_name,avatar_path,role")
    .eq("id", currentUser.id)
    .maybeSingle();
  if (profileError || !profile) {
    pageError("Le schéma des profils et des pages membres n'est pas encore installé. Exécutez supabase-schema.sql dans le SQL Editor de votre projet Supabase.");
    return;
  }
  currentProfile = profile;
  if (page === "admin" && currentProfile.role !== "admin") {
    window.location.replace(pageUrl("dashboard.html"));
    return;
  }

  renderShell();
  void initializeLoginPresence();
  if (page !== "admin") {
    const brandError = await loadSiteLogo(supabase, root);
    if (brandError) setStatus(currentPageStatus, `Impossible de charger le logo du site : ${brandError.message}`, true);
  }
  if (page === "offers") await initializeOffers();
  if (page === "profile") await initializeProfile();
  if (page === "community") await initializeCommunity();
  if (page === "settings") await initializeSettings();
  if (page === "admin") await initializeAdmin();
}

start().catch((error) => {
  pageError(`L'espace membre n'a pas pu démarrer : ${error instanceof Error ? error.message : "erreur inconnue"}`);
});
