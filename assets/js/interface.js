/* Comportements communs à toutes les pages : fenêtres,
   petites aides « ? », menu téléphone. Aucune fenêtre ne s’ouvre toute seule. */
(function () {
  "use strict";

  var menuBouton = document.querySelector("[data-menu-bouton]");
  var menuVoile = document.querySelector("[data-menu-voile]");

  /* ---------- Menu téléphone ---------- */
  function menuOuvert() {
    return menuBouton && menuBouton.getAttribute("aria-expanded") === "true";
  }
  function basculerMenu(ouvrir) {
    if (!menuBouton || !menuVoile) return;
    menuBouton.setAttribute("aria-expanded", ouvrir ? "true" : "false");
    menuBouton.setAttribute("aria-label", ouvrir ? "Fermer le menu" : "Ouvrir le menu");
    menuVoile.hidden = !ouvrir;
  }
  if (menuBouton) {
    menuBouton.addEventListener("click", function () { basculerMenu(!menuOuvert()); });
  }
  if (menuVoile) {
    // Toucher le voile, en dehors du panneau, ferme le menu.
    menuVoile.addEventListener("click", function (e) {
      if (e.target === menuVoile) basculerMenu(false);
    });
  }

  /* ---------- Mesure d’audience : window.suivi(nom, donnees) ----------
     Envoie un événement à Umami (balise posée en production seulement, voir baseof.html).
     Ne fait rien si Umami est absent (site local, « Do Not Track », bloqueur) et ne bloque jamais la page.
     Données : uniquement des valeurs fixes du site, jamais une saisie du visiteur.
     Liste des événements : README.md, partie « Mesure d’audience ». */
  window.suivi = function (nom, donnees) {
    try {
      if (window.umami && typeof window.umami.track === "function") window.umami.track(nom, donnees);
    } catch (e) { /* la mesure ne doit jamais gêner la page */ }
  };

  /* ---------- Fenêtres ---------- */
  function ouvrirFenetre(id) {
    var f = document.getElementById(id);
    if (!f || typeof f.showModal !== "function") return;
    basculerMenu(false);
    if (!f.open) {
      f.showModal();
      // Fenêtre suivie (attribut data-suivi = nom de l’événement Umami).
      if (f.getAttribute("data-suivi")) window.suivi(f.getAttribute("data-suivi"));
      // Le lecteur d’écran annonce le titre ; aucun bouton n’est encadré d’office,
      // sauf si la fenêtre désigne elle-même un élément (attribut autofocus).
      if (!f.querySelector("[autofocus]")) f.focus();
    }
  }
  function fermerFenetre(f) {
    if (f && f.open) f.close();
  }

  document.addEventListener("click", function (e) {
    var cible = e.target.closest("[data-ouvrir]");
    if (cible) {
      var avant = cible.getAttribute("data-fermer-avant");
      if (avant) fermerFenetre(document.getElementById(avant));
      ouvrirFenetre(cible.getAttribute("data-ouvrir"));
      return;
    }
    var fermer = e.target.closest("[data-fermer]");
    if (fermer) {
      fermerFenetre(fermer.closest("dialog"));
      return;
    }
    // Clic sur le voile d’une fenêtre (hors de son contenu) : fermeture.
    if (e.target.tagName === "DIALOG" && e.target.open) {
      var r = e.target.getBoundingClientRect();
      var dedans = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!dedans) fermerFenetre(e.target);
    }
  });

  /* ---------- Petites aides « ? » à côté des titres ---------- */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-bascule]");
    if (!b) return;
    var zone = document.getElementById(b.getAttribute("aria-controls"));
    if (!zone) return;
    var ouvrir = zone.hidden;
    zone.hidden = !ouvrir;
    b.setAttribute("aria-expanded", ouvrir ? "true" : "false");
  });

  /* ---------- Touche Échap : ferme le menu téléphone ---------- */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && menuOuvert()) {
      basculerMenu(false);
      menuBouton.focus();
    }
  });

  /* ---------- Liens externes : nouvelle fenêtre ---------- */
  document.querySelectorAll('a[href^="http"]').forEach(function (a) {
    if (a.host === location.host) return;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    if (!a.querySelector(".visuellement-cache")) {
      var s = document.createElement("span");
      s.className = "visuellement-cache";
      s.textContent = " (nouvelle fenêtre)";
      a.appendChild(s);
    }
  });

  window.Interface = { ouvrirFenetre: ouvrirFenetre, fermerFenetre: fermerFenetre };

  /* Outils de calcul (partials/outils/*.html, racine [data-outil]) : premier calcul valide fait par le visiteur,
     compté une fois par outil et par visite (le calcul affiché à l’ouverture ne compte pas, ni les valeurs saisies). */
  var outilsComptes = {};
  document.addEventListener("input", function (e) {
    var racine = e.target.closest && e.target.closest("[data-outil]");
    if (!racine) return;
    var nom = racine.getAttribute("data-outil");
    if (outilsComptes[nom]) return;
    setTimeout(function () {
      // Zone d’erreur la plus proche du champ (un outil à onglets a une zone par onglet).
      var n = e.target.parentElement;
      while (n && n !== racine.parentElement && !n.querySelector("[data-erreur]")) n = n.parentElement;
      var erreur = n && n.querySelector("[data-erreur]");
      if (erreur && !erreur.hidden) return;
      outilsComptes[nom] = true;
      window.suivi("outil-calcul", { outil: nom });
    }, 0);
  });
  document.addEventListener("click", function (e) {
    var exemple = e.target.closest && e.target.closest("[data-outil] [data-exemple]");
    if (exemple) window.suivi("outil-exemple", { outil: exemple.closest("[data-outil]").getAttribute("data-outil") });
    // Modèles à télécharger des fiches Ressources (shortcode telecharger) : le nom du PDF du site.
    var pdf = e.target.closest && e.target.closest(".telecharger a[download]");
    if (pdf) window.suivi("telechargement", { fichier: pdf.getAttribute("href").split("/").pop() });
  });

  /* Aide repliable en haut de page (partials/aide-page.html) : ouverture comptée. */
  Array.prototype.forEach.call(document.querySelectorAll("details[data-aide]"), function (d) {
    d.addEventListener("toggle", function () { if (d.open) window.suivi("aide-ouverte", { page: d.getAttribute("data-aide") }); });
  });

  /* Retour en haut de la page : visible dès que le menu (en-tête) est sorti de l'écran. */
  (function () {
    var haut = document.querySelector("[data-haut-page]");
    if (!haut) return;
    var entete = document.querySelector(".en-tete");
    var maj = function () { haut.hidden = window.scrollY < (entete ? entete.offsetHeight : window.innerHeight * 0.8); };
    window.addEventListener("scroll", maj, { passive: true });
    maj();
    haut.addEventListener("click", function (e) {
      e.preventDefault();
      var doux = !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      window.scrollTo({ top: 0, behavior: doux ? "smooth" : "auto" });
      var principal = document.getElementById("contenu");
      if (principal) principal.focus({ preventScroll: true });
    });
  })();

  /* Barre « Mon suivi » : une phrase d'humour au hasard, précédée de « J-45 » si la date d'examen est renseignée. */
  (function () {
    var zone = document.querySelector("[data-barre-suivi]");
    if (!zone) return;
    var phrases = [];
    try { phrases = JSON.parse(zone.getAttribute("data-phrases")) || []; } catch (e) { /* phrase par défaut */ }
    var texte = phrases.length ? phrases[Math.floor(Math.random() * phrases.length)] : zone.textContent;
    try {
      var examen = localStorage.getItem("ptmf1:examen");
      if (examen && /^\d{4}-\d{2}-\d{2}$/.test(examen)) {
        var d = new Date(), p = examen.split("-");
        var n = Math.round((new Date(+p[0], p[1] - 1, +p[2]) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
        if (n > 0) texte = "J-" + n + " · " + texte;
        else if (n === 0) texte = "Jour J · " + texte;
      }
    } catch (e) { /* stockage indisponible */ }
    zone.textContent = texte;
  })();

  /* Avis « version mobile » : sur téléphone (600 px au plus), une fois par rubrique du menu et par session
     (clé de session ptmf1-avis-mobile : liste des rubriques déjà vues). Une rubrique = l’entrée active du menu
     principal (MFT pour Flashcard, Mindmaps et Accidents, qui y sont rattachées), sinon le premier segment de l’adresse. */
  (function () {
    var avis = document.getElementById("fenetre-avis-mobile");
    // L’accueil est pensé pour le téléphone : pas d’avertissement.
    if (document.querySelector(".accueil-hero")) return;
    if (!avis || !window.matchMedia || !window.matchMedia("(max-width: 600px)").matches) return;
    var actif = document.querySelector(".nav__lien--actif");
    var rubrique = actif ? actif.getAttribute("href") : "/" + (location.pathname.split("/")[1] || "");
    try {
      var vues = JSON.parse(sessionStorage.getItem("ptmf1-avis-mobile") || "[]");
      if (!Array.isArray(vues)) vues = [];
      if (vues.indexOf(rubrique) >= 0) return;
      vues.push(rubrique);
      sessionStorage.setItem("ptmf1-avis-mobile", JSON.stringify(vues));
    } catch (e) { return; } // stockage indisponible : on n'insiste pas
    ouvrirFenetre("fenetre-avis-mobile");
  })();
})();
