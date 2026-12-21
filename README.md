# Distrib Terrain

Application web + mobile (PWA) pour les distributeurs : **prise de commandes terrain, tournées et visites,
audits merchandising, portail de commande B2B pour les points de vente et pilotage manager**.
Pensée pour le Maroc : dirham (DH), TVA 20 / 14 / 10 / 7 / 0 %, ICE, interface **français / arabe / anglais**.

> Produit original inspiré des *fonctionnalités* des solutions SFA du marché ; aucun code, nom, texte ni visuel repris.
> Cahier des charges : [`docs/cahier-des-charges.md`](docs/cahier-des-charges.md).

## Essayer en 1 minute (mode démo)

```bash
npm install
npm run dev          # http://localhost:5173
```

Sans configuration, l'application démarre en **mode démo** : une entreprise fictive (Atlas Distribution, Casablanca)
avec 18 produits, 18 clients, 3 commerciaux et 60 jours d'historique, stockée uniquement dans le navigateur.
Sur l'écran de connexion, choisir un profil :

| Profil | Ce qu'il voit |
|---|---|
| Samira Benali — Administrateur | tout + produits, enquêtes, utilisateurs, paramètres |
| Youssef Alaoui — Manager | tableau de bord, validation des commandes, tournées, visites, audits, réclamations, objectifs |
| Hamza / Nadia / Omar — Commercial | ma tournée du jour, visite (check-in GPS, audit, photos, commande signée, encaissement), mes commandes, mon objectif. Hamza a un camion : vente directe depuis son stock |
| Karim Ouazzani — Livreur | livraisons du jour de son camion, signature, encaissement, stock du camion, clôture de journée |
| Imane Chraibi — Merchandiseur | tournée, visites, audits et photos (sans commande) |
| Épicerie Al Baraka / Supérette Anfa — Client | catalogue avec ses prix et promotions, commandes, réclamations |

## Fonctions (v1)

- **Commandes** : catalogue, prix par catégorie de client, promotions (% ou « X achetés + Y offerts »), remise manuelle plafonnée par rôle,
  TVA par ligne, signature du client au doigt, bon de commande imprimable / PDF, export Excel (CSV).
- **Règles métier** : numéro `CMD-AAAA-00001` séquentiel ; commande au-delà du plafond de crédit → « à valider » par le manager ;
  une commande validée ne se modifie plus (annulation) ; check-in à plus de 300 m du client signalé (paramétrable).
- **Tournées & visites** : planning hebdomadaire par commercial, carte, check-in/check-out GPS, durée, note.
- **Audits** : éditeur de questionnaires (oui/non, nombre, prix relevé, choix, texte, photo) avec logique conditionnelle,
  affectés par type de magasin ; résultats agrégés (taux de rupture, prix moyen…).
- **Vente en camion** : stock par camion (chargement, ajustement, retour en fin de journée), vente directe avec contrôle du stock,
  livraison des commandes validées affectées à un camion, encaissement (espèces, chèque, effet/LCN avec échéance, virement),
  récapitulatif de caisse du jour, écran « Encaissements » pour le manager avec export CSV et échéances à venir.
- **Solde client** : augmente quand une commande est validée ou livrée, baisse à chaque encaissement ; en vente directe,
  un client au-delà de son plafond doit payer au moins le dépassement.
- **Portail client B2B** : le point de vente commande lui-même, recommande une commande passée, dépose une réclamation avec photo.
- **Pilotage** : CA, commandes, panier moyen, visites prévues/réalisées, taux de commande, CA par commercial vs objectif, top produits, carte.
- **Hors ligne** : toutes les données de l'utilisateur sont gardées sur l'appareil ; les saisies partent au serveur au retour du réseau.
- **PWA** : installable sur Android / iPhone depuis le navigateur (« Ajouter à l'écran d'accueil »).

## Passer en production avec Supabase

1. Créer un projet sur [supabase.com](https://supabase.com) (offre gratuite pour commencer).
2. **SQL Editor** → coller et exécuter `supabase/migrations/001_schema.sql`
   (tables, isolation des entreprises par règles RLS, numérotation des commandes, stockage des photos),
   puis `supabase/migrations/002_van.sql` (camions, stock, encaissements, rôle livreur, solde client calculé par le serveur).
3. Créer la première entreprise et son administrateur :
   - **Authentication → Users → Add user** (e-mail + mot de passe) et copier son *User UID* ;
   - dans le SQL Editor :
     ```sql
     insert into companies (id, company_id, name, ice, city) values ('ma-societe', 'ma-societe', 'Ma Société', '000000000000000', 'Casablanca');
     insert into users (id, company_id, role, name, email) values ('<User UID>', 'ma-societe', 'admin', 'Prénom Nom', 'admin@exemple.ma');
     ```
   - chaque nouvel utilisateur suit le même principe : compte dans *Authentication*, puis fiche dans `users` avec le **même identifiant**
     (rôle `customer` + `customer_id` pour un compte de portail client).
4. Copier `.env.example` en `.env` et renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (Project Settings → API).
5. `npm run build` puis déployer le dossier `dist/` (Vercel, Netlify, Cloudflare Pages… les fichiers de redirection sont fournis).

## Technique

React 19 + TypeScript + Vite, Tailwind CSS 4, vite-plugin-pwa (service worker), Leaflet + OpenStreetMap, Supabase (PostgreSQL, Auth, Storage).

```
src/lib/types.ts      modèle de données
src/lib/db.ts         stockage local + file d'attente de synchronisation Supabase
src/lib/van.ts        stock camion, vente directe, livraison, encaissements
src/lib/pricing.ts    prix, promotions, TVA, plafond de crédit, numérotation, distance GPS
src/lib/seed.ts       données de démonstration
src/lib/i18n.tsx      traductions FR / AR / EN, sens droite-à-gauche pour l'arabe
src/pages/            écrans (back-office, terrain, portail client)
supabase/migrations/  schéma SQL + règles de sécurité
```

## Limites connues de cette version

- Le mode Supabase a été vérifié sur un PostgreSQL local (schéma, numérotation, règles d'accès) mais **pas encore contre un vrai projet Supabase**.
- Les photos sont dans un espace de stockage public (adresse longue et non devinable, mais sans contrôle d'accès à la lecture).
- Le stock d'un camion n'est pas bloqué côté serveur s'il devient négatif (deux appareils hors ligne sur le même camion) : il est contrôlé sur l'appareil.
- Pas encore : facturation fiscale, stock d'entrepôt (le chargement des camions est saisi à la main), optimisation automatique des tournées, connecteurs ERP, notifications push,
  facturation de l'abonnement SaaS, création des comptes depuis l'application.
