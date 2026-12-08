// =========================================================================
// LabTrack Pro — Cloud & School Configuration
// Fill these values ONCE before uploading to GitHub Pages.
// You can also update/override them anytime from the in-app Cloud Settings!
// =========================================================================
window.LABTRACK_CONFIG = {
  // 1. Firebase Configuration (Firebase Console -> Project Settings -> Web App)
  // For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBvhdRILVN6Xu3vilGXgyNI8nxctBS3fH0",
  authDomain: "labtrack-pro-advance.firebaseapp.com",
  projectId: "labtrack-pro-advance",
  storageBucket: "labtrack-pro-advance.firebasestorage.app",
  messagingSenderId: "1051422014442",
  appId: "1:1051422014442:web:de99d6475e899b8bfad093",
  measurementId: "G-XBS9CHVYJQ"
},

  // 2. Cloudinary Configuration (Free Tier Unsigned Upload Preset for Photos)
  cloudinary: {
    cloudName: "lejmuzv4",      // e.g. "dxyz12345"
    uploadPreset: "labtrack_Advance"    // e.g. "labtrack_unsigned" (Mode: Unsigned)
  },

  // 3. Google Sheets Automatic Backup Mirror (Apps Script Web App /exec URL)
  gasBackupUrl: "https://script.google.com/macros/s/AKfycbyN1X9SL8Xzs4pW5jllFUjIFqikl3o0wrA9Yerof94yQeRPgs0or3qQ8VqcJuuZruCNRA/exec",

  // 4. School & Lab In-charge Defaults
  school: {
    name: "Mano Baijnath +2 High School, Kulharia",
    shortName: "Mano Baijnath +2 H.S. Kulharia",
    district: "Dist: Bhojpur (Bihar)",
    udise: "10290404007",
    hm: "Sri Manoj Kumar Mishra",
    phy: "Sri Sanjeet Kumar",
    chem: "Sri Mahendra Prasad",
    bio: "Sri Javed Iqbal",
    ism910: "Sri Tej Narayan & Smt. Shyamli"
  }
};
