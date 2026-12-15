# CRM MAXIS

CRM interne de MAXIS (données partagées entre ordinateur et téléphone via Supabase) : entreprises et contacts, pipeline, affaires, devis et factures (acompte 30 %, solde 70 %), documents et impression.

Une seule page (`index.html`), sans serveur ni installation.

## Mise en ligne sur Netlify

1. Sur netlify.com : « Add new site » → « Import an existing project » → GitHub → `crmmaxis`.
2. Paramètres de build : laisser vides. Dossier de publication : `/` (racine).
3. Déployer. Le site est alors accessible à l'adresse Netlify.

## Où sont enregistrées les données

- **En ligne sur Netlify** : les fiches sont stockées dans le navigateur de l'appareil utilisé (localStorage), les fichiers joints dans IndexedDB. Rien n'est partagé entre appareils ou navigateurs.
- **Dans l'espace Claude** (page publiée depuis Claude) : les données sont dans la base partagée de l'espace.

Dans les deux cas, fais régulièrement une **sauvegarde** : Réglages → « Exporter (JSON) ». Pour restaurer sur un autre navigateur, utilise « Importer une sauvegarde ». Les fichiers joints ne sont pas inclus dans l'export.

## Réglages à compléter

Onglet **Réglages** : raison sociale, statut juridique, SIRET, immatriculation, adresse, email, téléphone et mention TVA. Ces informations apparaissent sur les devis et factures imprimés.

## Sécurité

Un site Netlify est public : toute personne qui connaît l'adresse peut ouvrir la page. Les données restent dans le navigateur, mais la page elle-même est visible. Pour la protéger, active le mot de passe du site dans Netlify (Site settings → Visitor access → Password protection, offre payante) ou garde le dépôt et le site en privé.

## Fonctionnalités

- Interface aux couleurs MAXIS : barre de navigation en verre dépoli avec pastille Signal animée, recherche rapide (⌘K ou Ctrl K), changement de page en fondu, chiffres qui défilent, apparitions en cascade (désactivées si le système demande moins d'animations).
- Chaque panneau reprend le même style : pipeline avec cartes à monogramme et glisser-déposer animé, tableaux qui apparaissent en cascade, demandes du site en cartes, statuts colorés pour devis et factures, documents avec filtres, fiche entreprise en tiroir latéral avec raccourcis vers ses sections.
- Tableau de bord : prochaine action, relances dues, pipeline par étape, tuiles d'accès aux panneaux, encaissé sur 6 mois, taux de conversion.
- Pipeline en colonnes : glisser-déposer ou changement d'étape depuis la carte.
- Fiches entreprises : contacts, échanges, affaires, devis et factures, documents.
- Devis et factures : numérotation automatique, lignes détaillées (désignation, détail, quantité, prix HT), remise client en pourcentage, impression au format du devis MAXIS. Un devis ne propose que les affaires de l'entreprise choisie. Une facture (acompte 30 %, solde 70 % ou facture complète) se crée obligatoirement à partir d'un devis de l'entreprise : l'acompte et le solde se calculent sur le total HT du devis, la facture complète reprend ses lignes et sa remise.
- Remise client : pourcentage saisi sur la fiche entreprise, repris automatiquement sur chaque nouveau devis ou facture (modifiable).
- Synchronisation : entreprises, contacts, échanges, affaires, devis, factures, réglages dans Supabase (`supabase/crm-sync.sql`), fichiers joints dans le stockage privé `crm-files`. Connexion par code reçu par email.
- Demandes du site : onglet « Demandes », connexion par code reçu par email, création de fiche depuis une demande. Les demandes viennent de la table `demandes` du projet Supabase (schéma dans `supabase/schema.sql`).
- Notifications push sur téléphone (application installée sur l'écran d'accueil) à chaque nouvelle demande : service worker `sw.js` et fonction `supabase/functions/notify-demande`.
- Icônes : favicon, icône d'application (écran d'accueil iPhone et Android) et manifeste web.
- Documents : bibliothèque par catégorie, rattachement à une entreprise. Chaque devis et chaque facture y apparaît automatiquement, avec filtres (entreprise, catégorie, statut, montant, période) et tri.
- Raccourcis : Échap ferme une fiche ; le bouton Thème règle clair, sombre ou automatique.

## Tests

Le fonctionnement a été vérifié sur 35 parcours (création, modification, suppression, pipeline, facturation, documents, impression, export) dans un navigateur headless.

## Hébergement Cloudflare (branche `cloudflare-api`)

Le CRM est servi par un Worker Cloudflare (`crmmaxis`) qui contient `src/worker.js` et la base D1 `crmmaxis` (liaison `DB`).
- Connexion : mot de passe défini dans le secret `CRM_PASSWORD` (Workers, crmmaxis, Paramètres, Variables et secrets).
- Données : API `/api/data/<collection>` sur D1, aucune clé Supabase pour ces données.
- Le déploiement se fait à chaque push sur la branche de production du Worker (`cloudflare-api` pour l'instant).
