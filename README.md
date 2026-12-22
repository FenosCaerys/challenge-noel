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

Ouvre l'adresse affichée (en général http://localhost:5173). Sans base de données, le site marche déjà : les vœux restent sur ton appareil.

## 2. Mettre le code sur GitHub

1. Va sur https://github.com/new, nomme le dépôt `noel-sous-l-harmattan`, choisis **Public**, ne coche rien d'autre, puis **Create repository**.
2. Dans le dossier du projet, remplace `TON-PSEUDO` et lance :

```bash
git init
git add .
git commit -m "Noël sous l'harmattan"
git branch -M main
git remote add origin https://github.com/TON-PSEUDO/noel-sous-l-harmattan.git
git push -u origin main
```

Le fichier `.gitignore` empêche déjà `node_modules`, `dist` et `.env` de partir sur GitHub.

## 3. Créer la base des vœux (Supabase, environ 5 minutes)

1. Sur https://supabase.com/dashboard, clique sur **New project**. Choisis une région en Europe, plus proche du Bénin.
2. Ouvre **SQL Editor**, puis **New query**. Colle tout le contenu de `supabase/schema.sql` et clique sur **Run**.
3. Ouvre **Project Settings**, puis **API Keys**. Note la clé **publishable** (ou l'ancienne clé `anon`). L'adresse du projet, `https://xxxx.supabase.co`, est dans **Data API**.
4. Pour tester sur ton ordinateur, copie `.env.example` en `.env`, remplis les deux lignes et relance `npm run dev`.

| Variable | Valeur |
| --- | --- |
| `VITE_SUPABASE_URL` | l'adresse du projet |
| `VITE_SUPABASE_ANON_KEY` | la clé publishable ou `anon` |

Ces deux valeurs sont faites pour être visibles dans le navigateur. Ne mets jamais la clé `service_role` ou `secret` dans ce projet.

**Ce qui protège la base :** un visiteur ne peut que lire les vœux visibles et appeler une seule fonction, `accrocher_voeu`. Elle limite la longueur, refuse les liens et les doublons, et bloque une même connexion après 12 vœux en 10 minutes. L'adresse IP n'est pas gardée, seulement une empreinte effacée après un jour.

**Le numéro d'un cauri** est son identifiant dans la base : il est unique et ne change jamais. Après tes essais, tu peux tout vider et repartir du n° 1 avec `truncate public.voeux restart identity;` dans SQL Editor. Cette commande efface tous les vœux, garde-la pour avant le lancement.

**Cacher un vœu déplacé :** Table Editor > `voeux` > passe `masque` à `true`.
**Refuser un mot :** `insert into prive.mots_interdits values ('le mot');` dans SQL Editor.

## 4. Mettre en ligne sur Vercel

1. Sur https://vercel.com/new, importe ton dépôt GitHub. Vercel reconnaît Vite tout seul, ne change rien.
2. Dans **Environment Variables**, ajoute les deux variables du tableau.
3. Clique sur **Deploy**. Si tu ajoutes les variables plus tard, relance un déploiement : elles sont lues au moment du build.
4. Pour que l'image s'affiche quand on partage le lien, remplace `./partage.jpg` par l'adresse complète dans `index.html` (`https://ton-site.vercel.app/partage.jpg`).

## Réglages utiles

- `?q=high`, `?q=mid` ou `?q=low` à la fin de l'adresse force un niveau de détail. Sinon, le site choisit et baisse la résolution si la machine peine.
- Sans WebGL 2, le site affiche des images de la scène à la place de la 3D, et tout le reste fonctionne.
- Le réglage « réduire les animations » du téléphone est respecté.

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
| `src/wishes/image.js` | l'image à partager, dessinée sur l'appareil du visiteur |
| `src/style.css` | les couleurs, les polices et l'effet verre (`.verre`) |

## Bibliothèques

Three.js (3D), postprocessing (lueur et grain), GSAP et SplitText (textes posés puis portés par le vent), Lenis (défilement), Vite (build). meshoptimizer sert seulement à alléger les statues quand on les refait. Supabase est appelé directement par son API, sans bibliothèque.

## Crédits et sources

- Sapin, statues, calebasses, pagnes et décors : créations originales générées par le code de ce dépôt. Aucune photo ni modèle importé.
- Polices : Anybody, Big Shoulders Stencil, Host Grotesk et Martian Mono, licence SIL Open Font License 1.1.
- Musique : « Douce nuit », Franz Xaver Gruber, 1818, domaine public, jouée par le navigateur.
- Three.js, Lenis et Vite : licence MIT. postprocessing : licence Zlib. GSAP : licence standard gratuite de GSAP.
- L'Amazone : https://www.gouv.bj/attraction/monument-amazone/
- Bio Guéra : https://www.gouv.bj/attraction/monument-guera/
- Porte du Non-Retour : https://www.slaverymonuments.org/items/show/1147
- Palais royaux d'Abomey : https://whc.unesco.org/fr/list/323/ et https://en.wikipedia.org/wiki/Royal_Palaces_of_Abomey
- Les deux statues sont sculptées en code d'après les photos officielles des monuments, qui ne sont pas dans ce dépôt. Ce sont des interprétations, pas des copies exactes. L'Amazone de Cotonou est une œuvre de Li Xiangqun.
