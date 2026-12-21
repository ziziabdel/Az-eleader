# Distrib Terrain — Analyse fonctionnelle d'eLeader et cahier des charges (v0.1, à valider)

> Nom de travail : **Distrib Terrain** (à remplacer par ton nom commercial définitif).
> Reconstruction en « salle blanche » : on reprend les **fonctions**, jamais le code, le nom, le logo, les textes ou l'apparence d'eLeader.

---

## Partie A — Analyse fonctionnelle d'eLeader (sources publiques uniquement)

### A1. Qui est derrière eLeader
- eLeader Sp. z o.o. : entreprise privée polonaise basée à Lublin, fondée en 2000. **Ce n'est pas une société d'Asseco** (correction de ce que je t'avais dit plus tôt).
- Catégorie : SFA (outils pour les commerciaux), FFM (gestion des équipes terrain) et RSE (exécution en magasin).
- Plateformes : Android, iOS et Windows. Fonctionne en ligne et hors ligne, avec synchronisation automatique au retour du réseau.

### A2. Les produits observés
| Produit eLeader | Rôle | Équivalent chez nous |
|---|---|---|
| Mobile Visit | Application du commercial ou du merchandiseur : visites, commandes, enquêtes, photos | **App Terrain (PWA)** |
| Distribution Management System (DMS) | Commandes, précommandes, vente en camion, stocks mobiles des vendeurs et livreurs | **Module Distribution** (back-office + app) |
| Retail Portal | Application B2B pour les points de vente : catalogue, prix, remises, commandes, réclamations, demande de passage d'un merchandiseur | **Portail Client** |
| Map Module | Planification automatique des tournées, comparaison entre trajet prévu et trajet réel | **Tournées** |
| Shelf Recognition AI | Analyse des photos de rayon par IA, contrôle par rapport au planogramme | *Plus tard* |
| Reporting | Rapports configurables et données centralisées en temps réel | **Pilotage manager** |

### A3. Fonctions relevées dans les sources publiques
- **Commandes** : manuelles ou automatiques pendant la visite ; suggestion de produits complémentaires (vente croisée, montée en gamme) ; commande vocale ; offres spéciales ; catalogue des promotions en cours et à venir ; paiement mobile, utile en vente en camion.
- **Enquêtes et formulaires** : questionnaires à logique conditionnelle, configurés par le client.
- **Merchandising** : photos, vidéos et documents ; relevé de présence en rayon et de prix ; planogrammes.
- **Tournées** : planning des visites, position GPS enregistrée à la saisie, statistiques de kilométrage.
- **Distribution** : précommandes, vente en camion, stocks mobiles, mise à jour automatique des stocks.
- **Portail client** : commandes, réclamations, demandes de service, consultation de l'offre et des prix.

### A4. Ce que je n'ai pas pu observer (questions ouvertes)
Le site d'eLeader est bloqué par le réseau de cet environnement. Je n'ai donc lu que des extraits renvoyés par la recherche web. Non confirmé :
1. La signature du client sur la commande ou le bon de livraison.
2. La facturation en vente en camion : facture et ticket imprimés sur place ?
3. Les règles exactes des remises et promotions (paliers, gratuits du type « 10 achetés + 1 offert », cumul).
4. La gestion des encours et plafonds de crédit client.
5. Les écrans exacts : aucune capture n'a été vue.

---

## Partie B — Cahier des charges « Distrib Terrain » v1 (MVP)

### 1. Objectif
Un SaaS pour les distributeurs et fabricants de produits de grande consommation (moins de 50 commerciaux par client au départ). Il permet aux équipes terrain de visiter les points de vente, de prendre des commandes et de réaliser des audits. Les managers pilotent l'activité, et les points de vente commandent eux-mêmes. Le produit est **vendu par abonnement à plusieurs entreprises clientes** : chaque entreprise ne voit que ses propres données.

### 2. Rôles
| Rôle | Peut faire | Ne peut pas faire |
|---|---|---|
| Super-admin (toi, l'éditeur) | Créer les entreprises clientes et gérer les abonnements | Voir les données métier des clients (sauf accès de support) |
| Admin entreprise | Tout paramétrer : produits, tarifs, clients, utilisateurs, enquêtes, tournées | — |
| Manager / superviseur | Voir l'activité et les tableaux de bord de son équipe, valider les commandes | Modifier le paramétrage global |
| Commercial / prévendeur | Faire ses tournées et visites, prendre des commandes et faire des audits, uniquement chez ses propres clients | Voir les autres commerciaux et modifier les prix |
| Merchandiseur | Faire visites, audits et photos | Prendre des commandes (paramétrable) |
| Client (point de vente) | Consulter le catalogue et ses prix, commander, suivre ses commandes, faire une réclamation | Voir les autres clients |

### 3. Fonctions
| # | Fonction | Priorité | Détail |
|---|---|---|---|
| F1 | Comptes, connexion, plusieurs entreprises isolées | Indispensable | Supabase Auth ; chaque entreprise ne voit que ses données grâce aux règles de sécurité de la base (RLS) |
| F2 | Catalogue produits | Indispensable | Référence, nom, marque, catégorie, photo, unité, colisage, taux de TVA, code-barres |
| F3 | Tarifs et remises | Indispensable | Prix de base, prix par catégorie de client, remise en % par ligne, plafond de remise par rôle |
| F4 | Promotions | Utile | Remise par période ; produits gratuits du type « X achetés + Y offerts » |
| F5 | Fichier clients (points de vente) | Indispensable | Nom, type de magasin, adresse, position GPS, contact, commercial affecté, catégorie de tarif, plafond de crédit |
| F6 | Tournées | Indispensable | Plan de visites par commercial et par jour, avec récurrence hebdomadaire |
| F7 | Visite | Indispensable | Arrivée et départ avec position GPS et heure, puis dans la visite : commande, audit, photos, note |
| F8 | Prise de commande (commercial) | Indispensable | Panier, quantités, remises, totaux HT/TVA/TTC, signature du client, statuts |
| F9 | Portail client B2B | Indispensable | Catalogue avec ses propres prix, panier, commande, historique, recommander une commande passée |
| F10 | Enquêtes et audits | Indispensable | Création d'un questionnaire (oui/non, nombre, texte, choix, photo, prix relevé) ; logique conditionnelle simple |
| F11 | Photos de rayon | Indispensable | Prises dans la visite, compressées, envoyées sur Supabase Storage |
| F12 | Mode hors ligne | Indispensable | Tournée, catalogue et clients consultables hors ligne ; commandes et audits mis en file d'attente puis synchronisés |
| F13 | Tableau de bord manager | Indispensable | Chiffre d'affaires du jour, du mois et par commercial ; visites prévues et réalisées ; taux de commande ; top produits ; carte des visites |
| F14 | Objectifs | Utile | Objectif de chiffre d'affaires par commercial et par mois, avec suivi de l'atteinte en % |
| F15 | Exports | Utile | Export Excel/CSV des commandes et audits ; bon de commande en PDF |
| F16 | Réclamations (portail client) | Utile | Type, texte, photo, statut |
| F17 | Vente en camion : stock du camion, livraison, encaissement | Plus tard (v2) | |
| F18 | Optimisation automatique des tournées | Plus tard | |
| F19 | Reconnaissance des rayons par IA | Plus tard | Une piste possible : faire analyser les photos par Claude |
| F20 | Connecteurs vers les ERP (Sage, SAP, Odoo…) | Plus tard | API et import CSV dès la v1 |

### 4. Parcours principaux
- **P1 – Journée du commercial** : se connecter, voir la tournée du jour sur une liste ou une carte, choisir un client, faire le check-in GPS, puis réaliser l'audit avec photos et prendre la commande. Le client signe, le commercial fait le check-out et passe au client suivant.
- **P2 – Commande sur le portail client** : le magasin se connecte, consulte le catalogue avec ses prix, remplit son panier et valide. La commande arrive chez le manager et le commercial en est informé.
- **P3 – Validation** : le manager ouvre la liste des commandes et valide ou refuse chacune. Les commandes validées sont exportées vers l'ERP ou en Excel.
- **P4 – Création d'un audit** : l'admin crée un questionnaire et l'affecte à des types de magasins. Il apparaît ensuite automatiquement dans les visites concernées.
- **P5 – Pilotage** : le manager suit son tableau de bord, filtré par période, commercial et zone.

### 5. Données (simplifiées)
```
Entreprise   : nom, abonnement, langue par défaut, devise
Utilisateur  : entreprise→, rôle, nom, téléphone, langue, (client→ si rôle client)
Produit      : entreprise→, réf*, nom* (fr/ar/en), catégorie, marque, prix_base*, tva*, colisage, photo, actif
CatégorieTarif / PrixSpécial : produit→, catégorie→, prix
Promotion    : période, type [% | X+Y], produits→
Client       : entreprise→, nom*, ICE, type, ville, adresse, lat/lng, commercial→, catégorieTarif→, plafond_crédit
Tournée      : commercial→, jour_semaine / date, clients→ (ordre)
Visite       : client→, commercial→, check_in (heure, gps), check_out, statut, note
Commande     : numéro auto, client→, source [terrain|portail], visite→?, statut [brouillon|envoyée|validée|refusée|livrée], totaux, signature
LigneCommande: produit→, qté, prix_unitaire, remise_%, gratuit
Enquête      : nom, questions[] (type, libellé fr/ar/en, condition), cible (types de client)
RéponseAudit : visite→, enquête→, réponses JSON, photos[]
Réclamation  : client→, type, texte, photo, statut
Objectif     : commercial→, mois, montant
```

### 6. Règles métier
- R1 : un commercial ne voit et ne modifie que ses propres clients et visites.
- R2 : le numéro de commande est séquentiel par entreprise et par année (CMD-2027-00001).
- R2b : TVA calculée par ligne selon le taux du produit (20/14/10/7/0 %), montants arrondis au centime de dirham.
- R3 : le prix appliqué est, dans l'ordre : promotion active, puis prix de la catégorie du client, puis prix de base.
- R4 : la remise saisie à la main ne dépasse pas le plafond du rôle (par exemple 10 % pour un commercial).
- R5 : une commande qui dépasse l'encours autorisé du client passe en « à valider » par le manager.
- R6 : une commande validée n'est plus modifiable ; il faut l'annuler et en refaire une.
- R7 : le check-in GPS est signalé si le commercial est à plus de 300 m du client (signalé, pas bloqué).
- R8 : une action faite hors ligne est horodatée sur l'appareil et synchronisée une seule fois, sans créer de doublon.

### 7. Contraintes
- Web (back-office sur ordinateur) et PWA installable sur téléphone, avec un affichage adapté à chaque écran.
- Hors ligne : oui pour l'app terrain.
- Langues : français, arabe (affiché de droite à gauche) et anglais ; contenus produits traduisibles.
- Technique : React + Vite + TypeScript, Supabase (PostgreSQL, Auth, Storage, RLS), hébergement du front sur Vercel ou Netlify.
- Volume : moins de 50 commerciaux et quelques milliers de clients par entreprise.

### 8. Identité
Nom, logo, couleurs et textes originaux. Aucune reprise du nom « eLeader », de ses noms de modules (Mobile Visit, Retail Portal…) ni de son design.

### 9. Améliorations par rapport à eLeader
- Une PWA sans installation par un store : déploiement immédiat et coût réduit, adapté aux PME.
- Une interface en arabe, rare chez les concurrents, et un mode clair et simple.
- Des prix publics et un essai en libre-service (eLeader vise plutôt les grands comptes, avec un projet d'intégration).
- Plus tard : assistant IA (résumé de visite, suggestion de commande à partir de l'historique).

### 10. Hors périmètre de la v1
Vente en camion, facturation fiscale, optimisation des tournées, IA sur les rayons, connecteurs ERP natifs, paiement en ligne, facturation de l'abonnement SaaS.

### 11. Questions ouvertes (pour toi)
1. ~~Accès à eLeader ?~~ → **Non** : analyse limitée aux sources publiques.
2. ~~Pays / devise ?~~ → **Maroc, dirham (DH / MAD)**. TVA marocaine : 20 % (taux normal), 14 %, 10 %, 7 %, 0 % (exonéré). ICE (Identifiant Commun de l'Entreprise, 15 chiffres) sur la fiche client et l'entreprise. Prix affichés en DH, 2 décimales.
3. Signature du client dès la v1 → choix par défaut : **oui** (dessin au doigt sur la commande, désactivable).
4. Nom commercial définitif → toujours ouvert (« Distrib Terrain » en attendant).

---
Sources : [Fonctionnalités eLeader](https://www.eleader.biz/sfa-ffm/functionalities/) · [Mobile Visit](https://www.eleader.biz/eleader-mobile-visit/) · [DMS](https://www.eleader.biz/eleader-distribution-management-system-dms/) · [Retail Portal](https://www.eleader.biz/eleader-retail-portal/) · [À propos](https://www.eleader.biz/about/) · [G2](https://www.g2.com/products/eleader-mobile-visit/reviews) · [App Store](https://apps.apple.com/us/app/eleader-mobile-visit/id808700905)
