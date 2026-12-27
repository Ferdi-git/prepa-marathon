# Prépa marathon

Appli de préparation au marathon entre amis. Chacun choisit sa course parmi six marathons français de 2027. Elle s'installe sur iPhone et Android depuis le navigateur.

## Les fichiers
- `index.html`, `app.js` : les écrans
- `moteur.js` : le plan, les zones, le score, le temps estimé
- `lecture.js` : la lecture des fichiers GPX, TCX, FIT et ZIP
- `nuage.js`, `config.js` : le compte et la sauvegarde en ligne (Supabase)
- `sw.js`, `manifest.webmanifest`, `icones/` : l'installation et l'usage sans réseau
- `supabase/marathon.sql` : les tables et les droits
- `supabase/functions/marathon-inscription/` : la création de compte avec le code du groupe

## Qui voit quoi
Chacun ne lit que ses propres courses et réglages. Le groupe voit le prénom, les kilomètres, la dernière course, le mot et, si on l'accepte, le score.

Le code du groupe et les clés secrètes ne doivent jamais être mis dans ce dépôt.
