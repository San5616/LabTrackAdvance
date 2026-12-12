# LabTrack Pro v8.0 — Complete Upgrade & Deployment Guide
**School:** Mano Baijnath +2 High School, Kulharia (Bhojpur, Bihar)

## What's New in v8.0
1. **True 3D Coverflow + Vertical Flip + 180° Tap-to-Flip + Filmstrip Scrubber**
2. **Rack / Godrej Visual Explorer** (`Table | Cards | 3D | Racks` 4-way switcher)
3. **BoxTrack Pro Smart Autofill** in Main Search, Add/Edit Item & Quick Arrange (with `11-12 PHY` / `9-10 ISM` badges & `Pick` button)
4. **Pro Cards Verified Date & Time** + Vibrant Subject Color-Coded Depth (Cyan/Purple/Emerald in both Light & Dark modes)
5. **Settings Master Lists — Auto-Cascade Rename + Unsaved Confirmation Guard**
6. **Filtered & Rack-Wise Bulk Transfer** (`Select All Filtered`, `Bulk Shift Filtered`, `Entire Godrej/Table Source -> Target`)
7. **Smart Teacher/Student Issue + Quantity-Wise Issue + Smart Return (OK vs Damaged) + Pending Dues Print Sheet**
8. **Shared School Firebase Architecture (`school_shared/students` & `school_shared/teachers`)** + 1-Click Smart Class Google Sheet Sync (`SmartClass_StudentReader.gs`) & CSV/JSON Student Import!

## Quick GitHub Deploy (2 Minutes)
1. Unzip `LabTrackPro_v8_0_GitHub_Ready.zip`.
2. Upload `index.html`, `styles.css`, `app.js`, `config.js`, `data.js`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`, `icon.svg` to your GitHub repo (`LabTrackAdvance`).
3. *(Optional for PendingDues tab in LabTrack Google Sheet)*: Update your LabTrack Apps Script with the new `Code.gs` via **Deploy -> Manage deployments -> Edit -> New version**.
4. *(Optional for 1-Click Student Sync from Smart Class Sheet)*: Paste `SmartClass_StudentReader.gs` into your Smart Class Google Sheet -> Deploy Web App (*Anyone*) -> paste the `/exec` URL into **Menu (`☰`) -> Students & Teachers Sync -> Smart Class Sync**!
