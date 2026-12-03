# Deployment Guide

## Firebase & Cloud Firestore
1. Ensure `firebase-applet-config.json` points to the provisioned Firebase project and Firestore database ID.
2. Lint security rules before any deployment:
   ```bash
   npx eslint firestore.rules
   ```
3. Deploy `firestore.rules` to Firebase via the configured deployment workflow.

## Web Hosting & PWA
1. Build the static production bundle:
   ```bash
   npm run build
   ```
2. Verify `dist/manifest.webmanifest` and `dist/sw.js` are emitted by `vite-plugin-pwa`.
3. Deploy `dist/` to your HTTPS hosting provider (HTTPS is required for service worker registration and PWA installation).

## Backup & Recovery
- Source code and security rules are backed up in GitHub.
- Database exports and periodic restoration checks should be logged under `Settings -> Backup & Recovery Verification Log` and recorded in `AVR/`.
