// =========================================================================
// LabTrack Pro v8.0 — Cloud & School Configuration (READY TO DEPLOY)
// Mano Baijnath +2 High School, Kulharia (Bhojpur, Bihar)
// =========================================================================
window.LABTRACK_CONFIG = {
  // 1. Firebase Configuration (Asia-Southeast1 Realtime DB + Auth)
  firebase: {
    apiKey: "AIzaSyBvhdRILVN6Xu3vilGXgyNI8nxctBS3fH0",
    authDomain: "labtrack-pro-advance.firebaseapp.com",
    databaseURL: "https://labtrack-pro-advance-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "labtrack-pro-advance",
    storageBucket: "labtrack-pro-advance.firebasestorage.app",
    messagingSenderId: "1051422014442",
    appId: "1:1051422014442:web:de99d6475e899b8bfad093",
    measurementId: "G-XBS9CHVYJQ"
  },

  // 2. Cloudinary Configuration (Free Tier Unsigned Upload Preset for Photos)
  cloudinary: {
    cloudName: "lejmuzv4",
    uploadPreset: "labtrack_Advance"
  },

  // 3. Google Sheets Automatic Backup Mirror (LabTrack Inventory + Logs + Summary)
  gasBackupUrl: "https://script.google.com/macros/s/AKfycbyN1X9SL8Xzs4pW5jllFUjIFqikl3o0wrA9Yerof94yQeRPgs0or3qQ8VqcJuuZruCNRA/exec",

  // 4. Smart Class Google Sheet Student Reader URL (Optional — paste /exec URL of SmartClass_StudentReader.gs)
  smartClassStudentsGasUrl: "https://script.google.com/macros/s/AKfycbxA29O-JqDxGSZkQp6xJlAQ2AUPY3wXKeqLmQPQ4pmXZuoKP1WjiebX9kF2qOqzHKPjcw/exec",

  // 5. Optional Remove.bg API Key (Free 50 HD cutouts/mo; built-in free BG remover works without key!)
  removeBgApiKey: "",

  // 6. School & Lab In-charge Defaults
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
