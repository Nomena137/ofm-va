# OFM VA

OFM VA est un espace pour assistants virtuels : offres d'emploi sélectionnées par l'administrateur, profils membres, demandes d'amitié et discussions publiques ou privées. L'interface est hébergée comme site statique sur GitHub Pages ; Supabase fournit l'authentification et la base de données.

## Configuration de Supabase

### 1. Clés publiques

Dans **Project Settings → API**, vérifiez les valeurs `SUPABASE_URL` et `SUPABASE_ANON_KEY` de [`config.js`](./config.js). La clé publishable/anon est prévue pour le navigateur. N'ajoutez jamais de clé `service_role`, de mot de passe OAuth ou de secret dans ce dépôt public.

### 2. Schéma et compte administrateur

1. Ouvrez [`supabase-schema.sql`](./supabase-schema.sql) et copiez son contenu dans **SQL Editor** de Supabase.
2. Dans l'éditeur Supabase uniquement, remplacez `your-admin-email@example.com` par l'adresse e-mail du propriétaire, puis exécutez le script.
3. Ne remplacez pas l'adresse dans le fichier du dépôt : la liste des administrateurs doit rester privée. Le script crée les profils, les offres, les amitiés et les messages avec leurs règles RLS.

Le compte correspondant à cette adresse reçoit le rôle administrateur. Les autres comptes peuvent consulter les offres, modifier leur propre profil, envoyer des demandes d'amitié et discuter selon les règles définies dans le schéma.

Pour un projet Supabase déjà configuré, exécutez [`supabase-usernames-and-login-analytics.sql`](./supabase-usernames-and-login-analytics.sql) en entier dans **SQL Editor**. Il ajoute les noms d’utilisateur uniques, attribue un identifiant aux comptes existants et protège la création des profils si un ancien trigger d'inscription ne fournit pas encore le nom d’utilisateur. Il crée aussi la table de présence, dont les lectures sont réservées aux administrateurs. Ne réexécutez pas le schéma complet avec l’adresse administrateur fictive si vous l’avez déjà remplacée dans Supabase.

Déployez ensuite les fonctions Supabase depuis le dépôt, après avoir lié le projet avec la CLI Supabase :

```sh
supabase link --project-ref <project-ref>
supabase functions deploy username-login
supabase functions deploy record-login-presence
```

La clé `service_role` est utilisée uniquement par les fonctions côté serveur et ne doit jamais être ajoutée à `config.js` ou au site. Les nouveaux comptes choisissent un nom public unique de 3 à 24 caractères (`a-z`, chiffres, point ou tiret bas); les membres OAuth reçoivent un identifiant généré qu’ils peuvent modifier dans **Mon profil**. La connexion accepte l’adresse e-mail ou le nom d’utilisateur avec le même mot de passe.

Le panneau d’administration affiche les membres vus au cours des cinq dernières minutes et leur répartition par pays; il s’actualise toutes les 15 secondes. Le navigateur envoie une présence toutes les minutes. La fonction transmet l’adresse IP au service GeoIP ipapi.co afin d’estimer le pays; OFM VA ne stocke ni l’adresse IP ni un historique de connexions, seulement le code pays, la dernière activité et la date de vérification du pays par compte. Ces données ne sont lisibles que par les administrateurs. La notice est aussi affichée dans le formulaire d’accès et les paramètres du compte.

Les photos de profil et le logo du site sont publics pour apparaître dans l'espace membre. Seuls les administrateurs peuvent modifier le logo; chaque membre ne peut gérer que sa propre photo. La présentation, la localisation et le lien de portfolio sont stockés séparément et restent accessibles uniquement à leur propriétaire. Le script migre aussi les anciennes présentations vers cet espace privé.

Dans les discussions, les membres peuvent envoyer une photo JPG, PNG, WebP ou AVIF de 5 Mo maximum, modifier le texte de leurs messages et supprimer leurs propres messages. Les photos de discussion utilisent un stockage privé : seules les personnes pouvant lire le message peuvent afficher sa photo.

Pour réparer la réception des messages privés sur un projet déjà configuré, exécutez [`supabase-fix-private-message-read-policy.sql`](./supabase-fix-private-message-read-policy.sql) dans **SQL Editor**. La politique de lecture doit vérifier que l'expéditeur et le destinataire sont amis; le correctif autorise chaque participant à lire le fil tout en préservant cette restriction. Le déploiement GitHub Pages seul ne modifie pas les règles de la base Supabase.

Les descriptions d'offres sont affichées en entier. Chaque offre peut être associée à un maximum de trois réseaux sociaux ou postes, dont « Chatteur ». Le compteur affiche les membres connectés uniques qui ont vu la carte de l'offre; un même membre n'est compté qu'une fois par offre.

### 3. E-mail de confirmation

Dans **Authentication → Providers → Email**, activez l'inscription et la confirmation de l'adresse e-mail. Dans **Authentication → Email Templates → Confirm signup**, utilisez `{{ .Token }}` dans le message pour envoyer le code à 6 chiffres demandé par le site (et non `{{ .ConfirmationURL }}`). Après validation, l'application crée la session et redirige vers le tableau de bord. La limite d'envoi et la durée de validité du code restent celles définies dans Supabase.

Le modèle peut afficher le code ainsi :

```html
<p>Votre code de confirmation OFM VA : <strong>{{ .Token }}</strong></p>
```

Le SMTP par défaut de Supabase est réservé aux adresses de l'équipe du projet et soumis à une limite d'envoi basse. Pour accepter les inscriptions d'autres adresses, configurez un SMTP personnalisé dans **Authentication → SMTP Settings**. Consultez le [guide SMTP de Supabase](https://supabase.com/docs/guides/auth/auth-smtp). N'enregistrez jamais les identifiants SMTP dans ce dépôt.

### 4. Connexion Google et Discord

Dans **Authentication → Providers**, activez Google et Discord, puis ajoutez les identifiants OAuth fournis par chaque fournisseur dans les paramètres Supabase. Ne les placez jamais dans les fichiers du site.

Ajoutez l'URL de rappel affichée par Supabase dans la configuration OAuth du fournisseur, généralement `https://<project-ref>.supabase.co/auth/v1/callback`. Dans **Authentication → URL Configuration**, définissez l'URL du site et autorisez le retour vers :

```text
https://nomena137.github.io/ofm-va/dashboard.html
```

Le tableau de bord redirige ensuite les comptes non connectés vers la page d'accès.

## Déploiement GitHub Pages

Le workflow [Deploy GitHub Pages](./.github/workflows/deploy.yml) publie le site à chaque push sur `main`. Dans le dépôt GitHub, activez **Settings → Pages → Source: GitHub Actions**. Le site public est disponible à l'adresse :

```text
https://nomena137.github.io/ofm-va/
```

GitHub Pages ne nécessite pas de serveur applicatif. Les fonctions de connexion et les données nécessitent toutefois le projet Supabase configuré ci-dessus. Les nouvelles offres et l'activité de la communauté restent vides tant que de vraies données n'ont pas été ajoutées.

### Icônes de marques

Les logos locaux dans [`assets/brands`](./assets/brands) évitent une dépendance à un CDN à l'affichage. Les icônes de réseaux sociaux viennent de [Simple Icons](https://simpleicons.org/) (CC0), le logo LinkedIn de [Bootstrap Icons](https://icons.getbootstrap.com/) (licence MIT incluse) et le logo Google de FirebaseUI (licence Apache 2.0 incluse). Les marques et logos restent la propriété de leurs détenteurs respectifs.
