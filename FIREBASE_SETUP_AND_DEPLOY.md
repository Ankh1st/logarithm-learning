# LOGARITHM LEARNING — Firebase Setup & Hosting Deployment Guide

This project is a static React + Vite + Tailwind + Firebase LMS built to run on the **Firebase Spark (free) plan** with **zero Node.js backend** required in production.

---

## 1. Prerequisites
- Node.js 18+ and npm installed
- A Firebase project on the Spark (free) plan (already linked in `firebase-applet-config.json`)
- Firebase CLI: `npm install -g firebase-tools`

## 2. Firebase Console Configuration
1. **Authentication**:
   - Open [Firebase Console](https://console.firebase.google.com/) → **Authentication → Sign-in method**.
   - Ensure **Google** provider is enabled.
   - Under **Authentication → Settings → Authorized domains**, verify `localhost` and your `.web.app` / `.firebaseapp.com` domains are listed.
2. **Cloud Firestore & Free File Links**:
   - Firestore rules are defined in `firestore.rules` and schema blueprint in `firebase-blueprint.json` covering `grades`, `lessons`, `materials`, `quizzes`, `challenges`, `admins`, and `parentReports`.
   - Students read published lessons, additional materials, quizzes, and challenges without signing in. Self-assessment quiz results and challenge XP/badges stay strictly in browser memory / `localStorage` and are never uploaded to Firebase.
   - Because Firebase Storage requires a Blaze billing upgrade on newer projects, additional materials (PDF, DOC/DOCX, PPT/PPTX, images, videos, ZIP, links) support Google Drive links and external URLs so the entire LMS runs 100% free on the Spark plan.
   - Only verified administrator accounts (`ankhbayar2nk6@moes.edu.mn` or UIDs added in the `admins` collection) can write content or import Code.org CSV parent reports.
   - Parents read only their own child's report via a unique high-entropy access code (`LOG-XXXX-XXXX`); public listing of `parentReports` is blocked in `firestore.rules`.

## 3. Exporting as ZIP & Running Locally
1. In Google AI Studio, click **Download / Export ZIP** to save the project archive, then unzip it into a folder.
2. Install dependencies and build the static bundle:
   ```bash
   npm install
   npm run build
   ```
   This produces the static production files inside `dist/`.

## 4. Deploying to Firebase Hosting (Free Spark Plan)
1. Log in to Firebase CLI:
   ```bash
   firebase login
   ```
2. Select your Firebase project (found in `firebase-applet-config.json`):
   ```bash
   firebase use gen-lang-client-0619719295
   ```
3. Deploy the static site and Firestore security rules:
   ```bash
   firebase deploy --only hosting,firestore:rules
   ```
4. Once deployed, open your live `.web.app` URL, visit **Админ**, sign in with Google, and click **"Жишээ хичээлүүдийг Firestore-д суулгах"** to populate Grades 4–9 in Cloud Firestore.
