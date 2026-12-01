# OFM VA

Site d'inscription et de connexion en français, prêt pour GitHub Pages. Supabase Auth gère les comptes et les mots de passe ; le nom est enregistré dans les métadonnées du compte.

## Configuration de Supabase

1. Dans **Project Settings → API**, vérifiez que l'URL et la clé publishable du projet correspondent à celles déjà définies dans [`config.js`](./config.js).
2. Dans **Authentication → URL Configuration**, définissez `https://nomena137.github.io/ofm-va/` comme URL du site et ajoutez cette même URL aux redirections autorisées.
3. Les nouvelles inscriptions peuvent demander une confirmation par e-mail selon les réglages Auth du projet.

Supabase Auth stocke les comptes dans sa base de données et gère les mots de passe. La clé publishable/anon est destinée au navigateur ; ne mettez jamais une clé `service_role` ou un mot de passe dans le dépôt.

## Déploiement GitHub Pages

Le workflow [Deploy GitHub Pages](./.github/workflows/deploy.yml) publie le site à chaque push sur `main`. Dans le dépôt GitHub, activez **Settings → Pages → Source: GitHub Actions**. L'adresse du site sera `https://<nom-du-compte>.github.io/<nom-du-depot>/`.

Le site affiche les formulaires avant la configuration, mais l'inscription et la connexion ne seront actives qu'après l'ajout des paramètres Supabase.
