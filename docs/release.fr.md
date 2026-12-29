# Héberger le portfolio ailleurs que sur GitHub Pages

[English](release.md)

Le site public reste sur GitHub Pages, qui sert la branche `master` telle quelle. À côté, GitHub sait fabriquer une **image** du site : une boîte prête à démarrer, avec son petit serveur web, que le Raspberry Pi télécharge et lance. Ce guide explique comment la publier, et quoi faire le jour où tu quittes GitHub Pages.

## 1. Une seule fois : la clé de signature

La signature prouve au Pi que l'image vient bien de toi. Sur ton ordinateur, **jamais sur le Pi**, avec cosign déjà installé :

```bash
mkdir ~/portfolio-key && cd ~/portfolio-key
umask 077
cosign generate-key-pair
```

1. Choisis un long mot de passe, gardé dans ton gestionnaire de mots de passe.
2. Sur la page du dépôt, **Settings > Secrets and variables > Actions > New repository secret** : `COSIGN_PRIVATE_KEY` (tout le contenu de `cosign.key`), puis `COSIGN_PASSWORD` (le mot de passe).
3. Garde `cosign.key` dans ton gestionnaire de mots de passe, puis supprime le fichier.
4. Sur la branche `develop`, **Add file > Upload files** : ajoute `cosign.pub` à la racine.

Ce dépôt est public. Ses secrets ne sont pas donnés aux pull requests venues d'autres comptes, mais lis tout changement sous `.github/` avant de le fusionner : il pourrait lire la clé.

## 2. Publier une version

Le code à publier doit être dans `develop` ou `master`. Pour publier `develop` :

```bash
git fetch origin
git tag v1.0.0 origin/develop
git push origin v1.0.0
```

Dans l'onglet **Actions**, quand `publish` est vert, son résumé affiche `ghcr.io/minepopthereal/portefolio@sha256:…` : c'est l'image à installer. Pour la suivante, prends un nouveau numéro. Ne réutilise jamais un numéro publié.

## 3. L'installer sur le Pi

Dans le dépôt `server`, écris ce digest dans `apps/portfolio/compose.yaml`, avec une copie de `cosign.pub` à côté, puis lance `make update APP=portfolio`. La signature est vérifiée d'abord. Pour l'éteindre : `make stop APP=portfolio`. Le portfolio ne garde aucune donnée : il n'y a rien à sauvegarder.

## 4. Quitter GitHub Pages

À faire dans cet ordre. Le Pi doit d'abord être ouvert sur internet, avec un nom de domaine : voir le dépôt `server`.

1. Dans `Dockerfile`, change la ligne `ARG SITE_ADDRESS=` : la nouvelle adresse, avec une barre `/` à la fin. C'est le seul endroit à changer pour l'image.
2. Publie une version et installe-la. Vérifie le site à sa nouvelle adresse, sur ton téléphone en 4G.
3. Laisse GitHub Pages en service quelque temps, avec un lien vers la nouvelle adresse : `minepopthereal.github.io` ne peut pas mener au Pi, et les anciens liens continuent d'y arriver.
4. Dans Google Search Console, ajoute la nouvelle adresse et son `sitemap.xml`.
5. Seulement ensuite, éteins GitHub Pages : **Settings > Pages**. Pour revenir en arrière, rallume-le au même endroit.

## En cas de problème

| Message | Que faire |
|---|---|
| « Cannot publish: … » | Fais ce que dit chaque ligne. S'il manquait `cosign.pub`, ajoute-le à `develop`, puis publie le numéro suivant |
| « the import map of index.html changed » | Remplace la valeur `sha256-…` de `container/Caddyfile` par celle du message |
| « already exists: use a new version number » | Prends le numéro suivant |
| « Cannot tell whether … exists » | Attends, puis **Re-run failed jobs** |
| L'image est publiée mais pas signée | Ne l'installe pas, publie le numéro suivant |
