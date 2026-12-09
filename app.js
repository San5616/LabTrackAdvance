// =========================================================================
// LabTrack Pro 3D — Neon Glassmorphism Edition (v7.0)
// Mano Baijnath +2 High School, Kulharia (Bhojpur, Bihar)
// =========================================================================

// ================= STORAGE KEYS & GLOBAL STATE =================
const LS_DATA = 'MBHS_LABTRACK_ULTIMATE_V4';       // Preserves existing verified items
const LS_BIN = 'MBHS_LABTRACK_BIN_V4';
const LS_LOGS = 'MBHS_LABTRACK_LOGS_V4';
const LS_MASTER = 'MBHS_LABTRACK_MASTER_V4';
const LS_CLOUD = 'MBHS_LABTRACK_CLOUD_V7';         // Fresh clean key so old broken overrides don't break sync!
const LS_VERIFY_CFG = 'MBHS_VERIFY_CFG_V1';
const LS_LAST_BACKUP = 'MBHS_LAST_BACKUP_V6';
const LS_APPLOCK = 'MBHS_APPLOCK_V7';
const LS_VIEW_MODE = 'MBHS_VIEW_MODE_V7';
const SECRET_PIN = '5616';
const CLIENT_SESSION_ID = 'sess_' + Math.random().toString(36).slice(2, 10);

let inventory = [];
let recycleBin = [];
let activityLogs = [];
let rolesMap = {};
let currentUserRole = 'admin';
let isSafeMode = true;
let activeQuickView = 'ALL';
let activeMainView = localStorage.getItem(LS_VIEW_MODE) || 'table';
let onlySelectedMode = false;
let selectedIdsSet = new Set();
let currentPhotoUrl = '';
let isItemFormDirty = false;
let printPrivateUnlocked = false;
let isColorPrint = true;
let isPreviewFitScreen = true;
let galleryCols = 3;
let deckIndex = 0;
let deferredPwaPrompt = null;
let appUnlockedThisSession = false;
let enteredLockPin = '';

// Firebase runtime handles
let fbApp = null;
let fbAuth = null;
let fbDb = null;
let currentUser = null;
let fbListenerAttached = false;
let syncDebounceTimer = null;
let gasDebounceTimer = null;

// Smart Photo Studio state
let studioTargetMode = 'item';
let studioRawImg = null;
let studioRawBlob = null;
let studioAiCutoutImg = null;
let studioMode = 'original'; // 'original' | 'smart' | 'removebg'
let studioBgColor = '#ffffff';

let verifyCfg = { showCol: true, lockBtn: false, showQty: true, showLoc: true, showRem: true, showPrice: true, zoom: '1' };

let masterLists = {
  labs: ['11-12 Physics Lab', '9-10 Science Lab', '11-12 Chemistry Lab', '11-12 Biology Lab', 'Dark Room', 'Store Room'],
  godrejs: ['Unpacked / In Carton Box', 'Godrej No. 1', 'Godrej No. 2', 'Godrej No. 3', 'Godrej No. 4', 'Godrej No. 5', 'Optical Table Rack', '9-10 Transfer Box'],
  partitions: ['Not Assigned Yet', 'Partition A - Top Shelf', 'Partition B - Upper Middle', 'Partition C - Lower Middle', 'Partition D - Bottom Shelf', 'Inside Locker Drawer'],
  categories: ['Optics', 'Mechanics', 'Electricity & Magnetism', 'Heat & Sound', 'Glassware', 'Chemicals', 'Specimens & Models', 'General Tools'],
  experiments: [
    'General / Unassigned',
    'PHY: Vernier, Screw Gauge & Spherometer',
    'PHY: Mechanics, Pendulum & Friction',
    'PHY: Optics (Lens, Mirror, Prism, Bench)',
    'PHY: Electricity (Ohm, Meter Bridge, Potentiometer)',
    'PHY: Heat, Sound & Resonance',
    'Chem: Titration & Volumetric Analysis',
    'Chem: Salt Analysis & Reagents',
    'Bio: Microscopy, Slides & Dissection',
    'Bio: Specimens & Models',
    '9-10: Science Practical Kit'
  ]
};

// ================= CONFIG LOADER & AUTO-SANITIZER =================
function sanitizeDbUrl(u) {
  if (!u || typeof u !== 'string') return '';
  let clean = u.trim().replace(/^Https:\/\//i, 'https://').replace(/\/+$/, '');
  // Reject mistaken storageBucket URLs
  if (clean.includes('firebasestorage.app') || clean.includes('appspot.com')) return '';
  if (clean && !clean.startsWith('http')) clean = 'https://' + clean;
  return clean;
}

function getEffectiveCloudConfig() {
  const base = window.LABTRACK_CONFIG || { firebase: {}, cloudinary: {}, gasBackupUrl: '', removeBgApiKey: '', school: {} };
  const saved = JSON.parse(localStorage.getItem(LS_CLOUD) || '{}');
  const baseDbUrl = sanitizeDbUrl(base.firebase?.databaseURL || '');
  const savedDbUrl = sanitizeDbUrl(saved.fbDbUrl || '');
  return {
    configJsLoaded: !!window.LABTRACK_CONFIG,
    firebase: {
      apiKey: saved.fbApiKey || base.firebase?.apiKey || '',
      authDomain: saved.fbAuthDomain || base.firebase?.authDomain || '',
      databaseURL: savedDbUrl || baseDbUrl,
      projectId: saved.fbProjectId || base.firebase?.projectId || '',
      storageBucket: base.firebase?.storageBucket || '',
      messagingSenderId: base.firebase?.messagingSenderId || '',
      appId: saved.fbAppId || base.firebase?.appId || ''
    },
    cloudinary: {
      cloudName: saved.cloudName || base.cloudinary?.cloudName || '',
      uploadPreset: saved.uploadPreset || base.cloudinary?.uploadPreset || ''
    },
    gasBackupUrl: saved.gasUrl || base.gasBackupUrl || '',
    removeBgApiKey: saved.removeBgKey || base.removeBgApiKey || '',
    autoSync: saved.autoSync !== undefined ? saved.autoSync : true
  };
}

function populateCloudModalInputs() {
  const c = getEffectiveCloudConfig();
  document.getElementById('cfgFbApiKey').value = c.firebase.apiKey;
  document.getElementById('cfgFbAuthDomain').value = c.firebase.authDomain;
  document.getElementById('cfgFbDbUrl').value = c.firebase.databaseURL;
  document.getElementById('cfgFbProjectId').value = c.firebase.projectId;
  document.getElementById('cfgFbAppId').value = c.firebase.appId;
  document.getElementById('cfgCloudName').value = c.cloudinary.cloudName;
  document.getElementById('cfgUploadPreset').value = c.cloudinary.uploadPreset;
  document.getElementById('cfgRemoveBgKey').value = c.removeBgApiKey;
  document.getElementById('cfgGasUrl').value = c.gasBackupUrl;
  document.getElementById('cfgAutoSync').checked = c.autoSync;
  renderCloudHealth();
}

function renderCloudHealth() {
  const box = document.getElementById('cloudHealthBox');
  if (!box) return;
  const c = getEffectiveCloudConfig();
  const pill = (ok, label, detail) => `
    <div class="flex items-center justify-between gap-2">
      <span class="font-bold ${ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}">${ok ? '✅' : '❌'} ${label}</span>
      <span class="font-mono text-[9.5px] opacity-75 truncate max-w-[190px]">${detail}</span>
    </div>`;
  box.innerHTML =
    '<div class="font-extrabold text-indigo-600 dark:text-cyan-300 uppercase text-[10px] mb-1">🩺 Cloud Config Health Checker</div>' +
    pill(c.configJsLoaded, 'config.js Loaded', c.configJsLoaded ? 'Syntax OK' : 'Missing or Syntax Error') +
    pill(!!(c.firebase.apiKey && c.firebase.databaseURL), 'Firebase RTDB URL', c.firebase.databaseURL || 'Missing databaseURL') +
    pill(!!currentUser, 'Firebase Auth Session', currentUser ? currentUser.email : 'Not Logged In') +
    pill(!!(c.cloudinary.cloudName && c.cloudinary.uploadPreset), 'Cloudinary Photos', c.cloudinary.cloudName ? `${c.cloudinary.cloudName} / ${c.cloudinary.uploadPreset}` : 'Not Set') +
    pill(!!c.gasBackupUrl, 'Google Sheets Mirror', c.gasBackupUrl ? 'Connected (/exec)' : 'Not Set');
}

function openCloudModal() {
  populateCloudModalInputs();
  openModal('cloudModal');
}

function resetCloudToConfigJs() {
  localStorage.removeItem(LS_CLOUD);
  populateCloudModalInputs();
  alert('✅ Local Cloud override clear ho gaya — ab fresh config.js values active hain! Page reload ho raha hai.');
  location.reload();
}

// ================= HELPERS =================
function shortSubj(s) {
  if (!s) return '';
  const low = s.toLowerCase();
  if (low.startsWith('phy')) return 'PHY';
  if (low.startsWith('chem')) return 'Chem';
  if (low.startsWith('bio')) return 'Bio';
  return s;
}

function normalizeLabStatus(statusStr, clsGroup) {
  if (!statusStr) return clsGroup === '9-10' ? 'In 9-10 ISM Lab' : 'In Phy Lab';
  if (statusStr === 'In 11-12 Physics Lab' || statusStr === 'In Phy Lab') return 'In Phy Lab';
  if (statusStr === 'Pending Transfer to 9-10' || statusStr === 'Transferred to 9-10 Lab' || statusStr === 'In 9-10 ISM Lab') return 'In 9-10 ISM Lab';
  if (statusStr === 'Transferred to Chemistry Lab') return 'Transferred to Chem Lab';
  if (statusStr === 'Transferred to Biology Lab') return 'Transferred to Bio Lab';
  return statusStr;
}

function getCompactTimestamp() {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  let hr = d.getHours();
  const min = String(d.getMinutes()).padStart(2, '0');
  const ampm = hr >= 12 ? 'pm' : 'am';
  hr = hr % 12 || 12;
  return `${dd}/${mm}/${yy} ${hr}:${min} ${ampm}`;
}

function emailKey(email) {
  return (email || '').toLowerCase().replace(/[^a-z0-9]/g, '_');
}

function autoDetectCategory(name, subject) {
  const n = (name || '').toLowerCase();
  if (/lens|mirror|prism|optical|telescope|microscope|glass slab|magnifying/.test(n)) return 'Optics';
  if (/ammeter|voltmeter|galvanometer|rheostat|resistance|potentiometer|multimeter|battery|plug key|commutator|transformer|wire|switch|electromagnet/.test(n)) return 'Electricity & Magnetism';
  if (/vernier|screw gauge|spherometer|pendulum|weight|spring balance|pulley|inclined|friction|metre scale|meter scale|stopwatch|stop watch|plumb|tuning fork|resonance/.test(n)) return 'Mechanics';
  if (/thermometer|calorimeter|spirit lamp|bunsen|water bath/.test(n)) return 'Heat & Sound';
  if (/beaker|flask|test tube|cylinder|burette|pipette|funnel|watch glass|petri|desiccator|condenser|gas jar/.test(n)) return 'Glassware';
  if (/acid|hydroxide|sulphate|chloride|nitrate|carbonate|iodide|bromide|indicator|litmus|phenolphthalein|methyl|ethanol|acetone|methanol|glycerine|safranin|saffranin|fehling|benedict|borax|urea|glucose|starch/.test(n)) return 'Chemicals';
  if (/specimen|model|slide|torpedo|octopus|grasshopper|spirogyra|volvox|hydra/.test(n)) return 'Specimens & Models';
  return subject === 'Physics' ? 'Mechanics' : 'General Tools';
}

function autoDetectExperiment(name, subject, cls) {
  if (cls === '9-10') return '9-10: Science Practical Kit';
  const n = (name || '').toLowerCase();
  if (subject === 'Physics') {
    if (/vernier|screw gauge|spherometer|metre scale|meter scale|travelling microscope/.test(n)) return 'PHY: Vernier, Screw Gauge & Spherometer';
    if (/lens|mirror|prism|optical|telescope|glass slab/.test(n)) return 'PHY: Optics (Lens, Mirror, Prism, Bench)';
    if (/ammeter|voltmeter|galvanometer|rheostat|resistance|potentiometer|multimeter|battery|plug key|commutator|transformer|wire|switch|cell/.test(n)) return 'PHY: Electricity (Ohm, Meter Bridge, Potentiometer)';
    if (/thermometer|calorimeter|tuning fork|resonance|rubber hammer/.test(n)) return 'PHY: Heat, Sound & Resonance';
    if (/pendulum|weight|spring balance|pulley|inclined|friction|stopwatch|plumb|clamp/.test(n)) return 'PHY: Mechanics, Pendulum & Friction';
  }
  if (subject === 'Chemistry') {
    if (/burette|pipette|conical|volumetric|funnel|wash bottle|indicator|phenolphthalein|methyl/.test(n)) return 'Chem: Titration & Volumetric Analysis';
    return 'Chem: Salt Analysis & Reagents';
  }
  if (subject === 'Biology') {
    if (/specimen|model|torpedo|octopus|grasshopper|spirogyra|volvox|hydra|calotropis|fern|jelly|euphorbia|agaricus|acacia|hirudinaria|cucumaria|dog fish|hippocampus|gorgonia/.test(n)) return 'Bio: Specimens & Models';
    return 'Bio: Microscopy, Slides & Dissection';
  }
  return 'General / Unassigned';
}

function buildDefaultFrom382() {
  const raw = window.RAW_382_ITEMS || [];
  return raw.map(r => {
    const [uid, sr, name, qty, unit, rate, amt, cls, inv, subj] = r;
    return {
      id: uid, sr, name, qty: Number(qty), workingQty: Number(qty), damagedQty: 0,
      unit, rate: Number(rate), amt: Number(amt), classGroup: cls, invoice: inv, subject: subj,
      category: autoDetectCategory(name, subj),
      experimentKit: autoDetectExperiment(name, subj, cls),
      lab: cls === '9-10' ? '9-10 Science Lab' : '11-12 Physics Lab',
      godrej: 'Unpacked / In Carton Box',
      partition: 'Not Assigned Yet',
      transferStatus: cls === '9-10' ? 'In 9-10 ISM Lab' : 'In Phy Lab',
      verified: false, verifiedAt: '', issuedTo: '', returnDate: '', remarks: '', isPrivate: false, photo: ''
    };
  });
}

// ================= BOOTSTRAP & THEME =================
window.addEventListener('DOMContentLoaded', () => {
  const savedTheme = localStorage.getItem('MBHS_THEME') || 'dark';
  applyThemeClass(savedTheme === 'dark');

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  loadLocalWorkspaceState();
  populateCloudModalInputs();
  initSecurityGate();
});

function applyThemeClass(isDark) {
  document.documentElement.classList.toggle('dark', isDark);
  document.body.classList.toggle('dark-ambient', isDark);
  const ic = document.getElementById('themeIcon');
  const badge = document.getElementById('themeNameBadge');
  if (ic) ic.className = isDark ? 'fa-solid fa-sun text-amber-400 w-4' : 'fa-solid fa-moon text-indigo-500 w-4';
  if (badge) badge.innerText = isDark ? 'NEON' : 'LIGHT';
}

function toggleDarkMode() {
  const isDark = !document.documentElement.classList.contains('dark');
  localStorage.setItem('MBHS_THEME', isDark ? 'dark' : 'light');
  applyThemeClass(isDark);
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPwaPrompt = e;
  document.getElementById('pwaInstallBtn')?.classList.remove('hidden');
});

async function triggerPwaInstall() {
  if (!deferredPwaPrompt) return;
  deferredPwaPrompt.prompt();
  const { outcome } = await deferredPwaPrompt.userChoice;
  if (outcome === 'accepted') document.getElementById('pwaInstallBtn')?.classList.add('hidden');
  deferredPwaPrompt = null;
}

function loadLocalWorkspaceState() {
  const savedVerCfg = localStorage.getItem(LS_VERIFY_CFG);
  if (savedVerCfg) verifyCfg = { showCol: true, lockBtn: false, showQty: true, showLoc: true, showRem: true, showPrice: true, zoom: '1', ...JSON.parse(savedVerCfg) };

  const savedMaster = localStorage.getItem(LS_MASTER);
  if (savedMaster) {
    const parsed = JSON.parse(savedMaster);
    masterLists = { ...masterLists, ...parsed };
  }
  const savedBin = localStorage.getItem(LS_BIN);
  if (savedBin) recycleBin = JSON.parse(savedBin);
  const savedLogs = localStorage.getItem(LS_LOGS);
  if (savedLogs) activityLogs = JSON.parse(savedLogs);

  const savedData = localStorage.getItem(LS_DATA);
  if (savedData) {
    inventory = JSON.parse(savedData);
    if (inventory.length === 0 && (window.RAW_382_ITEMS || []).length > 0) {
      inventory = buildDefaultFrom382();
    } else {
      inventory.forEach(i => {
        i.transferStatus = normalizeLabStatus(i.transferStatus, i.classGroup);
        if (!i.experimentKit) i.experimentKit = autoDetectExperiment(i.name, i.subject, i.classGroup);
      });
    }
  } else {
    inventory = buildDefaultFrom382();
  }
  updateLastBackupUI();
}

// ================= AUTHENTICATION GATE + ROLE CHECK =================
function initSecurityGate() {
  const cfg = getEffectiveCloudConfig();
  const hasFirebase = !!(cfg.firebase.apiKey && cfg.firebase.databaseURL);
  const badge = document.getElementById('authModeBadge');
  const fbForm = document.getElementById('firebaseLoginForm');
  const pinForm = document.getElementById('localPinForm');

  if (hasFirebase && typeof firebase !== 'undefined') {
    try {
      fbApp = firebase.apps.length ? firebase.app() : firebase.initializeApp(cfg.firebase);
      fbAuth = firebase.auth();
      fbDb = firebase.database();

      badge.innerHTML = '<i class="fa-solid fa-shield-halved"></i> Firebase Auth & Live Cloud Ready';
      fbForm.classList.remove('hidden');
      pinForm.classList.add('hidden');

      fbAuth.onAuthStateChanged(async (user) => {
        if (user) {
          currentUser = user;
          document.getElementById('loggedInUserEmail').innerText = user.email;
          document.getElementById('lockUserLabel').innerText = `${user.email} — Unlock App`;
          await resolveUserRole(user);
          if (currentUserRole === 'disabled') {
            alert('⛔ Is account ka access Admin dwara disable kar diya gaya hai.');
            await fbAuth.signOut();
            return;
          }
          unlockAppShell();
          attachFirebaseLiveSync();
          maybeTriggerAppLock();
        } else {
          currentUser = null;
          appUnlockedThisSession = false;
          document.getElementById('appLockOverlay').classList.add('hidden');
          document.getElementById('appShell').classList.add('hidden');
          document.getElementById('loginGate').classList.remove('hidden');
        }
      });
    } catch (err) {
      badge.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> Firebase Init Error';
      fbForm.classList.add('hidden');
      pinForm.classList.remove('hidden');
    }
  } else {
    badge.innerHTML = '<i class="fa-solid fa-lock"></i> Local Fallback Mode';
    fbForm.classList.add('hidden');
    pinForm.classList.remove('hidden');
  }
}

async function resolveUserRole(user) {
  if (!fbDb || !user) { currentUserRole = 'admin'; applyRolePermissionsUI(); return; }
  try {
    const snap = await fbDb.ref('labtrack_pro_v6/roles').once('value');
    rolesMap = snap.val() || {};
    const key = emailKey(user.email);
    if (Object.keys(rolesMap).length === 0) {
      // First signed-in owner becomes Admin automatically
      rolesMap[key] = { email: user.email, name: 'Primary Admin', role: 'admin', addedAt: getCompactTimestamp() };
      await fbDb.ref(`labtrack_pro_v6/roles/${key}`).set(rolesMap[key]);
      currentUserRole = 'admin';
    } else if (rolesMap[key]) {
      currentUserRole = rolesMap[key].role || 'viewer';
    } else {
      // Any newly created user without explicit entry defaults to technician
      currentUserRole = 'technician';
    }
  } catch (e) {
    currentUserRole = 'admin';
  }
  applyRolePermissionsUI();
}

function applyRolePermissionsUI() {
  const isAdmin = currentUserRole === 'admin';
  const canEdit = currentUserRole === 'admin' || currentUserRole === 'technician';
  document.querySelectorAll('.role-admin-only').forEach(el => el.classList.toggle('hidden', !isAdmin));
  document.querySelectorAll('.role-edit-only').forEach(el => el.classList.toggle('hidden', !canEdit));

  const badge = document.getElementById('drawerRoleBadge');
  if (badge) {
    badge.innerText = currentUserRole.toUpperCase();
    badge.className = isAdmin
      ? 'px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
      : currentUserRole === 'technician'
      ? 'px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-amber-500/20 text-amber-300 border border-amber-400/30'
      : 'px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-sky-500/20 text-sky-300 border border-sky-400/30';
  }
}

function unlockAppShell() {
  document.getElementById('loginGate').classList.add('hidden');
  document.getElementById('appShell').classList.remove('hidden');
  applyDisplayConfigToDOM();
  populateAllDropdowns();
  switchMainView(activeMainView, false);
  updateBinBadge();
  updateAppLockDrawerBadge();
}

async function handleFirebaseLogin(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const pass = document.getElementById('loginPassword').value;
  const errBox = document.getElementById('loginErrorBox');
  const btn = document.getElementById('loginSubmitBtn');
  errBox.classList.add('hidden');
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Signing In...';
  try {
    appUnlockedThisSession = true; // Fresh password login already authenticated user
    await fbAuth.signInWithEmailAndPassword(email, pass);
  } catch (err) {
    appUnlockedThisSession = false;
    errBox.innerText = '❌ Login Failed: ' + (err.message || 'Check email/password');
    errBox.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Secure Sign In';
  }
}

async function sendPasswordReset() {
  const email = document.getElementById('loginEmail').value.trim() || prompt('Registered Email dalein:');
  if (!email || !fbAuth) return;
  try {
    await fbAuth.sendPasswordResetEmail(email);
    alert('✅ Password reset link bhej diya gaya hai! Inbox/Spam check karein.');
  } catch (err) { alert('❌ ' + err.message); }
}

function handleLocalPinUnlock(e) {
  e.preventDefault();
  const pin = document.getElementById('localPinInput').value.trim();
  const err = document.getElementById('localPinError');
  if (pin !== SECRET_PIN) {
    err.innerText = '❌ Galat PIN!';
    err.classList.remove('hidden');
    return;
  }
  err.classList.add('hidden');
  appUnlockedThisSession = true;
  currentUserRole = 'admin';
  applyRolePermissionsUI();
  document.getElementById('loggedInUserEmail').innerText = 'Local Admin Mode';
  unlockAppShell();
}

function openCloudSetupFromGate() {
  const cfg = getEffectiveCloudConfig();
  if (cfg.firebase.apiKey) {
    const pin = prompt('Cloud Config open karne ke liye Admin PIN dalein:');
    if (pin !== SECRET_PIN) return;
  }
  openCloudModal();
}

async function logoutUser() {
  if (!confirm('LabTrack Pro se Logout karein?')) return;
  closeModal('settingsModal');
  closeSideDrawer();
  document.getElementById('appLockOverlay').classList.add('hidden');
  appUnlockedThisSession = false;
  if (fbAuth && currentUser) {
    await fbAuth.signOut();
  } else {
    document.getElementById('appShell').classList.add('hidden');
    document.getElementById('loginGate').classList.remove('hidden');
  }
}

function togglePassEye(inputId, iconId) {
  const inp = document.getElementById(inputId);
  const ic = document.getElementById(iconId);
  inp.type = inp.type === 'password' ? 'text' : 'password';
  ic.className = inp.type === 'text' ? 'fa-solid fa-eye-slash text-xs' : 'fa-solid fa-eye text-xs';
}

// ================= BIOMETRIC (FINGERPRINT) & 4-DIGIT APP LOCK =================
function getAppLockConfig() {
  const def = { enabled: true, pin: SECRET_PIN, bioEnabled: false, credId: '' };
  try { return { ...def, ...JSON.parse(localStorage.getItem(LS_APPLOCK) || '{}') }; }
  catch (e) { return def; }
}

function updateAppLockDrawerBadge() {
  const lc = getAppLockConfig();
  const el = document.getElementById('drawerLockState');
  if (el) {
    el.innerText = lc.enabled ? (lc.bioEnabled ? 'BIO+PIN' : 'PIN ON') : 'OFF';
    el.className = lc.enabled
      ? 'text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-500 font-bold'
      : 'text-[9px] px-1.5 py-0.5 rounded bg-slate-500/20 text-slate-400 font-bold';
  }
}

function maybeTriggerAppLock() {
  const lc = getAppLockConfig();
  if (lc.enabled && !appUnlockedThisSession) {
    lockAppNow();
  }
}

function lockAppNow() {
  appUnlockedThisSession = false;
  enteredLockPin = '';
  renderLockPinDots();
  document.getElementById('appLockError').innerText = '';
  document.getElementById('appLockOverlay').classList.remove('hidden');
  const lc = getAppLockConfig();
  document.getElementById('bioUnlockBtn').classList.toggle('opacity-30', !lc.bioEnabled);
  if (lc.bioEnabled) {
    setTimeout(() => triggerBiometricUnlock(), 350);
  }
}

function renderLockPinDots() {
  const dots = document.querySelectorAll('#pinDotsRow span');
  dots.forEach((d, idx) => {
    if (idx < enteredLockPin.length) {
      d.className = 'w-3.5 h-3.5 rounded-full bg-cyan-400 border-2 border-cyan-300 shadow glow-cyan scale-110 transition-all';
    } else {
      d.className = 'w-3.5 h-3.5 rounded-full border-2 border-cyan-400/60 transition-all';
    }
  });
}

function pressLockKey(digit) {
  if (enteredLockPin.length >= 4) return;
  enteredLockPin += digit;
  renderLockPinDots();
  if (enteredLockPin.length === 4) {
    const lc = getAppLockConfig();
    if (enteredLockPin === lc.pin) {
      appUnlockedThisSession = true;
      document.getElementById('appLockOverlay').classList.add('hidden');
      enteredLockPin = '';
    } else {
      document.getElementById('appLockError').innerText = '❌ Galat PIN! Dobara koshish karein.';
      setTimeout(() => { enteredLockPin = ''; renderLockPinDots(); }, 350);
    }
  }
}

function backspaceLockKey() {
  enteredLockPin = enteredLockPin.slice(0, -1);
  renderLockPinDots();
}

function openAppLockSettings() {
  const lc = getAppLockConfig();
  document.getElementById('chkAppLockEnabled').checked = !!lc.enabled;
  const bioTxt = document.getElementById('bioStatusText');
  if (window.PublicKeyCredential) {
    bioTxt.innerText = lc.bioEnabled
      ? '✅ Fingerprint / Face ID is device par registered hai!'
      : 'Device supported hai — niche tap karke apna Fingerprint register karein.';
  } else {
    bioTxt.innerText = '⚠️ Is browser me WebAuthn Biometric unavailable hai (4-Digit PIN hamesha kaam karega).';
  }
  openModal('appLockModal');
}

function saveAppLockSettings() {
  const lc = getAppLockConfig();
  lc.enabled = document.getElementById('chkAppLockEnabled').checked;
  localStorage.setItem(LS_APPLOCK, JSON.stringify(lc));
  updateAppLockDrawerBadge();
}

function updateAppPin() {
  const val = document.getElementById('newAppPinInput').value.trim();
  if (!/^\d{4}$/.test(val)) return alert('Sirf 4 ank (digits) ka PIN dalein.');
  const lc = getAppLockConfig();
  lc.pin = val;
  localStorage.setItem(LS_APPLOCK, JSON.stringify(lc));
  document.getElementById('newAppPinInput').value = '';
  alert('✅ Naya 4-digit App PIN save ho gaya!');
}

async function registerDeviceBiometric() {
  if (!window.PublicKeyCredential) return alert('Is browser me Biometric supported nahi hai.');
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = crypto.getRandomValues(new Uint8Array(16));
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'LabTrack Pro' },
        user: { id: userId, name: currentUser ? currentUser.email : 'admin', displayName: 'LabTrack User' },
        pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
        timeout: 60000
      }
    });
    const rawId = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
    const lc = getAppLockConfig();
    lc.bioEnabled = true;
    lc.enabled = true;
    lc.credId = rawId;
    localStorage.setItem(LS_APPLOCK, JSON.stringify(lc));
    document.getElementById('chkAppLockEnabled').checked = true;
    updateAppLockDrawerBadge();
    openAppLockSettings();
    alert('✅ Fingerprint / Face Unlock successfully register ho gaya!');
  } catch (err) {
    alert('⚠️ Biometric register cancel ya fail hua: ' + (err.message || err));
  }
}

async function triggerBiometricUnlock() {
  const lc = getAppLockConfig();
  if (!lc.bioEnabled || !lc.credId || !window.PublicKeyCredential) return;
  try {
    const idBytes = Uint8Array.from(atob(lc.credId), c => c.charCodeAt(0));
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ id: idBytes, type: 'public-key' }],
        userVerification: 'required',
        timeout: 60000
      }
    });
    if (assertion) {
      appUnlockedThisSession = true;
      document.getElementById('appLockOverlay').classList.add('hidden');
    }
  } catch (e) {
    document.getElementById('appLockError').innerText = 'Fingerprint cancel — 4-digit PIN use karein.';
  }
}

// ================= TEAM & LAB TECHNICIAN ROLES (ADMIN) =================
async function openRolesModal() {
  if (currentUserRole !== 'admin') return alert('Sirf Admin hi Team Roles manage kar sakte hain.');
  openModal('rolesModal');
  await refreshRolesList();
}

async function refreshRolesList() {
  const box = document.getElementById('rolesListBox');
  if (!fbDb) { box.innerHTML = '<p class="text-slate-400">Firebase connected nahi hai.</p>'; return; }
  const snap = await fbDb.ref('labtrack_pro_v6/roles').once('value');
  rolesMap = snap.val() || {};
  const entries = Object.entries(rolesMap);
  if (!entries.length) {
    box.innerHTML = '<p class="text-slate-400">No members listed yet.</p>';
    return;
  }
  box.innerHTML = entries.map(([k, u]) => `
    <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border">
      <div class="min-w-0">
        <div class="font-bold truncate">${u.name || 'User'} <span class="text-[9px] text-slate-400">(${u.email})</span></div>
        <div class="text-[9.5px] text-cyan-600 dark:text-cyan-400 font-mono">Added: ${u.addedAt || '-'}</div>
      </div>
      <select onchange="updateMemberRole('${k}', this.value)" class="p-1 rounded-lg border bg-white dark:bg-slate-900 font-bold text-[10.5px]">
        <option value="admin" ${u.role==='admin'?'selected':''}>👑 Admin</option>
        <option value="technician" ${u.role==='technician'?'selected':''}>🔧 Technician</option>
        <option value="viewer" ${u.role==='viewer'?'selected':''}>👁️ Viewer</option>
        <option value="disabled" ${u.role==='disabled'?'selected':''}>⛔ Disabled</option>
      </select>
    </div>
  `).join('');
}

async function updateMemberRole(key, newRole) {
  if (!fbDb) return;
  await fbDb.ref(`labtrack_pro_v6/roles/${key}/role`).set(newRole);
  logActivity(`👥 Changed role of ${rolesMap[key]?.email || key} ➔ ${newRole.toUpperCase()}`);
  saveAll();
  refreshRolesList();
}

async function createTeamMemberAccount(e) {
  e.preventDefault();
  const cfg = getEffectiveCloudConfig();
  if (!fbDb || !cfg.firebase.apiKey) return alert('Firebase active nahi hai.');
  const name = document.getElementById('newMemName').value.trim();
  const role = document.getElementById('newMemRole').value;
  const email = document.getElementById('newMemEmail').value.trim();
  const pass = document.getElementById('newMemPass').value;
  const btn = document.getElementById('createMemBtn');
  btn.disabled = true;
  btn.innerText = '⏳ Creating Account...';
  let secApp = null;
  try {
    secApp = firebase.initializeApp(cfg.firebase, 'SecondaryCreator_' + Date.now());
    await secApp.auth().createUserWithEmailAndPassword(email, pass);
    await secApp.auth().signOut();
    await secApp.delete();
    secApp = null;

    const k = emailKey(email);
    await fbDb.ref(`labtrack_pro_v6/roles/${k}`).set({ email, name, role, addedAt: getCompactTimestamp() });
    logActivity(`👤 Created ${role.toUpperCase()} account: ${name} (${email})`);
    saveAll();
    document.getElementById('newMemName').value = '';
    document.getElementById('newMemEmail').value = '';
    document.getElementById('newMemPass').value = '';
    await refreshRolesList();
    alert(`✅ Account ban gaya!\nEmail: ${email}\nRole: ${role.toUpperCase()}`);
  } catch (err) {
    if (secApp) { try { await secApp.delete(); } catch (_) {} }
    alert('❌ Account creation error: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.innerText = 'Create & Assign Permission';
  }
}

// ================= LIVE FIREBASE SYNC + GOOGLE SHEETS MIRROR =================
function setSyncIndicator(state) {
  const dot = document.getElementById('topSyncDot');
  const txt = document.getElementById('drawerCloudStatus');
  if (dot) {
    dot.className = state === 'syncing'
      ? 'w-2 h-2 rounded-full bg-amber-400 animate-ping'
      : state === 'ok'
      ? 'w-2 h-2 rounded-full bg-emerald-400'
      : 'w-2 h-2 rounded-full bg-rose-500';
  }
  if (txt) {
    txt.innerHTML = state === 'syncing'
      ? '<span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping"></span> Syncing...'
      : state === 'ok'
      ? '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> Live Sync'
      : '<span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span> Sync Error';
  }
}

function attachFirebaseLiveSync() {
  if (!fbDb || fbListenerAttached) return;
  fbListenerAttached = true;
  const ref = fbDb.ref('labtrack_pro_v6');

  ref.on('value', (snap) => {
    const data = snap.val();
    if (!data || !Array.isArray(data.inventory) || data.inventory.length === 0) {
      // Cloud DB is fresh -> push local inventory automatically
      pushToCloud(false);
      return;
    }
    if (data.clientSessionId === CLIENT_SESSION_ID) return;

    inventory = data.inventory.map(i => ({
      ...i,
      transferStatus: normalizeLabStatus(i.transferStatus, i.classGroup),
      experimentKit: i.experimentKit || autoDetectExperiment(i.name, i.subject, i.classGroup)
    }));
    if (data.masterLists) masterLists = { ...masterLists, ...data.masterLists };
    if (Array.isArray(data.recycleBin)) recycleBin = data.recycleBin;
    if (Array.isArray(data.activityLogs)) activityLogs = data.activityLogs;
    if (data.roles) rolesMap = data.roles;

    localStorage.setItem(LS_DATA, JSON.stringify(inventory));
    localStorage.setItem(LS_BIN, JSON.stringify(recycleBin));
    localStorage.setItem(LS_LOGS, JSON.stringify(activityLogs));
    localStorage.setItem(LS_MASTER, JSON.stringify(masterLists));

    populateAllDropdowns();
    renderActiveView();
    updateBinBadge();
    setSyncIndicator('ok');
  }, () => setSyncIndicator('err'));
}

function saveAll(syncCloud = true) {
  localStorage.setItem(LS_DATA, JSON.stringify(inventory));
  localStorage.setItem(LS_BIN, JSON.stringify(recycleBin));
  localStorage.setItem(LS_LOGS, JSON.stringify(activityLogs));
  localStorage.setItem(LS_MASTER, JSON.stringify(masterLists));
  updateBinBadge();

  const cfg = getEffectiveCloudConfig();
  if (syncCloud && cfg.autoSync) {
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = setTimeout(() => pushToFirebase(false), 600);
    clearTimeout(gasDebounceTimer);
    gasDebounceTimer = setTimeout(() => pushToGoogleSheets(false), 2000);
  }
}

async function pushToFirebase(manual = false) {
  if (!fbDb || !currentUser) {
    if (manual) alert('⚠️ Firebase Login active nahi hai.');
    return false;
  }
  setSyncIndicator('syncing');
  try {
    await fbDb.ref('labtrack_pro_v6').update({
      updatedAt: new Date().toISOString(),
      updatedBy: currentUser.email,
      clientSessionId: CLIENT_SESSION_ID,
      inventory,
      masterLists,
      recycleBin,
      activityLogs
    });
    setSyncIndicator('ok');
    return true;
  } catch (e) {
    setSyncIndicator('err');
    if (manual) alert('❌ Firebase Sync Error: ' + e.message);
    return false;
  }
}

async function pushToGoogleSheets(manual = false) {
  const cfg = getEffectiveCloudConfig();
  if (!cfg.gasBackupUrl) return false;
  setSyncIndicator('syncing');
  try {
    await fetch(cfg.gasBackupUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        updatedAt: getCompactTimestamp(),
        syncedBy: currentUser ? currentUser.email : 'Local Admin',
        items: inventory,
        logs: activityLogs
      })
    });
    setSyncIndicator('ok');
    return true;
  } catch (e) {
    setSyncIndicator('err');
    return false;
  }
}

async function pushToCloud(manual = false) {
  const cfg = getEffectiveCloudConfig();
  const fbOk = fbDb && currentUser ? await pushToFirebase(manual) : false;
  const gsOk = cfg.gasBackupUrl ? await pushToGoogleSheets(manual) : false;
  if (manual) {
    alert(`✅ Cloud Sync Status:\n• Firebase Realtime DB: ${fbOk ? 'Synced ✔' : 'Not Connected ✖'}\n• Google Sheets Mirror (with Photo Links): ${gsOk ? 'Sent ✔' : 'No URL ✖'}`);
  }
}

async function pullFromFirebase(manual = false) {
  if (!fbDb || !currentUser) return alert('Pehle Firebase me Login karein!');
  setSyncIndicator('syncing');
  try {
    const snap = await fbDb.ref('labtrack_pro_v6').once('value');
    const data = snap.val();
    if (data && Array.isArray(data.inventory)) {
      inventory = data.inventory;
      if (data.masterLists) masterLists = { ...masterLists, ...data.masterLists };
      if (Array.isArray(data.recycleBin)) recycleBin = data.recycleBin;
      if (Array.isArray(data.activityLogs)) activityLogs = data.activityLogs;
      saveAll(false);
      populateAllDropdowns();
      renderActiveView();
      closeModal('cloudModal');
      setSyncIndicator('ok');
      if (manual) alert(`✅ Firebase se ${inventory.length} items + sabhi cloud photos load ho gaye!`);
    } else if (manual) {
      alert('Firebase DB abhi khali hai — pehle primary phone se "Push All" dabayein.');
    }
  } catch (e) {
    setSyncIndicator('err');
    if (manual) alert('❌ Pull Error: ' + e.message);
  }
}

function saveCloudSettings() {
  const dbUrlClean = sanitizeDbUrl(document.getElementById('cfgFbDbUrl').value);
  if (!dbUrlClean) {
    alert('⚠️ Valid Realtime Database URL dalein (storageBucket .firebasestorage.app nahi!).');
    return;
  }
  const payload = {
    fbApiKey: document.getElementById('cfgFbApiKey').value.trim(),
    fbAuthDomain: document.getElementById('cfgFbAuthDomain').value.trim(),
    fbDbUrl: dbUrlClean,
    fbProjectId: document.getElementById('cfgFbProjectId').value.trim(),
    fbAppId: document.getElementById('cfgFbAppId').value.trim(),
    cloudName: document.getElementById('cfgCloudName').value.trim(),
    uploadPreset: document.getElementById('cfgUploadPreset').value.trim(),
    removeBgKey: document.getElementById('cfgRemoveBgKey').value.trim(),
    gasUrl: document.getElementById('cfgGasUrl').value.trim(),
    autoSync: document.getElementById('cfgAutoSync').checked
  };
  localStorage.setItem(LS_CLOUD, JSON.stringify(payload));
  closeModal('cloudModal');
  alert('✅ Cloud Settings save ho gayi! Reloading...');
  location.reload();
}

// ================= CLOUDINARY UPLOAD + ✨ SMART PHOTO STUDIO =================
async function compressImageBlob(fileOrBlob, asPng = false) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(fileOrBlob);
    reader.onload = (ev) => {
      const img = new Image();
      img.src = ev.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 820;
        let w = img.width, h = img.height;
        if (w > h && w > maxDim) { h = Math.round(h * maxDim / w); w = maxDim; }
        else if (h > maxDim) { w = Math.round(w * maxDim / h); h = maxDim; }
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);

        if (asPng) {
          const dataUrl = canvas.toDataURL('image/png');
          const kb = Math.round((dataUrl.length * 0.75) / 1024);
          canvas.toBlob(blob => resolve({ blob, dataUrl, kb, ext: 'png' }), 'image/png');
          return;
        }
        let quality = 0.8;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while ((dataUrl.length * 0.75) / 1024 > 70 && quality > 0.2) {
          quality -= 0.08;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        const kb = Math.round((dataUrl.length * 0.75) / 1024);
        canvas.toBlob(blob => resolve({ blob, dataUrl, kb, ext: 'jpg' }), 'image/jpeg', quality);
      };
    };
  });
}

async function uploadBlobToCloudinary(blob, fallbackDataUrl, kb, ext = 'jpg') {
  const cfg = getEffectiveCloudConfig();
  if (cfg.cloudinary.cloudName && cfg.cloudinary.uploadPreset) {
    const fd = new FormData();
    fd.append('file', blob, `lab_${Date.now()}.${ext}`);
    fd.append('upload_preset', cfg.cloudinary.uploadPreset);
    fd.append('folder', 'labtrack_pro');
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudinary.cloudName}/image/upload`, {
      method: 'POST',
      body: fd
    });
    if (!res.ok) throw new Error('Cloudinary upload failed (' + res.status + ')');
    const data = await res.json();
    return { url: data.secure_url, kb, isCloud: true };
  }
  return { url: fallbackDataUrl, kb, isCloud: false };
}

async function handlePhotoUpload(e, mode = 'item') {
  const file = e.target.files[0];
  if (!file) return;
  const badgeEl = document.getElementById(mode === 'qa' ? 'qaPhotoBadge' : 'photoSizeBadge');
  const boxEl = document.getElementById(mode === 'qa' ? 'qaPhotoPreview' : 'photoPreviewBox');
  if (badgeEl) badgeEl.innerText = '⏳ Uploading to Cloudinary...';
  try {
    const comp = await compressImageBlob(file, false);
    const res = await uploadBlobToCloudinary(comp.blob, comp.dataUrl, comp.kb, 'jpg');
    if (mode === 'qa') qaTempPhoto = res.url;
    else { currentPhotoUrl = res.url; markFormDirty(); }
    if (boxEl) boxEl.innerHTML = `<img src="${res.url}" class="w-full h-full object-cover">`;
    if (badgeEl) badgeEl.innerText = res.isCloud ? `☁️ Cloudinary (${res.kb} KB)` : `📱 Local (${res.kb} KB)`;
  } catch (err) {
    if (badgeEl) badgeEl.innerText = '❌ ' + err.message;
  }
  e.target.value = '';
}

// ✨ SMART PHOTO STUDIO (Background Remover -> Transparent PNG or Plain Color Fill)
function openPhotoStudio(mode = 'item') {
  studioTargetMode = mode;
  studioRawImg = null;
  studioRawBlob = null;
  studioAiCutoutImg = null;
  studioMode = 'original';
  studioBgColor = '#ffffff';
  document.getElementById('studioStatusMsg').innerText = '';
  const cvs = document.getElementById('studioCanvas');
  cvs.getContext('2d').clearRect(0, 0, cvs.width, cvs.height);
  document.getElementById('studioEmptyHint').classList.remove('hidden');

  // Preload existing photo if available
  const existingUrl = mode === 'qa' ? qaTempPhoto : currentPhotoUrl;
  if (existingUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      studioRawImg = img;
      document.getElementById('studioEmptyHint').classList.add('hidden');
      renderStudioOutput();
    };
    img.src = existingUrl;
  }
  openModal('photoStudioModal');
}

function loadStudioSourceFile(e) {
  const file = e.target.files[0];
  if (!file) return;
  studioRawBlob = file;
  studioAiCutoutImg = null;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      studioRawImg = img;
      studioMode = 'smart';
      document.getElementById('studioEmptyHint').classList.add('hidden');
      renderStudioOutput();
      document.getElementById('studioStatusMsg').innerText = '✨ Smart Cutout applied! Slider ya Background Color choose karein.';
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
  e.target.value = '';
}

function setStudioBg(color) {
  studioBgColor = color;
  renderStudioOutput();
}

async function applyStudioCutout(mode) {
  if (!studioRawImg) return alert('Pehle upar se ek photo select karein!');
  const statusEl = document.getElementById('studioStatusMsg');
  if (mode === 'removebg') {
    const cfg = getEffectiveCloudConfig();
    if (!cfg.removeBgApiKey) {
      alert('HD Remove.bg ke liye Cloud Settings me apni free Remove.bg API key dalein (50 HD cutouts/month free). Abhi Free Smart Cutout use ho raha hai!');
      studioMode = 'smart';
      renderStudioOutput();
      return;
    }
    statusEl.innerText = '🤖 Calling Remove.bg HD AI...';
    try {
      let uploadBlob = studioRawBlob;
      if (!uploadBlob) {
        const tmp = document.createElement('canvas');
        tmp.width = studioRawImg.width; tmp.height = studioRawImg.height;
        tmp.getContext('2d').drawImage(studioRawImg, 0, 0);
        uploadBlob = await new Promise(r => tmp.toBlob(r, 'image/jpeg', 0.9));
      }
      const fd = new FormData();
      fd.append('image_file', uploadBlob);
      fd.append('size', 'auto');
      const res = await fetch('https://api.remove.bg/v1.0/removebg', {
        method: 'POST',
        headers: { 'X-Api-Key': cfg.removeBgApiKey },
        body: fd
      });
      if (!res.ok) throw new Error('Remove.bg error ' + res.status);
      const outBlob = await res.blob();
      const url = URL.createObjectURL(outBlob);
      const cutImg = new Image();
      cutImg.onload = () => {
        studioAiCutoutImg = cutImg;
        studioMode = 'removebg';
        renderStudioOutput();
        statusEl.innerText = '✅ HD Remove.bg Cutout Ready! Background color chunein.';
      };
      cutImg.src = url;
    } catch (err) {
      statusEl.innerText = '⚠️ Remove.bg failed — Free Smart Cutout applied.';
      studioMode = 'smart';
      renderStudioOutput();
    }
    return;
  }
  studioMode = mode;
  renderStudioOutput();
  statusEl.innerText = mode === 'smart' ? '⚡ Free Smart Cutout applied!' : 'Original photo restored.';
}

function renderStudioOutput() {
  if (!studioRawImg) return;
  const cvs = document.getElementById('studioCanvas');
  const ctx = cvs.getContext('2d', { willReadFrequently: true });
  const maxDim = 680;
  let w = studioRawImg.width, h = studioRawImg.height;
  if (w > h && w > maxDim) { h = Math.round(h * maxDim / w); w = maxDim; }
  else if (h > maxDim) { w = Math.round(w * maxDim / h); h = maxDim; }
  cvs.width = w; cvs.height = h;
  ctx.clearRect(0, 0, w, h);

  // Foreground canvas
  const fg = document.createElement('canvas');
  fg.width = w; fg.height = h;
  const fctx = fg.getContext('2d', { willReadFrequently: true });

  if (studioMode === 'removebg' && studioAiCutoutImg) {
    fctx.drawImage(studioAiCutoutImg, 0, 0, w, h);
  } else {
    fctx.drawImage(studioRawImg, 0, 0, w, h);
    if (studioMode === 'smart') {
      const tol = Number(document.getElementById('studioTolerance').value || 42);
      document.getElementById('studioTolVal').innerText = tol;
      smartFloodRemoveBackground(fctx, w, h, tol);
    }
  }

  // Paint selected plain background (if not transparent PNG)
  if (studioBgColor !== 'transparent') {
    ctx.fillStyle = studioBgColor;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(fg, 0, 0);
}

// Fast Edge-Flood Background Remover (Samples 4 corners + border flood fill with feathering)
function smartFloodRemoveBackground(ctx, w, h, tolerance) {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const visited = new Uint8Array(w * h);

  // Sample average border color from corners & edges
  const samples = [
    0, (w - 1) * 4, ((h - 1) * w) * 4, ((h - 1) * w + (w - 1)) * 4,
    (Math.floor(w / 2)) * 4, ((h - 1) * w + Math.floor(w / 2)) * 4
  ];
  const seeds = samples.map(idx => [d[idx], d[idx + 1], d[idx + 2]]);

  const tolSq = tolerance * tolerance * 3;
  const featherSq = (tolerance + 16) * (tolerance + 16) * 3;

  const isBgColor = (r, g, b) => {
    for (let s = 0; s < seeds.length; s++) {
      const dr = r - seeds[s][0], dg = g - seeds[s][1], db = b - seeds[s][2];
      const dist = dr * dr + dg * dg + db * db;
      if (dist <= tolSq) return 2;
      if (dist <= featherSq) return 1;
    }
    return 0;
  };

  const stack = [];
  for (let x = 0; x < w; x++) { stack.push(x, (h - 1) * w + x); }
  for (let y = 0; y < h; y++) { stack.push(y * w, y * w + (w - 1)); }

  while (stack.length > 0) {
    const pos = stack.pop();
    if (visited[pos]) continue;
    visited[pos] = 1;
    const p4 = pos * 4;
    const match = isBgColor(d[p4], d[p4 + 1], d[p4 + 2]);
    if (match === 0) continue;
    if (match === 2) {
      d[p4 + 3] = 0;
      const x = pos % w, y = (pos / w) | 0;
      if (x > 0 && !visited[pos - 1]) stack.push(pos - 1);
      if (x < w - 1 && !visited[pos + 1]) stack.push(pos + 1);
      if (y > 0 && !visited[pos - w]) stack.push(pos - w);
      if (y < h - 1 && !visited[pos + w]) stack.push(pos + w);
    } else {
      d[p4 + 3] = Math.min(d[p4 + 3], 95);
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

async function saveStudioPhotoToCloudinary() {
  if (!studioRawImg) return alert('Pehle photo select karein!');
  const btn = document.getElementById('studioSaveBtn');
  const statusEl = document.getElementById('studioStatusMsg');
  btn.disabled = true;
  statusEl.innerText = '☁️ Uploading polished photo to Cloudinary...';

  try {
    const cvs = document.getElementById('studioCanvas');
    const isPng = studioBgColor === 'transparent';
    const mime = isPng ? 'image/png' : 'image/jpeg';
    const ext = isPng ? 'png' : 'jpg';
    const dataUrl = cvs.toDataURL(mime, 0.85);
    const kb = Math.round((dataUrl.length * 0.75) / 1024);
    const blob = await new Promise(r => cvs.toBlob(r, mime, 0.85));
    const res = await uploadBlobToCloudinary(blob, dataUrl, kb, ext);

    if (studioTargetMode === 'qa') {
      qaTempPhoto = res.url;
      const box = document.getElementById('qaPhotoPreview');
      if (box) box.innerHTML = `<img src="${res.url}" class="w-full h-full object-cover">`;
      const b = document.getElementById('qaPhotoBadge');
      if (b) b.innerText = `☁️ Studio ${ext.toUpperCase()} (${kb} KB)`;
    } else {
      currentPhotoUrl = res.url;
      markFormDirty();
      document.getElementById('photoPreviewBox').innerHTML = `<img src="${res.url}" class="w-full h-full object-cover">`;
      document.getElementById('photoSizeBadge').innerText = `☁️ Studio ${ext.toUpperCase()} (${kb} KB)`;
    }
    closeModal('photoStudioModal');
  } catch (err) {
    statusEl.innerText = '❌ Upload Error: ' + err.message;
  } finally {
    btn.disabled = false;
  }
}

// ================= SIDE DRAWER, DASHBOARD & 3-WAY VIEW SWITCHER =================
function openSideDrawer() {
  const dr = document.getElementById('sideDrawer');
  dr.classList.remove('hidden');
  setTimeout(() => dr.classList.add('open'), 10);
  history.pushState({ modalOpen: 'sideDrawer' }, '');
}

function closeSideDrawer() {
  const dr = document.getElementById('sideDrawer');
  dr.classList.remove('open');
  setTimeout(() => dr.classList.add('hidden'), 240);
}

function toggleNeonDashboard() {
  document.getElementById('neonDashboardStrip').classList.toggle('hidden');
}

function quickFilterSubject(subj) {
  document.getElementById('fltSubject').value = subj;
  renderActiveView();
}

function switchMainView(mode, persist = true) {
  activeMainView = mode;
  if (persist) localStorage.setItem(LS_VIEW_MODE, mode);
  ['table', 'cards', '3d'].forEach(v => {
    const viewEl = document.getElementById('view' + (v === '3d' ? '3D' : v.charAt(0).toUpperCase() + v.slice(1)));
    const btnEl = document.getElementById('vBtn_' + v);
    if (viewEl) viewEl.classList.toggle('hidden', v !== mode);
    if (btnEl) {
      btnEl.className = v === mode
        ? 'px-2 py-1 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow'
        : 'px-2 py-1 rounded-lg text-slate-500 dark:text-slate-400';
    }
  });
  renderActiveView();
}

function updateNeonDashboardStats(pool) {
  const total = pool.length;
  const verified = pool.filter(i => i.verified).length;
  const pct = total ? Math.round((verified / total) * 100) : 0;

  document.getElementById('stTotal').innerText = total;
  document.getElementById('stTotalTop').innerText = total;
  document.getElementById('stVerified').innerText = verified;
  document.getElementById('stVerifiedTop').innerText = verified;
  document.getElementById('stUnverified').innerText = total - verified;
  document.getElementById('stUnpacked').innerText = pool.filter(i => i.godrej === 'Unpacked / In Carton Box' || i.partition === 'Not Assigned Yet').length;
  document.getElementById('stPhotos').innerText = pool.filter(i => !!i.photo).length;
  document.getElementById('stIssued').innerText = pool.filter(i => i.issuedTo).length;
  document.getElementById('stDamaged').innerText = pool.filter(i => Number(i.damagedQty) > 0).length;
  document.getElementById('stPrivate').innerText = inventory.filter(i => i.isPrivate).length;

  // Circular Neon SVG Ring (circumference = 2 * pi * 17 = 106.8)
  const arc = document.getElementById('dashRingArc');
  if (arc) arc.style.strokeDashoffset = String(106.8 - (106.8 * pct / 100));
  const pctTxt = document.getElementById('dashPctText');
  if (pctTxt) pctTxt.innerText = pct + '%';

  const subjCount = (s) => {
    const arr = pool.filter(i => i.subject === s);
    return `${arr.filter(i => i.verified).length}/${arr.length} OK`;
  };
  document.getElementById('dashPhyStat').innerText = subjCount('Physics');
  document.getElementById('dashChemStat').innerText = subjCount('Chemistry');
  document.getElementById('dashBioStat').innerText = subjCount('Biology');
}

// ================= FILTERING, SORTING & 3-VIEW RENDERING =================
function getFilteredItems() {
  const pool = inventory.filter(i => !(isSafeMode && i.isPrivate));
  const q = document.getElementById('searchInput').value.toLowerCase().trim();
  const fCls = document.getElementById('fltClass').value;
  const fSub = document.getElementById('fltSubject').value;
  const fExp = document.getElementById('fltExperiment').value;
  const fCat = document.getElementById('fltCategory').value;
  const fLab = document.getElementById('fltLab').value;
  const fGod = document.getElementById('fltGodrej').value;
  const sortMode = document.getElementById('fltSort')?.value || 'sr_asc';

  const filtered = pool.filter(i => {
    if (onlySelectedMode && !selectedIdsSet.has(i.id)) return false;
    if (activeQuickView === 'VERIFIED' && !i.verified) return false;
    if (activeQuickView === 'UNVERIFIED' && i.verified) return false;
    if (activeQuickView === 'UNPACKED' && i.godrej !== 'Unpacked / In Carton Box' && i.partition !== 'Not Assigned Yet') return false;
    if (activeQuickView === 'PHOTO' && !i.photo) return false;
    if (activeQuickView === 'ISSUED' && !i.issuedTo) return false;
    if (activeQuickView === 'DAMAGED' && Number(i.damagedQty) === 0) return false;
    if (activeQuickView === 'PRIVATE' && !i.isPrivate) return false;
    if (fCls !== 'ALL' && i.classGroup !== fCls) return false;
    if (fSub !== 'ALL' && i.subject !== fSub) return false;
    if (fExp !== 'ALL' && i.experimentKit !== fExp) return false;
    if (fCat !== 'ALL' && i.category !== fCat) return false;
    if (fLab !== 'ALL' && i.lab !== fLab) return false;
    if (fGod !== 'ALL' && i.godrej !== fGod) return false;
    if (q) {
      const hay = `${i.name} #${i.sr} ${shortSubj(i.subject)} ${i.experimentKit || ''} ${i.invoice} ${i.godrej} ${i.partition} ${i.lab} ${i.transferStatus} ${i.issuedTo} ${i.remarks}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    if (sortMode === 'name_asc') return a.name.localeCompare(b.name, 'en');
    if (sortMode === 'name_desc') return b.name.localeCompare(a.name, 'en');
    if (sortMode === 'qty_desc') return Number(b.qty || 0) - Number(a.qty || 0);
    return (a.classGroup === b.classGroup ? a.sr - b.sr : a.classGroup.localeCompare(b.classGroup));
  });

  return { pool, filtered };
}

function setQuickView(v) {
  activeQuickView = v;
  onlySelectedMode = false;
  document.querySelectorAll('.qview-btn').forEach(b => b.classList.toggle('ring-2', b.dataset.view === v));
  renderActiveView();
}

function renderActiveView() {
  const { pool, filtered } = getFilteredItems();
  updateNeonDashboardStats(pool);
  if (activeMainView === 'table') renderTableView(filtered);
  else if (activeMainView === 'cards') renderCardsView(filtered);
  else render3DDeckView(filtered);
}

// VIEW 1: COMPACT TABLE
function renderTableView(filtered) {
  const canEdit = currentUserRole === 'admin' || currentUserRole === 'technician';
  const tbody = document.getElementById('tableBody');
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="9" class="py-12 text-center text-slate-400 font-semibold">Koi item nahi mila — filter clear karein.</td></tr>`;
    return;
  }
  tbody.innerHTML = filtered.map(i => {
    const isSel = selectedIdsSet.has(i.id);
    const timeBadge = i.verifiedAt ? `<div class="text-[7.5px] text-slate-400 mt-0.5 leading-none whitespace-nowrap font-mono">${i.verifiedAt}</div>` : '';
    const verBtn = i.verified
      ? `<div class="text-center"><button ${canEdit ? `onclick="toggleVerifySingle(${i.id})"` : 'disabled'} class="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-400/50 px-1.5 py-0.5 rounded font-bold text-[9px] inline-flex items-center gap-0.5"><i class="fa-solid ${verifyCfg.lockBtn ? 'fa-lock' : 'fa-check'}"></i> OK</button>${timeBadge}</div>`
      : `<div class="text-center"><button ${canEdit ? `onclick="toggleVerifySingle(${i.id})"` : 'disabled'} class="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-400/50 px-1.5 py-0.5 rounded font-semibold text-[9px] inline-flex items-center gap-0.5"><i class="fa-regular fa-square"></i> Verify</button></div>`;
    const dispStatus = normalizeLabStatus(i.transferStatus, i.classGroup);
    const thumb = i.photo ? `<img src="${i.photo}" onclick="openLightbox(${i.id})" class="w-6 h-6 rounded-md object-cover border border-cyan-400/50 shrink-0 cursor-pointer">` : '';

    return `
      <tr id="row_${i.id}" class="hover:bg-cyan-500/5 transition ${isSel ? 'row-selected' : ''} ${i.isPrivate ? 'bg-purple-500/10' : ''}">
        <td class="py-1.5 px-1.5 text-center"><input type="checkbox" ${isSel ? 'checked' : ''} class="row-cb w-3.5 h-3.5 accent-cyan-500" onchange="toggleRowSelection(${i.id}, this.checked)"></td>
        <td class="py-1.5 px-1 text-center col-verify">${verBtn}</td>
        <td class="py-1.5 px-1.5 font-mono text-[10px]">
          <div class="font-bold">#${i.sr} <span class="text-[8.5px] font-sans px-1 rounded bg-slate-200 dark:bg-slate-800">${i.classGroup}</span></div>
          <div class="text-[8px] text-slate-400">${i.invoice}</div>
        </td>
        <td class="py-1.5 px-2">
          <div class="font-bold flex items-center gap-1.5 leading-tight">${thumb}${i.isPrivate ? '<span class="bg-purple-600 text-white text-[8px] px-1 rounded">🔒</span>' : ''}<span>${i.name}</span></div>
          <div class="text-[9px] text-indigo-600 dark:text-cyan-400 font-semibold">${shortSubj(i.subject)} • ${i.category}</div>
        </td>
        <td class="py-1.5 px-1 text-center col-cond">
          <div class="font-bold text-xs">${i.qty}</div>
          <div class="text-[8.5px] whitespace-nowrap"><span class="text-emerald-500 font-bold">${i.workingQty} OK</span>${Number(i.damagedQty)>0?`<span class="text-rose-500 font-bold">/${i.damagedQty}D</span>`:''}</div>
        </td>
        <td class="py-1.5 px-2 col-loc leading-tight">
          <div class="font-bold text-[10.5px]">${i.lab}</div>
          <div class="text-[9.5px] text-indigo-600 dark:text-cyan-300 font-semibold">${i.godrej} ➔ <span class="text-slate-500 dark:text-slate-400">${i.partition}</span></div>
        </td>
        <td class="py-1.5 px-1.5 col-rem leading-tight">
          <span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-200/70 dark:bg-slate-800 inline-block">${dispStatus}</span>
          ${i.issuedTo ? `<div class="mt-0.5 bg-amber-500/20 text-amber-700 dark:text-amber-300 px-1 py-0.5 rounded text-[8.5px] font-bold">🤝 ${i.issuedTo}</div>` : ''}
          ${i.remarks ? `<div class="text-[8.5px] text-slate-400 italic">${i.remarks}</div>` : ''}
        </td>
        <td class="py-1.5 px-1.5 text-right font-mono col-price whitespace-nowrap">
          <div class="font-bold text-[10.5px]">₹${Number(i.amt || 0).toLocaleString('en-IN')}</div>
          <div class="text-[8px] text-slate-400">@₹${i.rate}</div>
        </td>
        <td class="py-1.5 px-1 text-center whitespace-nowrap">
          ${canEdit ? (i.issuedTo
            ? `<button onclick="returnIssuedItem(${i.id})" class="p-1 text-emerald-500"><i class="fa-solid fa-rotate-left"></i></button>`
            : `<button onclick="openIssueModal(${i.id})" class="p-1 text-amber-500"><i class="fa-solid fa-hand-holding-hand"></i></button>`) +
            `<button onclick="openItemModal(${i.id})" class="p-1 text-cyan-500"><i class="fa-solid fa-pen"></i></button>` : '<i class="fa-solid fa-eye text-slate-400"></i>'}
        </td>
      </tr>`;
  }).join('');
}

// VIEW 2: PRO NEON CARDS GRID
function renderCardsView(filtered) {
  const canEdit = currentUserRole === 'admin' || currentUserRole === 'technician';
  const box = document.getElementById('cardsGridContainer');
  if (!filtered.length) {
    box.innerHTML = `<div class="col-span-full py-12 text-center text-slate-400 text-xs font-semibold">Koi item nahi mila.</div>`;
    return;
  }
  box.innerHTML = filtered.map(i => {
    const isSel = selectedIdsSet.has(i.id);
    const dispStatus = normalizeLabStatus(i.transferStatus, i.classGroup);
    return `
      <div class="neon-card rounded-2xl p-3 flex flex-col gap-2.5 ${isSel ? 'ring-2 ring-cyan-400' : ''}">
        <div class="flex items-start gap-2.5">
          <div onclick="${i.photo ? `openLightbox(${i.id})` : (canEdit ? `openItemModal(${i.id})` : '')}" class="w-16 h-16 rounded-xl bg-slate-200 dark:bg-slate-800 border border-cyan-500/30 flex items-center justify-center overflow-hidden shrink-0 cursor-pointer relative">
            ${i.photo ? `<img src="${i.photo}" loading="lazy" class="w-full h-full object-cover">` : `<i class="fa-solid fa-flask text-cyan-400/50 text-xl"></i>`}
            <input type="checkbox" ${isSel ? 'checked' : ''} onclick="event.stopPropagation()" onchange="toggleRowSelection(${i.id}, this.checked)" class="absolute top-1 left-1 w-3.5 h-3.5 accent-cyan-500">
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-1">
              <span class="font-mono text-[10px] font-bold text-cyan-600 dark:text-cyan-400">#${i.sr} • ${i.classGroup} • ${shortSubj(i.subject)}</span>
              <span class="px-1.5 py-0.5 rounded-full text-[9px] font-bold ${i.verified ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-400/40' : 'bg-amber-500/20 text-amber-500 border border-amber-400/40'}">${i.verified ? '✓ Verified' : 'Pending'}</span>
            </div>
            <div class="font-extrabold text-xs leading-snug mt-0.5 line-clamp-2">${i.name}</div>
            <div class="text-[9.5px] text-slate-500 dark:text-slate-400 truncate mt-0.5">${i.godrej} ➔ ${i.partition}</div>
          </div>
        </div>

        <div class="flex items-center justify-between text-[10px] bg-slate-100 dark:bg-slate-900/70 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800">
          <span><strong>Qty:</strong> ${i.qty} (<span class="text-emerald-500 font-bold">${i.workingQty} OK</span>${Number(i.damagedQty)>0?` / <span class="text-rose-500">${i.damagedQty}D</span>`:''})</span>
          <span class="font-bold text-indigo-600 dark:text-cyan-300">${dispStatus}</span>
        </div>

        ${canEdit ? `
        <div class="grid grid-cols-3 gap-1.5 text-[10.5px] font-bold">
          <button onclick="toggleVerifySingle(${i.id})" class="py-1.5 rounded-xl ${i.verified ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-400/40' : 'bg-emerald-600 text-white'}">${i.verified ? '✓ OK' : 'Verify'}</button>
          <button onclick="${i.issuedTo ? `returnIssuedItem(${i.id})` : `openIssueModal(${i.id})`}" class="py-1.5 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-400/30">${i.issuedTo ? 'Return' : 'Issue'}</button>
          <button onclick="openItemModal(${i.id})" class="py-1.5 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-400/30">Edit</button>
        </div>` : ''}
      </div>`;
  }).join('');
}

// VIEW 3: 3D INTERACTIVE SWIPE CARD DECK
let deckItemsCache = [];
let touchStartX = 0, touchCurrentX = 0, isDeckDragging = false;

function render3DDeckView(filtered) {
  deckItemsCache = filtered;
  const stage = document.getElementById('deckStage');
  const pill = document.getElementById('deckCounterPill');

  if (!filtered.length) {
    pill.innerText = '0 / 0';
    stage.innerHTML = `<div class="neon-card rounded-3xl h-full flex items-center justify-center p-6 text-center text-slate-400 text-xs font-bold">Koi item nahi mila — filter clear karein.</div>`;
    return;
  }
  if (deckIndex >= filtered.length) deckIndex = 0;
  if (deckIndex < 0) deckIndex = filtered.length - 1;
  pill.innerText = `${deckIndex + 1} / ${filtered.length}`;

  const cur = filtered[deckIndex];
  const next = filtered[(deckIndex + 1) % filtered.length];
  const prev = filtered[(deckIndex - 1 + filtered.length) % filtered.length];
  const canEdit = currentUserRole === 'admin' || currentUserRole === 'technician';

  const makeDeckCard = (i, clsRole, isActive) => {
    const dispStatus = normalizeLabStatus(i.transferStatus, i.classGroup);
    return `
      <div ${isActive ? 'id="activeDeckCard"' : ''} class="deck-card ${clsRole} neon-card p-4 flex flex-col justify-between overflow-hidden">
        <div>
          <div class="flex items-center justify-between gap-2 mb-2.5">
            <span class="font-cyber text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-400/40">#${i.sr} • ${i.classGroup} • ${shortSubj(i.subject)}</span>
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${i.verified ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-400/50 glow-emerald' : 'bg-amber-500/20 text-amber-500 border border-amber-400/40'}">${i.verified ? '✓ Verified' : '⏳ Pending'}</span>
          </div>

          <div onclick="${i.photo ? `openLightbox(${i.id})` : (canEdit ? `openItemModal(${i.id})` : '')}" class="h-44 rounded-2xl bg-slate-900/80 border border-cyan-500/25 flex items-center justify-center overflow-hidden mb-3 cursor-pointer relative">
            ${i.photo
              ? `<img src="${i.photo}" class="w-full h-full object-contain bg-slate-950">`
              : `<div class="text-center text-cyan-400/50"><i class="fa-solid fa-atom text-4xl mb-1"></i><div class="text-[10px] font-bold">Tap to Add Equipment Photo</div></div>`}
            ${i.verifiedAt ? `<span class="absolute bottom-1.5 right-1.5 bg-slate-950/80 text-emerald-300 text-[8.5px] font-mono px-2 py-0.5 rounded-full">${i.verifiedAt}</span>` : ''}
          </div>

          <h3 class="font-extrabold text-sm sm:text-base leading-tight line-clamp-2">${i.name}</h3>
          <div class="text-[10.5px] text-indigo-600 dark:text-cyan-300 font-semibold mt-1 truncate">📍 ${i.lab} • ${i.godrej} (${i.partition})</div>
          <div class="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">🧪 ${i.experimentKit || i.category}</div>
        </div>

        <div class="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div class="flex justify-between text-[11px] font-bold">
            <span>Qty: <span class="text-cyan-500">${i.qty}</span> (<span class="text-emerald-500">${i.workingQty} OK</span>${Number(i.damagedQty)>0?` / <span class="text-rose-500">${i.damagedQty} Dmg</span>`:''})</span>
            <span class="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[9.5px]">${dispStatus}</span>
          </div>
          ${canEdit ? `
          <div class="grid grid-cols-3 gap-1.5 text-xs font-bold">
            <button onclick="toggleVerifySingle(${i.id})" class="py-2 rounded-xl ${i.verified ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-400/40' : 'bg-emerald-600 text-white shadow'}">${i.verified ? '✓ OK' : 'Verify'}</button>
            <button onclick="openItemModal(${i.id})" class="py-2 rounded-xl bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 border border-cyan-400/40">✏️ Edit</button>
            <button onclick="openIssueModal(${i.id})" class="py-2 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-400/40">🤝 Issue</button>
          </div>` : ''}
        </div>
      </div>`;
  };

  let html = '';
  if (filtered.length > 2) html += makeDeckCard(prev, 'deck-card-prev', false);
  if (filtered.length > 1) html += makeDeckCard(next, 'deck-card-next', false);
  html += makeDeckCard(cur, 'deck-card-active', true);
  stage.innerHTML = html;

  // Bind touch swipe gestures on active 3D card
  const card = document.getElementById('activeDeckCard');
  if (card) {
    card.addEventListener('touchstart', (e) => {
      touchStartX = e.touches[0].clientX;
      touchCurrentX = touchStartX;
      isDeckDragging = true;
      card.classList.add('dragging');
    }, { passive: true });

    card.addEventListener('touchmove', (e) => {
      if (!isDeckDragging) return;
      touchCurrentX = e.touches[0].clientX;
      const dx = touchCurrentX - touchStartX;
      const rot = dx * 0.06;
      card.style.transform = `translate3d(${dx}px, ${Math.abs(dx) * 0.05}px, 0) rotateZ(${rot}deg) rotateY(${rot * 0.7}deg)`;
    }, { passive: true });

    card.addEventListener('touchend', () => {
      if (!isDeckDragging) return;
      isDeckDragging = false;
      card.classList.remove('dragging');
      const dx = touchCurrentX - touchStartX;
      if (dx < -60) swipeDeck(1);
      else if (dx > 60) swipeDeck(-1);
      else card.style.transform = '';
    });
  }
}

function swipeDeck(dir) {
  if (!deckItemsCache.length) return;
  deckIndex = (deckIndex + dir + deckItemsCache.length) % deckItemsCache.length;
  render3DDeckView(deckItemsCache);
}

// ================= DISPLAY CONFIG, VERIFY & MULTI-SELECT =================
function applyDisplayConfigToDOM() {
  if (document.getElementById('setShowVerifyCol')) document.getElementById('setShowVerifyCol').checked = verifyCfg.showCol !== false;
  if (document.getElementById('setLockVerifyBtn')) document.getElementById('setLockVerifyBtn').checked = !!verifyCfg.lockBtn;
  if (document.getElementById('setShowMainQty')) document.getElementById('setShowMainQty').checked = verifyCfg.showQty !== false;
  if (document.getElementById('setShowMainLoc')) document.getElementById('setShowMainLoc').checked = verifyCfg.showLoc !== false;
  if (document.getElementById('setShowMainRem')) document.getElementById('setShowMainRem').checked = verifyCfg.showRem !== false;
  if (document.getElementById('setShowMainPrice')) document.getElementById('setShowMainPrice').checked = verifyCfg.showPrice !== false;
  if (document.getElementById('mainZoomSelect')) document.getElementById('mainZoomSelect').value = verifyCfg.zoom || '1';

  document.body.classList.toggle('hide-verify-col', verifyCfg.showCol === false);
  document.body.classList.toggle('hide-main-qty', verifyCfg.showQty === false);
  document.body.classList.toggle('hide-main-loc', verifyCfg.showLoc === false);
  document.body.classList.toggle('hide-main-rem', verifyCfg.showRem === false);
  document.body.classList.toggle('hide-main-price', verifyCfg.showPrice === false);
  applyMainTableZoom(verifyCfg.zoom || '1', false);
}

function applyMainTableZoom(val, persist = true) {
  const wrap = document.getElementById('mainTableZoomWrapper');
  if (wrap) wrap.style.zoom = val;
  verifyCfg.zoom = val;
  if (persist) localStorage.setItem(LS_VERIFY_CFG, JSON.stringify(verifyCfg));
}

function saveVerifySettings() {
  verifyCfg.showCol = document.getElementById('setShowVerifyCol').checked;
  verifyCfg.lockBtn = document.getElementById('setLockVerifyBtn').checked;
  verifyCfg.showQty = document.getElementById('setShowMainQty').checked;
  verifyCfg.showLoc = document.getElementById('setShowMainLoc').checked;
  verifyCfg.showRem = document.getElementById('setShowMainRem').checked;
  verifyCfg.showPrice = document.getElementById('setShowMainPrice').checked;
  localStorage.setItem(LS_VERIFY_CFG, JSON.stringify(verifyCfg));
  applyDisplayConfigToDOM();
  renderActiveView();
}

function logActivity(msg) {
  const actor = currentUser ? ` [${currentUser.email.split('@')[0]}]` : '';
  activityLogs.unshift({ time: getCompactTimestamp(), msg: msg + actor });
  if (activityLogs.length > 500) activityLogs.pop();
  localStorage.setItem(LS_LOGS, JSON.stringify(activityLogs));
}

function toggleVerifySingle(id) {
  if (currentUserRole === 'viewer') return;
  if (verifyCfg.lockBtn) return alert('🔒 Verify button Settings se locked hai.');
  const item = inventory.find(x => x.id === id);
  if (!item) return;
  item.verified = !item.verified;
  item.verifiedAt = item.verified ? getCompactTimestamp() : '';
  if (item.verified && item.godrej === 'Unpacked / In Carton Box') {
    item.godrej = item.classGroup === '11-12' ? 'Godrej No. 1' : '9-10 Transfer Box';
    item.partition = 'Partition A - Top Shelf';
  }
  logActivity(item.verified ? `✅ Verified: #${item.sr} "${item.name}" (${item.verifiedAt})` : `⏳ Unverified: #${item.sr} "${item.name}"`);
  saveAll();
  renderActiveView();
}

function toggleRowSelection(id, checked) {
  if (checked) selectedIdsSet.add(Number(id));
  else selectedIdsSet.delete(Number(id));
  updateMultiSelectBar();
  const row = document.getElementById('row_' + id);
  if (row) row.classList.toggle('row-selected', checked);
}

function getCheckedIds() { return Array.from(selectedIdsSet); }

function updateMultiSelectBar() {
  const ids = getCheckedIds();
  const bar = document.getElementById('multiSelectBar');
  const mainEl = document.getElementById('mainTableScroll');
  document.getElementById('selCountBadge').innerText = ids.length;
  bar.classList.toggle('hidden', ids.length === 0);
  if (mainEl) {
    mainEl.classList.toggle('pb-40', ids.length > 0);
    mainEl.classList.toggle('pb-24', ids.length === 0);
  }
  if (ids.length === 0 && onlySelectedMode) { onlySelectedMode = false; renderActiveView(); }

  const names = ids.slice(0, 2).map(id => {
    const it = inventory.find(x => x.id === id);
    return it ? `#${it.sr} ${it.name}` : '';
  }).filter(Boolean).join(', ');
  document.getElementById('selPreviewNames').innerText = ids.length > 2 ? `${names} +${ids.length - 2}` : names;

  const btn = document.getElementById('selFilterToggleBtn');
  btn.className = onlySelectedMode
    ? 'bg-amber-400 text-slate-950 px-2.5 py-1 rounded-full font-extrabold text-[11px] flex items-center gap-1 shadow'
    : 'bg-cyan-500 text-slate-950 px-2.5 py-1 rounded-full font-extrabold text-[11px] flex items-center gap-1 shadow';
}

function toggleShowSelectedOnly() {
  onlySelectedMode = !onlySelectedMode;
  updateMultiSelectBar();
  renderActiveView();
}

function toggleSelectAll(masterCb) {
  const { filtered } = getFilteredItems();
  filtered.forEach(i => masterCb.checked ? selectedIdsSet.add(i.id) : selectedIdsSet.delete(i.id));
  renderActiveView();
  updateMultiSelectBar();
}

function clearSelection() {
  selectedIdsSet.clear();
  onlySelectedMode = false;
  const sa = document.getElementById('selectAllCb');
  if (sa) sa.checked = false;
  updateMultiSelectBar();
  renderActiveView();
}

function bulkVerifyItems(status) {
  const ids = getCheckedIds();
  if (!ids.length) return;
  const ts = getCompactTimestamp();
  inventory.forEach(i => {
    if (ids.includes(i.id)) {
      i.verified = status;
      i.verifiedAt = status ? ts : '';
      if (status && i.godrej === 'Unpacked / In Carton Box') i.godrej = i.classGroup === '11-12' ? 'Godrej No. 1' : '9-10 Transfer Box';
    }
  });
  logActivity(`${status ? '✅ Bulk Verified' : '⏳ Bulk Unverified'} ${ids.length} items`);
  clearSelection(); saveAll(); renderActiveView();
}

function bulkTogglePrivate() {
  if (currentUserRole !== 'admin') return;
  const ids = getCheckedIds();
  if (!ids.length) return;
  inventory.forEach(i => { if (ids.includes(i.id)) i.isPrivate = !i.isPrivate; });
  logActivity(`🔒 Toggled Private on ${ids.length} items`);
  clearSelection(); saveAll(); renderActiveView();
}

function bulkDeleteSelected() {
  if (currentUserRole !== 'admin') return alert('Sirf Admin hi items delete kar sakte hain.');
  const ids = getCheckedIds();
  if (!ids.length || !confirm(`Selected ${ids.length} items ko Recycle Bin me bhejein?`)) return;
  const now = getCompactTimestamp();
  const rem = [];
  inventory.forEach(i => {
    if (ids.includes(i.id)) { i.deletedAt = now; recycleBin.unshift(i); }
    else rem.push(i);
  });
  inventory = rem;
  logActivity(`🗑️ Moved ${ids.length} items to Recycle Bin`);
  clearSelection(); saveAll(); renderActiveView();
}

// ================= ⚡ UPGRADED QUICK ARRANGE (Live Search + Quick-Pick Any Box) =================
let qaQueue = [];
let qaIndex = 0;
let qaTempPhoto = '';

function openQuickArrangeModal() {
  if (currentUserRole === 'viewer') return;
  document.getElementById('qaSearchInput').value = '';
  loadQuickArrangeQueue();
  openModal('quickArrangeModal');
}

function loadQuickArrangeQueue() {
  const mode = document.getElementById('qaClassFilter').value;
  const q = (document.getElementById('qaSearchInput')?.value || '').toLowerCase().trim();
  const totalScope = inventory.filter(i => {
    if (isSafeMode && i.isPrivate) return false;
    if (mode === '11-12_Physics') return i.classGroup === '11-12' && i.subject === 'Physics';
    if (mode === '11-12_Chemistry') return i.classGroup === '11-12' && i.subject === 'Chemistry';
    if (mode === '11-12_Biology') return i.classGroup === '11-12' && i.subject === 'Biology';
    if (mode === '9-10_ALL') return i.classGroup === '9-10';
    return true;
  });
  qaQueue = totalScope.filter(i => {
    const isUnpacked = i.godrej === 'Unpacked / In Carton Box' || i.partition === 'Not Assigned Yet';
    if (!isUnpacked) return false;
    if (q && !`${i.name} #${i.sr} ${shortSubj(i.subject)}`.toLowerCase().includes(q)) return false;
    return true;
  });
  if (qaIndex >= qaQueue.length) qaIndex = 0;
  renderQuickPickChips();
  renderQuickArrangeCard();
}

function renderQuickPickChips() {
  const box = document.getElementById('qaQuickPickChips');
  if (!box) return;
  if (!qaQueue.length) { box.innerHTML = ''; return; }
  box.innerHTML = qaQueue.slice(0, 25).map((item, idx) => `
    <button onclick="selectQuickArrangeIdx(${idx})" class="shrink-0 px-2.5 py-1 rounded-full font-bold border transition ${idx === qaIndex ? 'bg-orange-600 text-white border-orange-500 shadow' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'}">
      #${item.sr} ${item.name.slice(0, 18)}${item.name.length > 18 ? '…' : ''}
    </button>
  `).join('');
}

function selectQuickArrangeIdx(idx) {
  qaIndex = idx;
  renderQuickPickChips();
  renderQuickArrangeCard();
}

function renderQuickArrangeCard() {
  const body = document.getElementById('qaBody');
  const footer = document.getElementById('qaFooter');
  document.getElementById('qaCounterText').innerText = `${qaQueue.length} unpacked items matched`;

  if (!qaQueue.length) {
    body.innerHTML = `<div class="py-10 text-center space-y-2"><div class="text-3xl">🎉</div><div class="font-bold text-emerald-500 text-sm">Koi Unpacked item baki nahi hai!</div></div>`;
    footer.classList.add('hidden');
    return;
  }

  footer.classList.remove('hidden');
  const i = qaQueue[qaIndex];
  qaTempPhoto = i.photo || '';
  const opts = (arr, cur) => arr.map(v => `<option value="${v}" ${v === cur ? 'selected' : ''}>${v}</option>`).join('');
  const defGodrej = i.godrej === 'Unpacked / In Carton Box' ? (i.classGroup === '9-10' ? '9-10 Transfer Box' : 'Godrej No. 1') : i.godrej;
  const defPart = i.partition === 'Not Assigned Yet' ? 'Partition A - Top Shelf' : i.partition;

  body.innerHTML = `
    <div class="bg-slate-100 dark:bg-slate-800/80 p-3 rounded-2xl border flex gap-3 items-center">
      <div id="qaPhotoPreview" class="w-16 h-16 rounded-xl bg-slate-200 dark:bg-slate-700 border border-cyan-400/40 flex items-center justify-center overflow-hidden shrink-0">
        ${i.photo ? `<img src="${i.photo}" class="w-full h-full object-cover">` : '<i class="fa-solid fa-camera text-slate-400"></i>'}
      </div>
      <div class="flex-1 min-w-0">
        <div class="text-[10px] font-mono text-cyan-600 dark:text-cyan-400 font-bold">#${i.sr} • Class ${i.classGroup} • ${shortSubj(i.subject)} • Qty: ${i.qty}</div>
        <div class="font-extrabold text-sm leading-tight">${i.name}</div>
        <div class="flex flex-wrap gap-1.5 mt-1.5">
          <label class="bg-indigo-600 text-white px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer"><i class="fa-solid fa-camera"></i> Cam <input type="file" accept="image/*" capture="environment" onchange="handlePhotoUpload(event,'qa')" class="hidden"></label>
          <label class="bg-slate-300 dark:bg-slate-700 px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer"><i class="fa-solid fa-image"></i> Gal <input type="file" accept="image/*" onchange="handlePhotoUpload(event,'qa')" class="hidden"></label>
          <button type="button" onclick="openPhotoStudio('qa')" class="bg-gradient-to-r from-cyan-500 to-purple-600 text-white px-2 py-0.5 rounded-lg text-[10px] font-bold">✨ BG Studio</button>
          <span id="qaPhotoBadge" class="text-[9px] text-emerald-500 font-bold self-center"></span>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      <div><label class="font-bold block mb-0.5">1. Lab Room</label><select id="qaLab" class="w-full p-2 border rounded-xl bg-slate-50 dark:bg-slate-800 font-semibold">${opts(masterLists.labs, i.lab)}</select></div>
      <div><label class="font-bold block mb-0.5">2. Godrej / Rack</label><select id="qaGodrej" class="w-full p-2 border rounded-xl bg-slate-50 dark:bg-slate-800 font-semibold">${opts(masterLists.godrejs, defGodrej)}</select></div>
      <div><label class="font-bold block mb-0.5">3. Partition / Shelf</label><select id="qaPart" class="w-full p-2 border rounded-xl bg-slate-50 dark:bg-slate-800 font-semibold">${opts(masterLists.partitions, defPart)}</select></div>
      <div><label class="font-bold block mb-0.5">4. Lab Status</label>
        <select id="qaStatus" class="w-full p-2 border rounded-xl bg-slate-50 dark:bg-slate-800 font-semibold">
          <option value="In Phy Lab" ${i.transferStatus==='In Phy Lab'?'selected':''}>In Phy Lab</option>
          <option value="In 9-10 ISM Lab" ${i.transferStatus==='In 9-10 ISM Lab'?'selected':''}>In 9-10 ISM Lab</option>
          <option value="Transferred to Chem Lab" ${i.transferStatus==='Transferred to Chem Lab'?'selected':''}>Transferred to Chem Lab</option>
          <option value="Transferred to Bio Lab" ${i.transferStatus==='Transferred to Bio Lab'?'selected':''}>Transferred to Bio Lab</option>
        </select>
      </div>
      <div class="sm:col-span-2"><label class="font-bold block mb-0.5">5. Experiment Kit</label><select id="qaExp" class="w-full p-2 border rounded-xl bg-slate-50 dark:bg-slate-800 font-semibold">${opts(masterLists.experiments, i.experimentKit)}</select></div>
    </div>
  `;
}

function skipQuickArrange() {
  if (!qaQueue.length) return;
  qaIndex = (qaIndex + 1) % qaQueue.length;
  renderQuickPickChips();
  renderQuickArrangeCard();
}

function saveAndNextQuickArrange() {
  const i = qaQueue[qaIndex];
  if (!i) return;
  i.lab = document.getElementById('qaLab').value;
  i.godrej = document.getElementById('qaGodrej').value;
  i.partition = document.getElementById('qaPart').value;
  i.transferStatus = document.getElementById('qaStatus').value;
  i.experimentKit = document.getElementById('qaExp').value;
  i.verified = true;
  i.verifiedAt = getCompactTimestamp();
  if (qaTempPhoto) i.photo = qaTempPhoto;

  logActivity(`⚡ Quick Arranged: #${i.sr} "${i.name}" ➔ ${i.godrej} (${i.partition})`);
  saveAll();
  renderActiveView();
  loadQuickArrangeQueue();
}

// ================= 🖼️ PRO VISUAL GALLERY & LIGHTBOX =================
function openGalleryModal() {
  renderGalleryGrid();
  openModal('galleryModal');
}

function setGalleryCols(n) {
  galleryCols = n;
  [2, 3, 4, 5].forEach(k => {
    const b = document.getElementById('galBtn' + k);
    if (b) b.className = k === n ? 'px-2 py-1 rounded bg-teal-600 text-white' : 'px-2 py-1 rounded text-slate-300';
  });
  renderGalleryGrid();
}

function renderGalleryGrid() {
  const q = (document.getElementById('galSearch')?.value || '').toLowerCase().trim();
  const mode = document.getElementById('galFilterMode')?.value || 'PHOTOS_ONLY';
  const cls = document.getElementById('galClassFilter')?.value || 'ALL';

  const list = inventory.filter(i => {
    if (isSafeMode && i.isPrivate) return false;
    if (mode === 'PHOTOS_ONLY' && !i.photo) return false;
    if (cls !== 'ALL' && i.classGroup !== cls) return false;
    if (q && !`${i.name} #${i.sr} ${i.godrej} ${shortSubj(i.subject)}`.toLowerCase().includes(q)) return false;
    return true;
  });

  document.getElementById('galCountBadge').innerText = list.length;
  const box = document.getElementById('galleryGridContainer');
  if (!list.length) {
    box.innerHTML = `<div class="py-14 text-center text-slate-400 text-xs">Koi photo nahi mili — "All Items" select karein ya Photo upload karein.</div>`;
    return;
  }

  const gridClass = galleryCols === 2 ? 'grid-cols-2' : galleryCols === 3 ? 'grid-cols-3' : galleryCols === 4 ? 'grid-cols-4' : 'grid-cols-5';
  const compactText = galleryCols >= 4 ? 'text-[9px]' : 'text-[10.5px]';

  box.innerHTML = `<div class="grid ${gridClass} gap-2 sm:gap-3">` + list.map(i => `
    <div onclick="${i.photo ? `openLightbox(${i.id})` : `openItemModal(${i.id})`}" class="neon-card rounded-xl overflow-hidden cursor-pointer flex flex-col">
      <div class="aspect-square bg-slate-900/60 relative overflow-hidden flex items-center justify-center">
        ${i.photo
          ? `<img src="${i.photo}" loading="lazy" class="w-full h-full object-cover">`
          : `<div class="text-slate-400 flex flex-col items-center"><i class="fa-solid fa-camera text-lg opacity-50"></i><span class="text-[8px] mt-0.5">Add Photo</span></div>`}
        <span class="absolute top-1 left-1 bg-slate-950/80 text-cyan-300 text-[8px] font-mono font-bold px-1.5 py-0.5 rounded">#${i.sr}</span>
        <span class="absolute top-1 right-1 bg-indigo-600/90 text-white text-[7.5px] font-bold px-1 py-0.5 rounded">${shortSubj(i.subject)}</span>
      </div>
      <div class="p-1.5 leading-tight">
        <div class="font-bold ${compactText} truncate">${i.name}</div>
        <div class="text-[8.5px] text-slate-400 truncate mt-0.5">${i.godrej}</div>
      </div>
    </div>
  `).join('') + `</div>`;
}

function openLightbox(id) {
  const i = inventory.find(x => x.id === id);
  if (!i) return;
  const canEdit = currentUserRole === 'admin' || currentUserRole === 'technician';
  document.getElementById('lbTitle').innerText = `#${i.sr} ${i.name} (${i.classGroup} • ${shortSubj(i.subject)})`;
  document.getElementById('lbImage').src = i.photo || '';
  const isCloudUrl = i.photo && i.photo.startsWith('http');
  document.getElementById('lbDetails').innerHTML = `
    <div class="flex flex-wrap justify-between gap-2">
      <div><strong>Location:</strong> ${i.lab} ➔ ${i.godrej} (${i.partition})</div>
      <div><strong>Qty:</strong> ${i.qty} (${i.workingQty} OK / ${i.damagedQty} Dmg)</div>
    </div>
    <div class="flex flex-wrap gap-1.5 pt-1">
      ${canEdit ? `<button onclick="closeModal('lightboxModal');toggleVerifySingle(${i.id});renderGalleryGrid();" class="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">${i.verified ? '✅ Verified' : 'Verify Now'}</button>
      <button onclick="closeModal('lightboxModal');openItemModal(${i.id});" class="flex-1 py-1.5 rounded-lg bg-indigo-600 text-white font-bold">✏️ Edit</button>` : ''}
      ${isCloudUrl ? `<a href="${i.photo}" target="_blank" class="py-1.5 px-3 rounded-lg bg-cyan-600 text-white font-bold">🔗 Open</a>` : ''}
    </div>
  `;
  openModal('lightboxModal');
}

// ================= 🖨️ ZERO-BLANK-PAGE WYSIWYG PRINT STUDIO (3 FORMATS + COLOR/B&W) =================
function switchPrintTab(tabId) {
  document.querySelectorAll('.ptab-pane').forEach(p => p.classList.add('hidden'));
  document.getElementById(tabId).classList.remove('hidden');
  document.querySelectorAll('.ptab-btn').forEach(b => {
    b.className = b.id === 'btn_' + tabId
      ? 'ptab-btn bg-indigo-600 text-white px-2.5 py-1 rounded-lg'
      : 'ptab-btn bg-white dark:bg-slate-800 px-2.5 py-1 rounded-lg border';
  });
  document.getElementById('printOptionsDrawer').classList.remove('hidden');
  document.getElementById('toggleDrawerBtn').innerText = '▲ Hide';
}

function togglePrintDrawer() {
  const dr = document.getElementById('printOptionsDrawer');
  const hidden = dr.classList.toggle('hidden');
  document.getElementById('toggleDrawerBtn').innerText = hidden ? '▼ Options' : '▲ Hide';
}

function togglePrintColorMode() {
  isColorPrint = !isColorPrint;
  const btn = document.getElementById('btnColorToggle');
  btn.className = isColorPrint
    ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 text-white font-bold px-2.5 py-1 rounded-lg text-[11px] shadow'
    : 'bg-slate-200 text-slate-900 font-bold px-2.5 py-1 rounded-lg text-[11px] shadow';
  btn.innerText = isColorPrint ? '🎨 Color Mode' : '⬛ B&W Mode';
  updateLivePrintPreview();
}

function togglePreviewFitMode() {
  isPreviewFitScreen = !isPreviewFitScreen;
  document.getElementById('btnFitToggle').innerText = isPreviewFitScreen ? '📱 Fit Screen' : '🔍 100% Zoom';
  applyPreviewScale();
}

function applyPreviewScale() {
  const vp = document.getElementById('printPreviewViewport');
  const wrap = document.getElementById('livePrintPreviewWrapper');
  if (!vp || !wrap) return;
  const orient = document.getElementById('pOrientation')?.value || 'portrait';
  const paperPx = orient === 'landscape' ? 1080 : 760;

  if (isPreviewFitScreen) {
    const availW = Math.max(280, vp.clientWidth - 20);
    const scale = Math.min(1, availW / paperPx);
    wrap.style.width = paperPx + 'px';
    wrap.style.transform = `scale(${scale})`;
    wrap.style.transformOrigin = 'top left';
  } else {
    wrap.style.width = paperPx + 'px';
    wrap.style.transform = 'none';
  }
}
window.addEventListener('resize', () => {
  if (!document.getElementById('printModal').classList.contains('hidden')) applyPreviewScale();
});

function applyHandoverPreset(type) {
  if (type === 'PHY') {
    document.getElementById('pClassMode').value = 'ONLY_11_12';
    document.getElementById('fltSubject').value = 'Physics';
    document.getElementById('chkFinalReceiver').checked = false;
  } else if (type === 'CHEM') {
    document.getElementById('pClassMode').value = 'ONLY_11_12';
    document.getElementById('fltSubject').value = 'Chemistry';
    document.getElementById('chkFinalReceiver').checked = true;
  } else if (type === 'BIO') {
    document.getElementById('pClassMode').value = 'ONLY_11_12';
    document.getElementById('fltSubject').value = 'Biology';
    document.getElementById('chkFinalReceiver').checked = true;
  } else if (type === 'ISM910') {
    document.getElementById('pClassMode').value = 'ONLY_9_10';
    document.getElementById('fltSubject').value = 'ALL';
    document.getElementById('chkFinalReceiver').checked = true;
  } else {
    document.getElementById('pClassMode').value = 'CURRENT';
    document.getElementById('fltSubject').value = 'ALL';
    document.getElementById('chkFinalReceiver').checked = false;
  }
  renderActiveView();
  updateLivePrintPreview();
}

function handlePrintPrivateToggle(cb) {
  if (cb.checked) {
    const pin = prompt('Private items print karne ke liye Admin PIN dalein:');
    if (pin !== SECRET_PIN) { cb.checked = false; printPrivateUnlocked = false; return alert('❌ Galat PIN!'); }
    printPrivateUnlocked = true;
  } else printPrivateUnlocked = false;
  updateLivePrintPreview();
}

function openPrintCustomizer() {
  const privCb = document.getElementById('chkPrintPrivate');
  if (privCb) privCb.checked = false;
  printPrivateUnlocked = false;
  if (window.innerWidth < 640) {
    document.getElementById('printOptionsDrawer').classList.add('hidden');
    document.getElementById('toggleDrawerBtn').innerText = '▼ Options';
  }
  openModal('printModal');
  updateLivePrintPreview();
  setTimeout(applyPreviewScale, 60);
}

function getPrintFilteredDataset() {
  const includePriv = document.getElementById('chkPrintPrivate')?.checked && printPrivateUnlocked;
  const classMode = document.getElementById('pClassMode')?.value || 'CURRENT';
  const statusMode = document.getElementById('pStatusMode')?.value || 'ALL';
  const fSub = document.getElementById('fltSubject').value;

  let base = [];
  if (classMode === 'CURRENT') {
    const { filtered } = getFilteredItems();
    base = includePriv ? filtered : filtered.filter(i => !i.isPrivate);
  } else {
    base = inventory.filter(i => {
      if (!includePriv && i.isPrivate) return false;
      if (classMode === 'ONLY_11_12' && i.classGroup !== '11-12') return false;
      if (classMode === 'ONLY_9_10' && i.classGroup !== '9-10') return false;
      if (classMode === 'ONLY_11_12' && fSub !== 'ALL' && i.subject !== fSub) return false;
      return true;
    });
  }

  base = base.filter(i => {
    if (statusMode === 'VERIFIED' && !i.verified) return false;
    if (statusMode === 'UNVERIFIED' && i.verified) return false;
    if (statusMode === 'PHOTOS_ONLY' && !i.photo) return false;
    if (statusMode === 'WORKING_ONLY' && Number(i.damagedQty) > 0) return false;
    if (statusMode === 'DAMAGED_ONLY' && Number(i.damagedQty) === 0) return false;
    if (statusMode === 'ISSUED_ONLY' && !i.issuedTo) return false;
    if (statusMode === 'TRANSFERRED_9_10' && !normalizeLabStatus(i.transferStatus, i.classGroup).includes('9-10')) return false;
    return true;
  });

  const sortMode = document.getElementById('fltSort')?.value || 'sr_asc';
  base.sort((a, b) => {
    if (sortMode === 'name_asc') return a.name.localeCompare(b.name, 'en');
    if (sortMode === 'name_desc') return b.name.localeCompare(a.name, 'en');
    if (sortMode === 'qty_desc') return Number(b.qty || 0) - Number(a.qty || 0);
    return (a.classGroup === b.classGroup ? a.sr - b.sr : a.classGroup.localeCompare(b.classGroup));
  });
  return base;
}

function buildContinuousSectionHtml(items, sectionSubTitle, cfg, secMeta, isSecondSection = false) {
  if (!items.length) return `<div class="p-6 text-center italic bg-white rounded border text-black">Is section me koi item nahi hai.</div>`;

  const lineGapCss = cfg.headerGap === 'ultratight' ? '1.08' : cfg.headerGap === 'tight' ? '1.22' : '1.4';
  const themeClass = isColorPrint ? 'theme-color' : 'theme-bw';
  const school = (window.LABTRACK_CONFIG && window.LABTRACK_CONFIG.school) || {
    name: 'Mano Baijnath +2 High School, Kulharia', shortName: 'Mano Baijnath +2 H.S. Kulharia',
    district: 'Dist: Bhojpur (Bihar)', udise: '10290404007', hm: 'Sri Manoj Kumar Mishra'
  };

  let bodyContentHtml = '';

  if (cfg.layoutFormat === 'PHOTO_CARDS') {
    // 2-COLUMN VISUAL PHOTO CATALOG PRINT FORMAT
    bodyContentHtml = `<div class="print-photo-grid">` + items.map(i => {
      const dispStatus = normalizeLabStatus(i.transferStatus, i.classGroup);
      return `
        <div class="print-photo-card">
          ${i.photo
            ? `<img src="${i.photo}" alt="${i.name}">`
            : `<div style="width:68px;height:68px;border:1px dashed #94a3b8;border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:8px;color:#64748b;flex-shrink:0;">No Photo</div>`}
          <div style="flex:1;min-width:0;line-height:1.25;">
            <div style="font-size:8.5px;color:#1e40af;font-weight:700;">#${i.sr} • Class ${i.classGroup} • ${shortSubj(i.subject)} ${i.verified ? '✅' : ''}</div>
            <div style="font-size:10px;font-weight:800;color:#0f172a;">${i.name}</div>
            <div style="font-size:8.5px;margin-top:2px;"><strong>Qty:</strong> ${i.qty} (OK: ${i.workingQty}${Number(i.damagedQty)>0?`, Dmg: ${i.damagedQty}`:''}) • <strong>${dispStatus}</strong></div>
            <div style="font-size:8px;color:#334155;">📍 ${i.lab} • ${i.godrej} (${i.partition})</div>
          </div>
        </div>`;
    }).join('') + `</div>`;
  } else {
    const showPhotoCol = cfg.layoutFormat === 'PHOTO_TABLE';
    const rowsHtml = items.map(i => {
      const dispStatus = normalizeLabStatus(i.transferStatus, i.classGroup);
      return `
        <tr>
          <td class="font-mono font-bold" style="width:28px; text-align:${cfg.alignSr};">
            ${i.sr}${cfg.showClassTag ? ` <span class="font-normal text-[7.5px]">(${i.classGroup})</span>` : ''}
            ${cfg.showBillNo ? `<div class="font-normal text-[7px] opacity-75">${i.invoice}</div>` : ''}
          </td>
          ${showPhotoCol ? `<td style="width:46px; text-align:center;">${i.photo ? `<img src="${i.photo}" style="width:38px;height:38px;object-fit:cover;border-radius:4px;margin:0 auto;display:block;">` : '<span style="font-size:7px;color:#94a3b8;">—</span>'}</td>` : ''}
          ${cfg.showVer ? `<td class="font-semibold" style="width:44px; text-align:${cfg.alignVer};">${i.verified ? '✅ Yes' : '⏳ No'}</td>` : ''}
          <td style="text-align:${cfg.alignName};">
            <div class="font-bold">${i.name}</div>
            ${cfg.showSubText ? `<div class="text-[7.5px] opacity-75">${shortSubj(i.subject)} • ${i.category}</div>` : ''}
          </td>
          ${cfg.showTotalQty ? `<td class="font-bold" style="width:34px; text-align:${cfg.alignQty};">${i.qty}</td>` : ''}
          ${cfg.showWorkQty ? `<td class="p-badge-ok" style="width:34px; text-align:${cfg.alignQty};">${i.workingQty}</td>` : ''}
          ${cfg.showDmgQty ? `<td class="${Number(i.damagedQty)>0?'p-badge-dmg':''}" style="width:34px; text-align:${cfg.alignQty};">${i.damagedQty}</td>` : ''}
          ${cfg.showLoc ? `<td style="text-align:${cfg.alignLoc};"><span class="font-semibold">${i.lab} • ${i.godrej}</span> <span class="text-[8px] opacity-80">(${i.partition})</span></td>` : ''}
          ${cfg.showRem ? `<td style="text-align:${cfg.alignRem};"><span class="font-semibold">${dispStatus}</span>${i.issuedTo ? ` • <span class="font-bold text-[8px]">Issued: ${i.issuedTo}</span>` : ''}${i.remarks ? ` <span class="italic text-[8px]">(${i.remarks})</span>` : ''}</td>` : ''}
          ${cfg.showPrice ? `<td class="font-mono" style="width:54px; text-align:${cfg.alignPrice};"><strong>₹${Number(i.amt || 0).toLocaleString('en-IN')}</strong></td>` : ''}
        </tr>`;
    }).join('');

    const colCount = 2 + (showPhotoCol?1:0) + (cfg.showVer?1:0) + (cfg.showTotalQty?1:0) + (cfg.showWorkQty?1:0) + (cfg.showDmgQty?1:0) + (cfg.showLoc?1:0) + (cfg.showRem?1:0) + (cfg.showPrice?1:0);
    const footerSignText = cfg.everyPageLabSign ? `Lab In-charge Sign: ________________${cfg.showSignName ? ' (' + secMeta.shortSignName + ')' : ''}` : '';
    const footerMeta = [cfg.showFooterSchool ? school.shortName : '', cfg.showWatermark ? 'LabTrack Pro' : ''].filter(Boolean).join(' • ');
    const tfootHtml = (footerSignText || footerMeta) ? `
      <tfoot>
        <tr>
          <td colspan="${colCount}" style="border:none !important; border-top:1px dashed #64748b !important; padding-top:4px; font-size:8px; background:#fff !important; color:#334155 !important;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span><strong>${footerSignText}</strong></span>
              <span>${footerMeta}</span>
            </div>
          </td>
        </tr>
      </tfoot>` : '';

    bodyContentHtml = `
      <table class="print-doc-table">
        <thead>
          <tr class="uppercase">
            <th style="width:28px; text-align:${cfg.alignSr};">Sr</th>
            ${showPhotoCol ? `<th style="width:46px; text-align:center;">Photo</th>` : ''}
            ${cfg.showVer ? `<th style="width:44px; text-align:${cfg.alignVer};">Verify</th>` : ''}
            <th style="text-align:${cfg.alignName};">Particulars / Item Name</th>
            ${cfg.showTotalQty ? `<th style="width:34px; text-align:${cfg.alignQty};">Qty</th>` : ''}
            ${cfg.showWorkQty ? `<th style="width:34px; text-align:${cfg.alignQty};">OK</th>` : ''}
            ${cfg.showDmgQty ? `<th style="width:34px; text-align:${cfg.alignQty};">Dmg</th>` : ''}
            ${cfg.showLoc ? `<th style="text-align:${cfg.alignLoc};">Location (Lab • Godrej • Partition)</th>` : ''}
            ${cfg.showRem ? `<th style="text-align:${cfg.alignRem};">Remarks</th>` : ''}
            ${cfg.showPrice ? `<th style="width:54px; text-align:${cfg.alignPrice};">Amt</th>` : ''}
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
        ${tfootHtml}
      </table>`;
  }

  let summaryHtml = '';
  if (cfg.showLastSummary) {
    const totItems = items.length;
    const verItems = items.filter(x => x.verified).length;
    const totQty = items.reduce((s, x) => s + Number(x.qty || 0), 0);
    const okQty = items.reduce((s, x) => s + Number(x.workingQty || 0), 0);
    const dmgQty = items.reduce((s, x) => s + Number(x.damagedQty || 0), 0);
    const totAmt = items.reduce((s, x) => s + Number(x.amt || 0), 0);
    const qrUrl = `${window.location.origin}${window.location.pathname}`;
    const qrImgSrc = `https://api.qrserver.com/v1/create-qr-code/?size=90x90&data=${encodeURIComponent(qrUrl)}`;

    summaryHtml = `
      <div class="p-summary-box mt-2.5 rounded p-2 flex justify-between items-center gap-2" style="break-inside:avoid; page-break-inside:avoid;">
        <div class="flex-1">
          <div class="text-[9.5px] font-bold underline uppercase mb-1">📊 INVENTORY SUMMARY (${sectionSubTitle || 'TOTAL STOCK'})</div>
          <div class="grid grid-cols-3 sm:grid-cols-6 gap-1 text-[8.5px]">
            <div><strong>Listed:</strong> ${totItems}</div>
            <div><strong>Verified:</strong> ${verItems}/${totItems}</div>
            <div><strong>Total Qty:</strong> ${totQty}</div>
            <div><strong>Working:</strong> ${okQty}</div>
            <div><strong>Damaged:</strong> ${dmgQty}</div>
            ${cfg.showPrice ? `<div><strong>Value:</strong> ₹${totAmt.toLocaleString('en-IN')}</div>` : ''}
          </div>
        </div>
        ${cfg.showQr ? `<div class="text-center shrink-0 border border-slate-400 p-1 bg-white rounded"><img src="${qrImgSrc}" alt="QR" class="w-12 h-12 mx-auto"><div class="text-[6.5px] font-bold text-black mt-0.5">Authorized Portal</div></div>` : ''}
      </div>

      <div class="flex justify-between items-end pt-7 pb-1 px-3 text-[9px] font-bold" style="break-inside:avoid; page-break-inside:avoid;">
        <div class="text-center border-t border-black pt-0.5 w-48">${cfg.showSignName ? secMeta.signName : 'Lab In-charge Signature'}<br><span class="font-normal text-[7.5px]">${secMeta.signRole}</span></div>
        ${cfg.showFinalReceiver ? `<div class="text-center border-t border-black pt-0.5 w-48">Receiving In-charge Sign<br><span class="font-normal text-[7.5px]">(Handover Verification)</span></div>` : ''}
        <div class="text-center border-t border-black pt-0.5 w-48">${cfg.showSignName ? school.hm : 'Headmaster Signature'}<br><span class="font-normal text-[7.5px]">Headmaster In-charge</span></div>
      </div>`;
  }

  return `
    <div class="print-sheet ${themeClass} density-${cfg.density} ${isSecondSection ? 'print-section-break' : ''}" style="padding: 12px 14px 12px ${cfg.leftMargin};">
      <div class="p-hdr-banner text-center mb-1.5" style="line-height:${lineGapCss};">
        <div class="font-extrabold uppercase tracking-tight whitespace-nowrap overflow-hidden text-ellipsis" style="font-size:${cfg.schoolFont};">${school.name}</div>
        <div class="p-hdr-sub font-semibold" style="font-size:${cfg.subFont};">${school.district} | UDISE Code: ${school.udise}</div>
        <div class="p-hdr-title font-bold underline uppercase" style="font-size:${cfg.subFont}; margin-top:2px;">${secMeta.title}${sectionSubTitle ? ' — ' + sectionSubTitle : ''}</div>
      </div>
      <div class="p-meta-strip flex flex-wrap justify-between items-center gap-x-3 gap-y-0.5 mb-2" style="font-size:${cfg.subFont}; line-height:1.15;">
        ${secMeta.inchargesHtml}
        ${cfg.showDateTime ? `<div><strong>Printed:</strong> ${cfg.dateTimeStr}</div>` : ''}
      </div>
      ${bodyContentHtml}
      ${summaryHtml}
    </div>`;
}

function updateLivePrintPreview() {
  const items = getPrintFilteredDataset();
  document.getElementById('previewItemCount').innerText = `${items.length} Items`;

  const orient = document.getElementById('pOrientation').value;
  const density = document.getElementById('pDensity').value;
  const leftMargin = document.getElementById('pLeftMargin')?.value || '15mm';
  const baseMargin = document.getElementById('pBaseMargin')?.value || '8mm';
  document.getElementById('landscapeTipBanner')?.classList.toggle('hidden', orient !== 'landscape');
  document.getElementById('dynamicPageRule').innerHTML = `@page { size: A4 ${orient}; margin: ${baseMargin} ${baseMargin} ${baseMargin} ${leftMargin}; }`;

  const fSub = document.getElementById('fltSubject')?.value || 'ALL';
  const baseTitle = document.getElementById('printTitleSelect').value.trim() || 'SCIENCE LAB INVENTORY & STOCK VERIFICATION REGISTER';

  const getSectionMeta = (secType) => {
    const hmHtml = document.getElementById('incHmHeader')?.checked ? `<div><strong>HM In-charge:</strong> Sri Manoj Kumar Mishra</div>` : '';
    if (secType === '9-10') {
      const inc910 = document.getElementById('inc910')?.checked !== false ? `<div><strong>9-10 ISM Lab:</strong> Sri Tej Narayan & Smt. Shyamli</div>` : '';
      return {
        title: baseTitle.replace(/^(PHYSICS|CHEMISTRY|BIOLOGY)\s+LAB/i, 'SCIENCE LAB'),
        inchargesHtml: [hmHtml, inc910].filter(Boolean).join(''),
        signName: 'Sri Tej Narayan & Smt. Shyamli', signRole: '9-10 ISM Science Lab In-charge', shortSignName: 'Tej Narayan / Shyamli'
      };
    }
    if (secType === '11-12') {
      let labPrefix = 'PHYSICS LAB', sName = 'Sri Sanjeet Kumar', sRole = 'Physics Lab In-charge (11-12)', shortN = 'Sanjeet Kumar';
      const incArr = [hmHtml];
      if (fSub === 'Chemistry') {
        labPrefix = 'CHEMISTRY LAB'; sName = 'Sri Mahendra Prasad'; sRole = 'Chemistry Lab In-charge (11-12)'; shortN = 'Mahendra Prasad';
        incArr.push(`<div><strong>Chem (11-12):</strong> Sri Mahendra Prasad</div>`);
      } else if (fSub === 'Biology') {
        labPrefix = 'BIOLOGY LAB'; sName = 'Sri Javed Iqbal'; sRole = 'Biology Lab In-charge (11-12)'; shortN = 'Javed Iqbal';
        incArr.push(`<div><strong>Bio (11-12):</strong> Sri Javed Iqbal</div>`);
      } else {
        if (document.getElementById('incPhysics')?.checked) incArr.push(`<div><strong>PHY (11-12):</strong> Sri Sanjeet Kumar</div>`);
        if (document.getElementById('incChem')?.checked) incArr.push(`<div><strong>Chem (11-12):</strong> Sri Mahendra Prasad</div>`);
        if (document.getElementById('incBio')?.checked) incArr.push(`<div><strong>Bio (11-12):</strong> Sri Javed Iqbal</div>`);
      }
      return { title: baseTitle.replace(/^SCIENCE\s+LAB/i, labPrefix), inchargesHtml: incArr.filter(Boolean).join(''), signName: sName, signRole: sRole, shortSignName: shortN };
    }
    const incList = [hmHtml];
    if (document.getElementById('incPhysics')?.checked) incList.push(`<div><strong>PHY (11-12):</strong> Sri Sanjeet Kumar</div>`);
    if (document.getElementById('incChem')?.checked) incList.push(`<div><strong>Chem:</strong> Sri Mahendra Prasad</div>`);
    if (document.getElementById('incBio')?.checked) incList.push(`<div><strong>Bio:</strong> Sri Javed Iqbal</div>`);
    if (document.getElementById('inc910')?.checked) incList.push(`<div><strong>9-10 ISM Lab:</strong> Sri Tej Narayan & Smt. Shyamli</div>`);
    return { title: baseTitle, inchargesHtml: incList.filter(Boolean).join(''), signName: 'Sri Sanjeet Kumar', signRole: 'Physics Lab In-charge (11-12)', shortSignName: 'Sanjeet Kumar' };
  };

  const showClassInTitle = document.getElementById('chkShowClassInTitle')?.checked !== false;
  const showInvInTitle = document.getElementById('chkShowInvInTitle')?.checked || false;
  const makeSubTitle = (clsLabel, invCode) => {
    const parts = [];
    if (showClassInTitle && clsLabel) parts.push(clsLabel);
    if (showInvInTitle && invCode) parts.push(`(${invCode})`);
    return parts.join(' ');
  };

  const cfg = {
    orient, density, leftMargin,
    layoutFormat: document.getElementById('pLayoutFormat')?.value || 'TABLE',
    schoolFont: document.getElementById('pSchoolFont')?.value || '14px',
    subFont: document.getElementById('pSubFont')?.value || '9.5px',
    headerGap: document.getElementById('pHeaderGap')?.value || 'tight',
    showTotalQty: document.getElementById('chkPrintTotalQty').checked,
    showWorkQty: document.getElementById('chkPrintWorkQty').checked,
    showDmgQty: document.getElementById('chkPrintDmgQty').checked,
    showSubText: document.getElementById('chkPrintSubText')?.checked || false,
    showVer: document.getElementById('chkPrintVer').checked,
    showLoc: document.getElementById('chkPrintLoc').checked,
    showRem: document.getElementById('chkPrintRem').checked,
    showBillNo: document.getElementById('chkPrintBillNo').checked,
    showClassTag: document.getElementById('chkPrintClassTag').checked,
    showPrice: document.getElementById('chkPrintPrice').checked,
    alignSr: document.getElementById('alignSr')?.value || 'center',
    alignVer: document.getElementById('alignVer')?.value || 'center',
    alignName: document.getElementById('alignName')?.value || 'left',
    alignQty: document.getElementById('alignQty')?.value || 'center',
    alignLoc: document.getElementById('alignLoc')?.value || 'left',
    alignRem: document.getElementById('alignRem')?.value || 'center',
    alignPrice: document.getElementById('alignPrice')?.value || 'right',
    classMode: document.getElementById('pClassMode').value,
    everyPageLabSign: document.getElementById('chkEveryPageLabSign').checked,
    showSignName: document.getElementById('chkShowSignName').checked,
    showLastSummary: document.getElementById('chkLastPageSummary').checked,
    showFinalReceiver: document.getElementById('chkFinalReceiver').checked,
    showDateTime: document.getElementById('chkPrintDateTime').checked,
    dateTimeStr: getCompactTimestamp(),
    showFooterSchool: document.getElementById('chkFooterSchool').checked,
    showWatermark: document.getElementById('chkWatermark').checked,
    showQr: document.getElementById('chkShowQr').checked
  };

  let finalDocHtml = '';
  if (cfg.classMode === 'SPLIT_BOTH') {
    const items1112 = items.filter(x => x.classGroup === '11-12');
    const items910 = items.filter(x => x.classGroup === '9-10');
    finalDocHtml = buildContinuousSectionHtml(items1112, makeSubTitle('Class 11-12', 'JMD/997/2026'), cfg, getSectionMeta('11-12'), false)
      + buildContinuousSectionHtml(items910, makeSubTitle('Class 9-10', 'JMD/696/2026'), cfg, getSectionMeta('9-10'), true);
  } else if (cfg.classMode === 'ONLY_11_12') {
    finalDocHtml = buildContinuousSectionHtml(items, makeSubTitle('Class 11-12', 'JMD/997/2026'), cfg, getSectionMeta('11-12'), false);
  } else if (cfg.classMode === 'ONLY_9_10') {
    finalDocHtml = buildContinuousSectionHtml(items, makeSubTitle('Class 9-10', 'JMD/696/2026'), cfg, getSectionMeta('9-10'), false);
  } else {
    const curCls = document.getElementById('fltClass')?.value;
    const metaType = curCls === '9-10' ? '9-10' : curCls === '11-12' ? '11-12' : 'ALL';
    const sub = curCls === '11-12' ? makeSubTitle('Class 11-12', 'JMD/997/2026') : curCls === '9-10' ? makeSubTitle('Class 9-10', 'JMD/696/2026') : '';
    finalDocHtml = buildContinuousSectionHtml(items, sub, cfg, getSectionMeta(metaType), false);
  }

  document.getElementById('livePrintPreviewContainer').innerHTML = finalDocHtml;
  document.getElementById('dedicatedPrintMount').innerHTML = finalDocHtml;
  applyPreviewScale();
}

function triggerPrintNow() {
  updateLivePrintPreview();
  closeModal('printModal');
  setTimeout(() => window.print(), 250);
}

// ================= ITEM ADD / EDIT + UNSAVED GUARD =================
function markFormDirty() {
  isItemFormDirty = true;
  document.getElementById('unsavedIndicator')?.classList.remove('hidden');
}

function attemptCloseItemModal() {
  if (isItemFormDirty) {
    if (!confirm('⚠️ Aapne form me changes kiye hain jo Save nahi hue hain!\n\nBina save kiye bahar nikalein?')) return false;
  }
  isItemFormDirty = false;
  document.getElementById('unsavedIndicator')?.classList.add('hidden');
  closeModal('itemModal');
  return true;
}

function syncFormQty() {
  const q = Number(document.getElementById('fQty').value || 0);
  const d = Number(document.getElementById('fDmg').value || 0);
  document.getElementById('fWork').value = Math.max(0, q - d);
}

function openItemModal(id = null) {
  if (currentUserRole === 'viewer') return;
  document.getElementById('itemForm').reset();
  isItemFormDirty = false;
  document.getElementById('unsavedIndicator')?.classList.add('hidden');
  currentPhotoUrl = '';
  document.getElementById('photoPreviewBox').innerHTML = '<i class="fa-solid fa-camera text-2xl text-slate-400"></i>';
  document.getElementById('photoSizeBadge').innerText = '';

  if (id) {
    const i = inventory.find(x => x.id === id);
    if (!i) return;
    document.getElementById('itemModalTitle').innerText = `Edit: #${i.sr} ${i.name}`;
    document.getElementById('fId').value = i.id;
    document.getElementById('fVerified').checked = !!i.verified;
    document.getElementById('fName').value = i.name;
    document.getElementById('fSr').value = i.sr;
    document.getElementById('fClass').value = i.classGroup;
    document.getElementById('fSubject').value = i.subject;
    document.getElementById('fCategory').value = i.category;
    document.getElementById('fExperiment').value = i.experimentKit || 'General / Unassigned';
    document.getElementById('fInvoice').value = i.invoice;
    document.getElementById('fLab').value = i.lab;
    document.getElementById('fGodrej').value = i.godrej;
    document.getElementById('fPartition').value = i.partition;
    document.getElementById('fQty').value = i.qty;
    document.getElementById('fWork').value = i.workingQty;
    document.getElementById('fDmg').value = i.damagedQty;
    document.getElementById('fUnit').value = i.unit;
    document.getElementById('fRate').value = i.rate;
    document.getElementById('fTransferStatus').value = normalizeLabStatus(i.transferStatus, i.classGroup);
    document.getElementById('fRemarks').value = i.remarks || '';
    document.getElementById('fPrivate').checked = !!i.isPrivate;
    if (i.photo) {
      currentPhotoUrl = i.photo;
      document.getElementById('photoPreviewBox').innerHTML = `<img src="${i.photo}" class="w-full h-full object-cover">`;
      document.getElementById('photoSizeBadge').innerText = i.photo.startsWith('http') ? '☁️ Cloud Photo' : '📱 Local Photo';
    }
  } else {
    document.getElementById('itemModalTitle').innerText = 'Add New Equipment / Box';
    document.getElementById('fId').value = '';
    document.getElementById('fVerified').checked = true;
    document.getElementById('fSr').value = inventory.length + 1;
  }
  openModal('itemModal');
}

function saveItemForm(e) {
  e.preventDefault();
  const id = document.getElementById('fId').value;
  const qty = Number(document.getElementById('fQty').value || 0);
  const rate = Number(document.getElementById('fRate').value || 0);
  const isVer = document.getElementById('fVerified').checked;

  const obj = {
    id: id ? Number(id) : Date.now(),
    sr: Number(document.getElementById('fSr').value || 1),
    name: document.getElementById('fName').value.trim(),
    classGroup: document.getElementById('fClass').value,
    subject: document.getElementById('fSubject').value,
    category: document.getElementById('fCategory').value,
    experimentKit: document.getElementById('fExperiment').value,
    invoice: document.getElementById('fInvoice').value.trim(),
    lab: document.getElementById('fLab').value,
    godrej: document.getElementById('fGodrej').value,
    partition: document.getElementById('fPartition').value,
    qty, workingQty: Number(document.getElementById('fWork').value || 0), damagedQty: Number(document.getElementById('fDmg').value || 0),
    unit: document.getElementById('fUnit').value.trim(), rate, amt: qty * rate,
    transferStatus: document.getElementById('fTransferStatus').value,
    verified: isVer,
    verifiedAt: isVer ? getCompactTimestamp() : '',
    remarks: document.getElementById('fRemarks').value.trim(),
    isPrivate: currentUserRole === 'admin' ? document.getElementById('fPrivate').checked : false,
    photo: currentPhotoUrl, issuedTo: '', returnDate: ''
  };

  if (id) {
    const idx = inventory.findIndex(x => x.id === Number(id));
    if (idx > -1) {
      obj.issuedTo = inventory[idx].issuedTo;
      obj.returnDate = inventory[idx].returnDate;
      if (isVer && inventory[idx].verified && inventory[idx].verifiedAt) obj.verifiedAt = inventory[idx].verifiedAt;
      inventory[idx] = obj;
      logActivity(`✏️ Edited: #${obj.sr} "${obj.name}"`);
    }
  } else {
    inventory.unshift(obj);
    logActivity(`➕ Added: #${obj.sr} "${obj.name}"`);
  }
  isItemFormDirty = false;
  document.getElementById('unsavedIndicator')?.classList.add('hidden');
  saveAll(); closeModal('itemModal'); renderActiveView();
}

// ================= SHIFT / ISSUE / BIN / SETTINGS / BACKUP =================
function openBulkTransferModal() {
  if (currentUserRole === 'viewer') return;
  const checked = getCheckedIds().length;
  document.getElementById('trCheckedCount').innerText = checked;
  document.getElementById('trScope').value = checked > 0 ? 'CHECKED' : 'ALL_9_10';
  openModal('transferModal');
}

function executeTransfer() {
  const scope = document.getElementById('trScope').value;
  const checkedIds = getCheckedIds();
  const tLab = document.getElementById('trLab').value;
  const tGod = document.getElementById('trGodrej').value;
  const tPart = document.getElementById('trPartition').value;
  const tStat = document.getElementById('trStatus').value;
  const alsoVer = document.getElementById('trAlsoVerify').checked;
  const ts = getCompactTimestamp();
  let count = 0;
  inventory.forEach(i => {
    let hit = false;
    if (scope === 'CHECKED' && checkedIds.includes(i.id)) hit = true;
    if (scope === 'ALL_9_10' && i.classGroup === '9-10') hit = true;
    if (scope === 'ALL_CHEM' && i.classGroup === '11-12' && i.subject === 'Chemistry') hit = true;
    if (scope === 'ALL_BIO' && i.classGroup === '11-12' && i.subject === 'Biology') hit = true;
    if (hit) {
      i.lab = tLab; i.godrej = tGod; i.partition = tPart; i.transferStatus = tStat;
      if (alsoVer) { i.verified = true; if (!i.verifiedAt) i.verifiedAt = ts; }
      count++;
    }
  });
  logActivity(`🚚 Shifted ${count} item(s) ➔ ${tLab} (${tGod})`);
  clearSelection(); saveAll(); closeModal('transferModal'); renderActiveView();
}

function openIssueModal(id) {
  if (currentUserRole === 'viewer') return;
  const i = inventory.find(x => x.id === id);
  if (!i) return;
  document.getElementById('issueItemId').value = id;
  document.getElementById('issueItemLabel').innerText = `#${i.sr} - ${i.name}`;
  document.getElementById('issueBorrower').value = '';
  document.getElementById('issueReturnDate').valueAsDate = new Date();
  openModal('issueModal');
}

function confirmIssueItem() {
  const id = Number(document.getElementById('issueItemId').value);
  const b = document.getElementById('issueBorrower').value.trim();
  const d = document.getElementById('issueReturnDate').value;
  if (!b) return alert('Enter borrower name!');
  const i = inventory.find(x => x.id === id);
  if (i) {
    i.issuedTo = b; i.returnDate = d;
    logActivity(`🤝 Issued "${i.name}" to ${b}`);
    saveAll(); closeModal('issueModal'); renderActiveView();
  }
}

function returnIssuedItem(id) {
  const i = inventory.find(x => x.id === id);
  if (i) {
    logActivity(`✅ Returned "${i.name}" from ${i.issuedTo}`);
    i.issuedTo = ''; i.returnDate = '';
    saveAll(); renderActiveView();
  }
}

function openRecycleModal() {
  const box = document.getElementById('recycleBinContainer');
  box.innerHTML = recycleBin.length === 0
    ? '<p class="text-center text-slate-400 py-6">Recycle Bin khali hai.</p>'
    : recycleBin.map(i => `
      <div class="flex justify-between items-center bg-slate-100 dark:bg-slate-800 p-2 rounded-lg border">
        <div><div class="font-bold">#${i.sr} ${i.name}</div><div class="text-[10px] text-slate-400">${i.deletedAt || ''}</div></div>
        <div class="flex gap-1">
          <button onclick="restoreFromBin(${i.id})" class="bg-emerald-600 text-white px-2.5 py-1 rounded font-bold">Restore</button>
          <button onclick="deletePermanently(${i.id})" class="bg-rose-600 text-white px-2.5 py-1 rounded font-bold">Delete</button>
        </div>
      </div>`).join('');
  openModal('recycleModal');
}

function restoreFromBin(id) {
  const idx = recycleBin.findIndex(x => x.id === id);
  if (idx > -1) { inventory.unshift(recycleBin.splice(idx, 1)[0]); saveAll(); openRecycleModal(); renderActiveView(); }
}
function deletePermanently(id) { recycleBin = recycleBin.filter(x => x.id !== id); saveAll(); openRecycleModal(); }
function emptyRecycleBin() { if (confirm('Empty Recycle Bin permanently?')) { recycleBin = []; saveAll(); openRecycleModal(); } }
function updateBinBadge() {
  const b = document.getElementById('binBadge');
  if (!b) return;
  if (recycleBin.length > 0) { b.innerText = recycleBin.length; b.classList.remove('hidden'); }
  else b.classList.add('hidden');
}

function populateAllDropdowns() {
  const opts = arr => arr.map(x => `<option value="${x}">${x}</option>`).join('');
  document.getElementById('fCategory').innerHTML = opts(masterLists.categories);
  document.getElementById('fExperiment').innerHTML = opts(masterLists.experiments);
  document.getElementById('fLab').innerHTML = opts(masterLists.labs);
  document.getElementById('fGodrej').innerHTML = opts(masterLists.godrejs);
  document.getElementById('fPartition').innerHTML = opts(masterLists.partitions);
  document.getElementById('trLab').innerHTML = opts(masterLists.labs);
  document.getElementById('trGodrej').innerHTML = opts(masterLists.godrejs);
  document.getElementById('trPartition').innerHTML = opts(masterLists.partitions);
  document.getElementById('fltCategory').innerHTML = '<option value="ALL">🗂️ Categories</option>' + opts(masterLists.categories);
  document.getElementById('fltExperiment').innerHTML = '<option value="ALL">🧪 Experiments</option>' + opts(masterLists.experiments);
  document.getElementById('fltLab').innerHTML = '<option value="ALL">🚪 Labs</option>' + opts(masterLists.labs);
  document.getElementById('fltGodrej').innerHTML = '<option value="ALL">🗄️ Godrej</option>' + opts(masterLists.godrejs);
}

function openSettingsModal() {
  renderSettingChips();
  updateLastBackupUI();
  const logBox = document.getElementById('activityLogBox');
  logBox.innerHTML = activityLogs.length
    ? activityLogs.map(l => `<div class="border-l-2 border-cyan-500 pl-2"><div class="text-[9px] text-slate-400 font-mono font-bold">${l.time}</div><div>${l.msg}</div></div>`).join('')
    : '<p class="text-slate-400 italic">No recent activity.</p>';
  openModal('settingsModal');
}

function renderSettingChips() {
  const makeChips = (key, elId) => {
    const el = document.getElementById(elId);
    if (!el) return;
    el.innerHTML = masterLists[key].map(val => `
      <span class="bg-white dark:bg-slate-900 border px-2 py-0.5 rounded-full text-[10px] flex items-center gap-1">
        ${val}<button onclick="removeMasterItem('${key}','${val.replace(/'/g, "\\'")}')" class="text-rose-500 font-bold">×</button>
      </span>`).join('');
  };
  makeChips('labs', 'chipLabs'); makeChips('godrejs', 'chipGodrejs'); makeChips('partitions', 'chipPartitions'); makeChips('experiments', 'chipExperiments');
}

function addMasterItem(key, inputId) {
  const val = document.getElementById(inputId).value.trim();
  if (!val || masterLists[key].includes(val)) return;
  masterLists[key].push(val); document.getElementById(inputId).value = '';
  saveAll(); populateAllDropdowns(); renderSettingChips();
}
function removeMasterItem(key, val) {
  masterLists[key] = masterLists[key].filter(x => x !== val);
  saveAll(); populateAllDropdowns(); renderSettingChips();
}

function clearActivityLogs() {
  if (currentUserRole !== 'admin') return;
  const pin = prompt('Activity Logs clear karne ke liye Admin PIN dalein:');
  if (pin !== SECRET_PIN) return;
  if (!confirm('Saare Activity Logs delete karein?')) return;
  activityLogs = [];
  saveAll(); openSettingsModal();
}

function printActivityLogs() {
  if (!activityLogs.length) return alert('Print karne ke liye koi log nahi hai.');
  const rows = activityLogs.map((l, idx) => `<tr><td style="width:36px;text-align:center;font-weight:bold;">${idx + 1}</td><td style="width:125px;font-family:monospace;font-size:9px;">${l.time}</td><td>${l.msg}</td></tr>`).join('');
  const html = `
    <div class="print-sheet ${isColorPrint ? 'theme-color' : 'theme-bw'} density-compact" style="padding:12px 14px 12px 15mm;">
      <div class="p-hdr-banner text-center mb-2">
        <div class="font-extrabold uppercase text-sm">Mano Baijnath +2 High School, Kulharia</div>
        <div class="p-hdr-sub text-[9.5px] font-semibold">Dist: Bhojpur (Bihar) | UDISE Code: 10290404007</div>
        <div class="p-hdr-title text-xs font-bold underline uppercase mt-0.5">SCIENCE LAB ACTIVITY & AUDIT LOG REGISTER</div>
      </div>
      <div class="p-meta-strip flex justify-between text-[9px] mb-2">
        <div><strong>Lab In-charge:</strong> Sri Sanjeet Kumar</div>
        <div><strong>Printed:</strong> ${getCompactTimestamp()}</div>
      </div>
      <table class="print-doc-table">
        <thead><tr class="uppercase"><th style="width:36px;text-align:center;">#</th><th style="width:125px;text-align:left;">Date & Time</th><th style="text-align:left;">Activity Details</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  document.getElementById('dynamicPageRule').innerHTML = '@page { size: A4 portrait; margin: 8mm 8mm 8mm 15mm; }';
  document.getElementById('dedicatedPrintMount').innerHTML = html;
  closeModal('settingsModal');
  setTimeout(() => window.print(), 250);
}

function resetToDefault382() {
  if (currentUserRole !== 'admin') return;
  const pin = prompt('Catalog Reset karne ke liye Admin PIN dalein:');
  if (pin !== SECRET_PIN) return;
  if (!confirm('Sabhi 382 items ko default Unverified Catalog par reset karein?')) return;
  inventory = buildDefaultFrom382();
  logActivity('⚠️ Catalog reset to 382 default items');
  saveAll(); closeModal('settingsModal'); renderActiveView();
}

function toggleSafeMode() {
  if (currentUserRole !== 'admin') return alert('Sirf Admin hi Private Safe Mode unlock kar sakte hain.');
  if (isSafeMode) {
    const pin = prompt('Private items unlock karne ke liye Admin PIN dalein:');
    if (pin !== SECRET_PIN) return alert('❌ Galat PIN!');
    isSafeMode = false;
    document.getElementById('safeModeLabel').innerText = 'OPEN';
    document.getElementById('privQuickBtn').classList.remove('hidden');
  } else {
    isSafeMode = true;
    if (activeQuickView === 'PRIVATE') activeQuickView = 'ALL';
    document.getElementById('safeModeLabel').innerText = 'ON';
    document.getElementById('privQuickBtn').classList.add('hidden');
  }
  renderActiveView();
}

function updateLastBackupUI() {
  const el = document.getElementById('lastBackupLabel');
  if (el) el.innerText = 'Last: ' + (localStorage.getItem(LS_LAST_BACKUP) || 'Never');
}

async function shareOrDownloadJSON() {
  const pool = inventory.filter(i => !(isSafeMode && i.isPrivate));
  const ts = getCompactTimestamp();
  localStorage.setItem(LS_LAST_BACKUP, ts);
  updateLastBackupUI();
  const payload = { app: 'LabTrack Pro 3D', exportedAt: ts, inventory: pool, masterLists, activityLogs };
  const fileName = `LabTrack_Backup_${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const file = new File([blob], fileName, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ title: 'LabTrack Backup', files: [file] }); return; } catch (e) {}
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fileName; a.click();
}

function restoreFromJSONFile(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const parsed = JSON.parse(ev.target.result);
      const restoredItems = Array.isArray(parsed) ? parsed : parsed.inventory;
      if (!Array.isArray(restoredItems) || !restoredItems.length) throw new Error('Invalid JSON');
      if (!confirm(`Is backup se ${restoredItems.length} items restore karein?`)) return;
      inventory = restoredItems;
      if (parsed.masterLists) masterLists = { ...masterLists, ...parsed.masterLists };
      if (Array.isArray(parsed.activityLogs)) activityLogs = parsed.activityLogs;
      logActivity(`📥 Restored ${inventory.length} items from JSON Backup`);
      saveAll(true); populateAllDropdowns(); renderActiveView(); closeModal('settingsModal');
      alert(`✅ ${inventory.length} items restore aur Cloud par sync ho gaye!`);
    } catch (err) { alert('❌ Invalid JSON Backup file!'); }
  };
  reader.readAsText(file);
  e.target.value = '';
}

function exportCSVFile() {
  const { filtered } = getFilteredItems();
  const hdr = ['SrNo', 'Verified', 'VerifiedAt', 'Invoice', 'Class', 'Subject', 'Category', 'ExperimentKit', 'ItemName', 'TotalQty', 'WorkingQty', 'DamagedQty', 'Unit', 'Rate', 'Amount', 'LabRoom', 'Godrej', 'Partition', 'Status', 'PhotoURL'];
  const rows = filtered.map(i => [
    i.sr, i.verified ? 'VERIFIED' : 'UNVERIFIED', `"${i.verifiedAt || ''}"`, `"${i.invoice}"`, `"${i.classGroup}"`, `"${shortSubj(i.subject)}"`, `"${i.category}"`, `"${i.experimentKit || ''}"`, `"${i.name.replace(/"/g, '""')}"`,
    i.qty, i.workingQty, i.damagedQty, `"${i.unit}"`, i.rate, i.amt, `"${i.lab}"`, `"${i.godrej}"`, `"${i.partition}"`, `"${normalizeLabStatus(i.transferStatus, i.classGroup)}"`, `"${(i.photo && i.photo.startsWith('http')) ? i.photo : ''}"`
  ]);
  const blob = new Blob(['\uFEFF' + [hdr.join(','), ...rows.map(r => r.join(','))].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `LabTrack_Stock_${new Date().toISOString().slice(0, 10)}.csv`; a.click();
}

// ================= MODALS & ANDROID/BRAVE BACK BUTTON =================
function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
  history.pushState({ modalOpen: id }, '');
}
function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}
window.addEventListener('popstate', () => {
  const dr = document.getElementById('sideDrawer');
  if (dr && !dr.classList.contains('hidden')) { closeSideDrawer(); return; }
  const modals = ['photoStudioModal', 'lightboxModal', 'cloudModal', 'rolesModal', 'appLockModal', 'printModal', 'itemModal', 'quickArrangeModal', 'galleryModal', 'settingsModal', 'transferModal', 'issueModal', 'recycleModal'];
  for (const id of modals) {
    const el = document.getElementById(id);
    if (el && !el.classList.contains('hidden')) {
      if (id === 'itemModal') {
        if (!attemptCloseItemModal()) history.pushState({ modalOpen: 'itemModal' }, '');
        return;
      }
      el.classList.add('hidden');
      return;
    }
  }
});
