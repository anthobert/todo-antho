# To-Do PWA (2 vues)

## HTTPS tunnel (micro sur téléphone)
1. Installer les dépendances :
```bash
npm install
```
2. Lancer le serveur + tunnel HTTPS :
```bash
npm run dev:https
```
3. Ouvrir sur le téléphone l’URL HTTPS affichée par localtunnel.

Note : le serveur local reste en HTTP, le tunnel fournit l’HTTPS.

## Lancer en local

### VS Code Live Server
1. Installer l’extension **Live Server**.
2. Ouvrir `index.html`.
3. Clic droit → **Open with Live Server**.

### npx serve
1. Ouvrir un terminal dans le dossier du projet.
2. Exécuter :
```bash
npx serve .
```
3. Ouvrir l’URL affichée dans le terminal.

## Tester l’installation PWA

### Android (Chrome)
1. Ouvrir l’app sur Chrome.
2. Menu (⋮) → **Installer l’application**.
3. Confirmer l’installation.

### iPhone (Safari)
1. Ouvrir l’app sur Safari.
2. Bouton **Partager** → **Sur l’écran d’accueil**.
3. Valider l’ajout.

## PWA
- Manifest : `manifest.webmanifest`
- Service worker : `sw.js`
- Icônes : `icons/icon-192.png`, `icons/icon-512.png`

## Dictée vocale
- La dictée repose sur la Web Speech API et fonctionne surtout sur Chrome/Android. Selon le navigateur, la qualité peut varier ou être indisponible.
- Activer : cliquer sur **🎤 Dicter**.  
- Arrêter : cliquer sur **Stop** (ou changer de page).  
- Confidentialité : l’app ne stocke pas la voix. La reconnaissance est gérée par le navigateur, qui peut s’appuyer sur ses propres services.
- Conseils : parler clairement, faire des pauses, et dire **“nouvelle ligne”** pour insérer un saut de ligne.
