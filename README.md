# OFM VA

Site d'inscription et de connexion en français, prêt pour GitHub Pages. Supabase Auth gère les mots de passe ; la table `profiles` ne contient que le nom et l'identifiant du compte.

## Configuration de Supabase

1. Créez un projet Supabase et ouvrez **SQL Editor**.
2. Exécutez le contenu de [`supabase.sql`](./supabase.sql) pour créer la table privée des profils et ses règles d'accès.
3. Dans **Project Settings → API**, vérifiez que l'URL et la clé publishable du projet correspondent à celles déjà définies dans [`config.js`](./config.js).
4. Dans **Authentication → URL Configuration**, définissez `https://nomena137.github.io/ofm-va/` comme URL du site et ajoutez cette même URL aux redirections autorisées.
5. Pour les tests, confirmez les inscriptions via le lien envoyé par e-mail. Vous pouvez désactiver la confirmation par e-mail dans les paramètres Auth si vous souhaitez une inscription sans cette étape.

La clé publishable/anon est destinée au navigateur ; ne mettez jamais une clé `service_role` ou un mot de passe dans le dépôt. Les règles Row Level Security du script SQL limitent chaque utilisateur à son propre profil. Les identifiants sont gérés par Supabase Auth et ne sont pas écrits dans la table des profils.

## Déploiement GitHub Pages

Le workflow [Deploy GitHub Pages](./.github/workflows/deploy.yml) publie le site à chaque push sur `main`. Dans le dépôt GitHub, activez **Settings → Pages → Source: GitHub Actions**. L'adresse du site sera `https://<nom-du-compte>.github.io/<nom-du-depot>/`.

Le site affiche les formulaires avant la configuration, mais l'inscription et la connexion ne seront actives qu'après l'ajout des paramètres Supabase.
