# Installation Guide

## Prerequisites
- Node.js 20+
- npm or bun
- Configured `firebase-applet-config.json` in the repository root

## Local Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the development server on port 3000:
   ```bash
   npm run dev
   ```
3. Run TypeScript checks and Firestore rules lint:
   ```bash
   npm run lint
   npx eslint firestore.rules
   ```
4. Build for production:
   ```bash
   npm run build
   ```
