# LabTrack Pro 3D (Neon Edition v7.0) — Deploy Guide
**School:** Mano Baijnath +2 High School, Kulharia (Bhojpur, Bihar)

## What Was Fixed in `config.js`
1. Removed the invalid `const firebaseConfig =` inside `window.LABTRACK_CONFIG = { ... }` and replaced it with the proper `firebase: { ... }` property.
2. Added your exact Asia-Southeast1 Realtime Database URL:
   `https://labtrack-pro-advance-default-rtdb.asia-southeast1.firebasedatabase.app`
3. Preserved your Cloudinary (`lejmuzv4` / `labtrack_Advance`) and Google Apps Script `/exec` URL.

## Quick Deploy Steps (2 Minutes)
1. Unzip `LabTrackPro_Neon3D_GitHub_Ready-v2.zip`.
2. Upload all web files (`index.html`, `styles.css`, `app.js`, `config.js`, `data.js`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`, `icon.svg`) to your GitHub repo root (`LabTrackAdvance`).
3. Verify Firebase Realtime Database Rules (`firebase-rules.json`) are published:
   ```json
   {
     "rules": {
       ".read": "auth != null",
       ".write": "auth != null"
     }
   }
   ```
4. Open the GitHub Pages URL on your **first phone** -> Sign in -> Open **Menu (`☰`) -> Cloud Sync -> ⬆️ Push All** once.
5. Open the exact same GitHub Pages URL on your **second phone** -> You will see the Firebase Login Screen directly (no manual cloud entry needed!) -> Sign in and all 382 items + verified statuses + Cloudinary photos will sync automatically in real time!
6. Tap **📲 Install** in Chrome/Brave to use it as a full standalone Android app.
