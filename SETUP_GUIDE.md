# LabTrack Pro — GitHub + Firebase + Cloudinary + Google Sheets Setup Guide
**School:** Mano Baijnath +2 High School, Kulharia (Bhojpur, Bihar)

## 📁 Files Included in This Bundle
1. `index.html` — Main PWA Web Application (Login Gate, Live Sync, Quick Arrange, Gallery, Zero-Blank-Page Color/B&W Print Studio)
2. `config.js` — Paste your Firebase, Cloudinary & Google Apps Script URLs ONCE here
3. `data.js` — All 382 Science Lab Catalog Items (Class 11-12 & Class 9-10)
4. `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`, `icon.svg` — PWA Offline App files (Install directly on Android Chrome/Brave)
5. `Code.gs` — Google Apps Script for Google Sheets Automatic Backup Mirror (with clickable Cloudinary Photo Links + ActivityLogs + Summary)
6. `firebase-rules.json` — Strict Firebase Realtime Database security rules

---

## Step 1: Firebase Setup (Login + Real-Time Cross-Device Sync)
1. Open [Firebase Console](https://console.firebase.google.com/) and open/create your project.
2. **Enable Authentication:**
   - Go to **Build -> Authentication -> Sign-in method -> Email/Password -> Enable**.
   - Go to **Users -> Add user** and add your authorized email & password (only accounts created here can log in!).
3. **Enable Realtime Database:**
   - Go to **Build -> Realtime Database -> Create Database**.
   - Open the **Rules** tab and paste the contents of `firebase-rules.json`:
     ```json
     {
       "rules": {
         ".read": "auth != null",
         ".write": "auth != null"
       }
     }
     ```
   - Click **Publish**.
4. **Get Web Config:**
   - Go to **Project Settings (⚙️) -> Your apps -> Web (`</>`)** and copy `apiKey`, `authDomain`, `databaseURL`, `projectId`, `appId`.

---

## Step 2: Cloudinary Setup (Free Cloud Photo Storage)
1. Log in to [Cloudinary](https://cloudinary.com/) (Free Tier).
2. Copy your **Cloud Name** from the Dashboard.
3. Go to **Settings (⚙️) -> Upload -> Upload presets -> Add upload preset**:
   - **Signing Mode:** `Unsigned`
   - **Preset name:** e.g. `labtrack_unsigned`
   - **Folder:** `labtrack_pro`
   - Click **Save**.

---

## Step 3: Google Sheets Backup Mirror (`Code.gs`)
1. Open your Google Sheet -> **Extensions -> Apps Script**.
2. Delete existing code and paste the complete code from `Code.gs`.
3. Click **Save**, then **Deploy -> New deployment -> Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
4. Copy the generated `/exec` Web App URL.
5. Every sync automatically updates 3 tabs: **Inventory** (with clickable `📷 View Photo` Cloudinary link!), **ActivityLogs**, and **Summary**.

---

## Step 4: Fill `config.js` & Deploy to GitHub Pages
1. Open `config.js` and paste your Firebase keys, Cloudinary `cloudName` + `uploadPreset`, and Google Apps Script `gasBackupUrl`.
2. Upload all files (`index.html`, `config.js`, `data.js`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`, `icon.svg`) to your GitHub repository root.
3. Go to **GitHub Repo -> Settings -> Pages -> Branch: `main` -> Save**.
4. Open your live GitHub Pages URL on any phone -> Sign in with your Firebase email/password -> Tap **📲 Install** to add LabTrack Pro to your home screen!
