# Noël sous l'harmattan

Un sapin de Noël en 3D sur une plage du Bénin, la nuit du 24 décembre, de 18 h 45 à minuit.
Le plan coté du sapin se trace, puis devient réel. Le vent l'emporte en poussière d'or, et une grue le repose étage par étage, chaque étage avec sa ligne de code : Route des Pêches, palais d'Abomey, Bio Guéra, l'Amazone, puis l'étoile à minuit, à la mise en production. Devant la Porte du Non-Retour, le chantier se tait.

En chemin, cinq panneaux de chantier annoncent les événements et les prix du pays. À tout moment, chacun écrit un vœu : il reçoit un cauri numéroté et une image à partager.

Projet d'Alan OROU N'GOBI pour le Christmas Dev Challenge 2026.

## 1. Lancer le site sur ton ordinateur

Il faut Node.js 20.19 ou plus récent.

```bash
npm install
npm run dev
```

Ouvre l'adresse affichée (en général http://localhost:5173). Sans `DATABASE_URL` dans `.env`, le site marche déjà : les vœux restent sur ton appareil.

## 2. Mettre le code sur GitHub

Le dépôt du projet est https://github.com/FenosCaerys/challenge-noel

```bash
git add .
git commit -m "Noël sous l'harmattan"
git push
```

Le fichier `.gitignore` empêche déjà `node_modules`, `dist` et `.env` de partir sur GitHub.

## 3. Créer la base des vœux (Neon, environ 5 minutes)

1. Sur https://console.neon.tech, ouvre le projet **challenge-noel** (région `aws-us-east-2`).
2. Clique sur **Connect**, active **Connection pooling**, puis copie la chaîne.
3. Copie `.env.example` en `.env` et colle la chaîne après `DATABASE_URL=`. Ne préfixe jamais cette variable par `VITE_` : le mot de passe resterait visible dans le navigateur.
4. Applique le schéma, puis relance le site :

```bash
npm run schema
npm run dev
```

| Variable | Valeur |
| --- | --- |
| `DATABASE_URL` | la chaîne poolée Neon (`-pooler` dans le nom d'hôte) |

**Ce qui protège la base :** le navigateur n'appelle que `/api/voeux`. Le serveur lit les vœux visibles et passe par la fonction `accrocher_voeu`. Elle limite la longueur, refuse les liens et les doublons, et bloque une même connexion après 12 vœux en 10 minutes. L'adresse IP n'est pas gardée, seulement une empreinte effacée après un jour.

**Le numéro d'un cauri** est son identifiant dans la base : il est unique et ne change jamais. Après tes essais, tu peux tout vider et repartir du n° 1 avec `truncate public.voeux restart identity;` dans le SQL Editor Neon. Cette commande efface tous les vœux, garde-la pour avant le lancement.

**Cacher un vœu déplacé :** SQL Editor > `update public.voeux set masque = true where id = 12;`
**Refuser un mot :** `insert into prive.mots_interdits values ('le mot');`

## 4. Mettre en ligne sur Vercel

1. Sur https://vercel.com/new, importe le dépôt GitHub. Vercel reconnaît Vite tout seul.
2. Dans **Environment Variables**, ajoute `DATABASE_URL` avec la même chaîne poolée. Coche Production, Preview et Development.
3. Clique sur **Deploy**. Si tu ajoutes la variable plus tard, relance un déploiement.
4. Pour que l'image s'affiche quand on partage le lien, remplace `./partage.jpg` par l'adresse complète dans `index.html` (`https://ton-site.vercel.app/partage.jpg`).

## Réglages utiles

- `?q=high`, `?q=mid` ou `?q=low` à la fin de l'adresse force un niveau de détail. Sinon, le site choisit et baisse la résolution si la machine peine.
- Sans WebGL 2, le site affiche des images de la scène à la place de la 3D, et tout le reste fonctionne.
- Le réglage « réduire les animations » du téléphone est respecté.

## Le feu d'artifice et le mode « Admirer le sapin »

- Le feu d'artifice (`src/world/artifice.js`) part à minuit et continue sur le dernier chapitre. Il est coupé si le visiteur a demandé moins d'animations.
- « Admirer le sapin » masque les textes : on tourne l'arbre, on zoome à la molette, on touche le ciel pour lancer une fusée, on change la couleur des guirlandes (Braise, Bénin, Fête, Givre) et on enregistre une photo. Échap pour sortir.

## Le compte à rebours et la rue de Cotonou

- Le compte à rebours en haut de page suit la vraie heure du Bénin (UTC+1), jusqu'au 25 décembre à 0 h, seconde par seconde.
- Entre minuit et les vœux, le Père Noël va de maison en maison à Cotonou (`src/world/cotonou.js`). Il est sculpté par `node tools/pere-noel.mjs`, qui écrit `public/models/pere-noel.json`. Les images de `public/pere-noel` sont des vues de ce même modèle.

## Changer un panneau

Les cinq panneaux sont peints dans `src/world/panneaux.js`, en haut du fichier. Le même texte est dans `index.html`, dans les lignes `class="panneau"`, pour les lecteurs d'écran et les navigateurs sans 3D : change les deux.

| Moment | Panneau | Source |
| --- | --- | --- |
| après l'accueil | Chantier ouvert au public | ton projet |
| après l'harmattan | WeLovEya, 26 et 27 décembre 2026, Cotonou | https://critikmag.com/weloveya-2026-billetterie-en-ligne/ (presse, à confirmer) |
| après l'harmattan | Vodun Days, du 2 au 9 janvier 2027, Ouidah | https://www.gouv.bj/article/3788/ |
| après Abomey | 50-in-5 Impact Award 2026, New York, 21 septembre 2026 | https://50in5.net/winners-of-inaugural-50-in-5-awards-recognised-for-impact-collaboration-and-leadership-in-digital-public-infrastructure/ |
| après Bio Guéra | Or à l'Expo d'Osaka 2025, conception d'exposition, pavillons partagés | https://www.bie-paris.org/site/en/news-announcements/world-expo/bie-day-ceremony-of-prizes-and-awards-at-expo-2025-osaka-kansai |
| après l'Amazone | Africa Tourism Awards 2026, Londres, 1er novembre 2026 | https://www.gouv.bj/article/3729/ |

## Où changer quoi

| Fichier | Rôle |
| --- | --- |
| `index.html` | tous les textes |
| `src/world/story.js` | l'ordre des chapitres, les heures, la caméra, la lumière |
| `src/world/tree.js` | le sapin, les ampoules, le fantôme de poussière |
| `src/world/chantier.js` | la grue et le plan coté |
| `src/world/panneaux.js` | les cinq panneaux |
| `src/world/sites.js` | les calebasses, la Porte du Non-Retour, la plage des pêcheurs |
| `src/world/textures.js` | pagnes, calebasses pyrogravées, cauris, bas-reliefs |
| `tools/sculpt.mjs` | la sculpture des statues (`npm run statues` pour les refaire) |
| `src/wishes/store.js` | l'enregistrement des vœux |
| `api/voeux.js` | l'API des vœux, côté serveur |
| `db/schema.sql` | le schéma Neon |
| `src/wishes/image.js` | l'image à partager, dessinée sur l'appareil du visiteur |
| `src/style.css` | les couleurs, les polices et l'effet verre (`.verre`) |

## Bibliothèques

Three.js (3D), postprocessing (lueur et grain), GSAP et SplitText (textes posés puis portés par le vent), Lenis (défilement), Vite (build). meshoptimizer sert seulement à alléger les statues quand on les refait. Les vœux passent par une petite API qui parle à Neon (Postgres) avec `pg`.

## Crédits et sources

- Sapin, statues, calebasses, pagnes et décors : créations originales générées par le code de ce dépôt. Aucune photo ni modèle importé.
- Polices : Mountains of Christmas, Big Shoulders Stencil, Host Grotesk et Martian Mono, licence SIL Open Font License 1.1.
- Musique : « Douce nuit », Franz Xaver Gruber, 1818, domaine public, jouée par le navigateur.
- Three.js, Lenis et Vite : licence MIT. postprocessing : licence Zlib. GSAP : licence standard gratuite de GSAP.
- L'Amazone : https://www.gouv.bj/attraction/monument-amazone/
- Bio Guéra : https://www.gouv.bj/attraction/monument-guera/
- Porte du Non-Retour : https://www.slaverymonuments.org/items/show/1147
- Palais royaux d'Abomey : https://whc.unesco.org/fr/list/323/ et https://en.wikipedia.org/wiki/Royal_Palaces_of_Abomey
- Les deux statues sont sculptées en code d'après les photos officielles des monuments, qui ne sont pas dans ce dépôt. Ce sont des interprétations, pas des copies exactes. L'Amazone de Cotonou est une œuvre de Li Xiangqun.

## La veillée et le Père Noël

Un compte à rebours, des lampions et une ligne par chapitre racontent la veillée du 24 ; la cloche sonne à 22 h et à minuit quand le son est activé. Le Père Noël (`src/pere-noel.js`) salue, saute, lance des cadeaux et passe en traîneau : touche-le. Il ne paraît pas devant la Porte du Non-Retour.

Images (`public/pere-noel/`) : [Openclipart](https://openclipart.org), domaine public (CC0), nos 312118, 328391, 212788 et 312281.

## Les baluchons

Les six cadeaux du pied du sapin (`src/world/cadeaux.js`) frémissent. Avant minuit, un toucher ne donne qu'un indice ; à partir des vœux, le nœud se défait et chacun montre son contenu : voiture en fil de fer, tam-tam, adji, cerf-volant, pirogue, masque de Kaléta.

## Le sapin de Ganvié

Au dernier chapitre, un second sapin (`src/world/ganvie.js`) : tressé en paille sur pilotis, lanternes qui se reflètent dans le lac, cases au loin et pirogues qui portent les baluchons. Il a la silhouette du premier : les vœux y restent accrochés. Il n'est construit que lorsqu'on le choisit.

## Le banc d'essai au vent

« Tester au vent », sur l'accueil et au dernier chapitre, traite le sapin comme un ouvrage. On règle la rafale, le diamètre du tronc et le lest : l'arbre plie, casse ou se renverse selon le calcul.

- `src/calcul/poutre.js` : poutre d'Euler-Bernoulli de section variable en éléments finis (Hermite), flambement, fréquence propre, intégration de Newmark. Aucune bibliothèque.
- `src/calcul/sapin.js` : hypothèses, vent, contraintes, renversement, dimensionnement automatique, turbulence.
- `src/world/banc.js` : la déformée est envoyée à la carte graphique, qui plie toute la scène à l'échelle réelle.
- `npm test` compare le code à des solutions exactes (flèches, tronc conique, fréquence, énergie, charge critique d'Euler) et vérifie que le sapin dimensionné résiste à une minute de turbulence.

Les hypothèses et leurs sources sont dans la note de calcul du site. C'est une démonstration, pas une étude pour un vrai sapin public.
