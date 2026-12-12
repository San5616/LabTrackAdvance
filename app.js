// =========================================================================
// LabTrack Pro v8.0 — True 3D Coverflow, Rack Explorer, Smart Autofill,
// Auto-Cascade Rename & Shared School Student/Teacher Sync Edition
// Mano Baijnath +2 High School, Kulharia (Bhojpur, Bihar)
// =========================================================================

const LS_DATA = 'MBHS_LABTRACK_ULTIMATE_V4';
const LS_BIN = 'MBHS_LABTRACK_BIN_V4';
const LS_LOGS = 'MBHS_LABTRACK_LOGS_V4';
const LS_MASTER = 'MBHS_LABTRACK_MASTER_V4';
const LS_CLOUD = 'MBHS_LABTRACK_CLOUD_V7';
const LS_VERIFY_CFG = 'MBHS_VERIFY_CFG_V1';
const LS_LAST_BACKUP = 'MBHS_LAST_BACKUP_V6';
const LS_APPLOCK = 'MBHS_APPLOCK_V7';
const LS_VIEW_MODE = 'MBHS_VIEW_MODE_V8';
const LS_SHARED_STUDENTS = 'MBHS_SHARED_STUDENTS_V8';
const LS_SHARED_TEACHERS = 'MBHS_SHARED_TEACHERS_V8';
const SECRET_PIN = '5616';
const CLIENT_SESSION_ID = 'sess_' + Math.random().toString(36).slice(2, 10);

let inventory = [];
let recycleBin = [];
let activityLogs = [];
let sharedStudents = [];
let sharedTeachers = [];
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
let deck3DMode = 'horizontal'; // 'horizontal' | 'vertical'
let deckCardFlipped = false;
let deferredPwaPrompt = null;
let appUnlockedThisSession = false;
let enteredLockPin = '';
let manualDashHidden = false;

// Master List Draft State (for safe Rename + Save Confirmation Guard)
let masterDraft = null;
let masterDraftDirty = false;
let pendingMasterRenames = [];

// Issue & Return Modal State
let activeIssueRole = 'Teacher';
let activeReturnCondition = 'OK';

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
let studioMode = 'original';
let studioBgColor = '#ffffff';

let verifyCfg = { showCol: true, lockBtn: false, showQty: true, showLoc: true, showRem: true, showPrice: true, zoom: '1' };

let masterLists = {
  labs: ['11-12 Physics Lab', '9-10 Science Lab', '11-12 Chemistry Lab', '11-12 Biology Lab', 'Dark Room', 'Store Room'],
  godrejs: ['Unpacked / In Carton Box', 'Godrej No. 1', 'Godrej No. 2', 'Godrej No. 3', 'Godrej No. 4', 'Godrej No. 5', 'Table 3', 'Table 4-5', 'Optical Table Rack', '9-10 Transfer Box'],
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

const DEFAULT_TEACHERS = [
  { id: 't_1', name: 'Sri Sanjeet Kumar', dept: 'PHY (11-12)' },
  { id: 't_2', name: 'Sri Mahendra Prasad', dept: 'Chem (11-12)' },
  { id: 't_3', name: 'Sri Javed Iqbal', dept: 'Bio (11-12)' },
  { id: 't_4', name: 'Sri Tej Narayan', dept: '9-10 ISM Science' },
  { id: 't_5', name: 'Smt. Shyamli', dept: '9-10 ISM Science' },
  { id: 't_6', name: 'Sri Manoj Kumar Mishra', dept: 'Headmaster In-charge' }
];

// ================= CONFIG LOADER & AUTO-SANITIZER =================
function sanitizeDbUrl(u) {
  if (!u || typeof u !== 'string') return '';
  let clean = u.trim().replace(/^Https:\/\//i, 'https://').replace(/\/+$/, '');
  if (clean.includes('firebasestorage.app') || clean.includes('appspot.com')) return '';
  if (clean && !clean.startsWith('http')) clean = 'https://' + clean;
  return clean;
}

function getEffectiveCloudConfig() {
  const base = window.LABTRACK_CONFIG || { firebase: {}, cloudinary: {}, gasBackupUrl: '', smartClassStudentsGasUrl: '', removeBgApiKey: '', school: {} };
  const saved = JSON.parse(localStorage.getItem(LS_CLOUD) || '{}');
  return {
    configJsLoaded: !!window.LABTRACK_CONFIG,
    firebase: {
      apiKey: saved.fbApiKey || base.firebase?.apiKey || '',
      authDomain: saved.fbAuthDomain || base.firebase?.authDomain || '',
      databaseURL: sanitizeDbUrl(saved.fbDbUrl || '') || sanitizeDbUrl(base.firebase?.databaseURL || ''),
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
    smartClassStudentsGasUrl: saved.smartClassGasUrl || base.smartClassStudentsGasUrl || '',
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
  document.getElementById('cfgSmartClassGasUrl').value = c.smartClassStudentsGasUrl;
  document.getElementById('cfgAutoSync').checked = c.autoSync;
  const scInp = document.getElementById('smartClassSheetUrlInput');
  if (scInp && c.smartClassStudentsGasUrl) scInp.value = c.smartClassStudentsGasUrl;
  renderCloudHealth();
}

function renderCloudHealth() {
  const box = document.getElementById('cloudHealthBox');
  if (!box) return;
  const c = getEffectiveCloudConfig();
  const pill = (ok, label, detail) => `
    <div class="flex items-center justify-between gap-2">
      <span class="font-bold ${ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}">${ok ? '✅' : '❌'} ${label}</span>
      <span class="font-mono text-[9.5px] opacity-75 truncate max-w-[185px]">${detail}</span>
    </div>`;
  box.innerHTML =
    '<div class="font-extrabold text-indigo-600 dark:text-cyan-300 uppercase text-[10px] mb-1">🩺 Cloud Config Health Checker</div>' +
    pill(c.configJsLoaded, 'config.js Loaded', c.configJsLoaded ? 'Syntax OK' : 'Missing/Error') +
    pill(!!(c.firebase.apiKey && c.firebase.databaseURL), 'Firebase RTDB URL', c.firebase.databaseURL || 'Missing') +
    pill(!!currentUser, 'Firebase Auth Session', currentUser ? currentUser.email : 'Not Logged In') +
    pill(!!(c.cloudinary.cloudName && c.cloudinary.uploadPreset), 'Cloudinary Photos', c.cloudinary.cloudName ? `${c.cloudinary.cloudName} / ${c.cloudinary.uploadPreset}` : 'Not Set') +
    pill(!!c.gasBackupUrl, 'LabTrack Sheets Mirror', c.gasBackupUrl ? 'Connected (/exec)' : 'Not Set') +
    pill(sharedStudents.length > 0, 'Shared Students Sync', `${sharedStudents.length} Students • ${sharedTeachers.length} Teachers`);
}

function openCloudModal() { populateCloudModalInputs(); openModal('cloudModal'); }
function resetCloudToConfigJs() {
  localStorage.removeItem(LS_CLOUD);
  alert('✅ Local override cleared — fresh config.js loaded! Reloading...');
  location.reload();
}

// ================= CORE HELPERS =================
function shortSubj(s) {
  if (!s) return '';
  const low = s.toLowerCase();
  if (low.startsWith('phy')) return 'PHY';
  if (low.startsWith('chem')) return 'Chem';
  if (low.startsWith('bio')) return 'Bio';
  return s;
}

function subjectClass(s) {
  const low = (s || '').toLowerCase();
  if (low.startsWith('phy')) return 'subj-phy';
  if (low.startsWith('chem')) return 'subj-chem';
  if (low.startsWith('bio')) return 'subj-bio';
  return '';
}

function subjectTagBadge(cls, subj) {
  const s = shortSubj(subj);
  const label = cls === '9-10' ? `9-10 ISM (${s})` : `${cls} ${s}`;
  const col = s === 'PHY'
    ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border-cyan-400/40'
    : s === 'Chem'
    ? 'bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-400/40'
    : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-400/40';
  return `<span class="px-1.5 py-0.5 rounded-md border text-[9px] font-bold shrink-0 ${col}">${label}</span>`;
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

function escHtml(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function emailKey(email) { return (email || '').toLowerCase().replace(/[^a-z0-9]/g, '_'); }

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
      verified: false, verifiedAt: '', issuedTo: '', issuedType: '', issuedMeta: '', issuedQty: 0, issuedAt: '', returnDate: '', remarks: '', isPrivate: false, photo: ''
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
  if (savedMaster) masterLists = { ...masterLists, ...JSON.parse(savedMaster) };
  const savedBin = localStorage.getItem(LS_BIN);
  if (savedBin) recycleBin = JSON.parse(savedBin);
  const savedLogs = localStorage.getItem(LS_LOGS);
  if (savedLogs) activityLogs = JSON.parse(savedLogs);

  const savedStu = localStorage.getItem(LS_SHARED_STUDENTS);
  if (savedStu) sharedStudents = JSON.parse(savedStu);
  const savedTch = localStorage.getItem(LS_SHARED_TEACHERS);
  sharedTeachers = savedTch ? JSON.parse(savedTch) : [...DEFAULT_TEACHERS];

  const savedData = localStorage.getItem(LS_DATA);
  if (savedData) {
    inventory = JSON.parse(savedData);
    if (inventory.length === 0 && (window.RAW_382_ITEMS || []).length > 0) inventory = buildDefaultFrom382();
    else {
      inventory.forEach(i => {
        i.transferStatus = normalizeLabStatus(i.transferStatus, i.classGroup);
        if (!i.experimentKit) i.experimentKit = autoDetectExperiment(i.name, i.subject, i.classGroup);
      });
    }
  } else {
    inventory = buildDefaultFrom382();
  }
  updateLastBackupUI();
  updateDirectoryBadges();
}

// ================= AUTHENTICATION GATE & ROLES =================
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
      rolesMap[key] = { email: user.email, name: 'Primary Admin', role: 'admin', addedAt: getCompactTimestamp() };
      await fbDb.ref(`labtrack_pro_v6/roles/${key}`).set(rolesMap[key]);
      currentUserRole = 'admin';
    } else if (rolesMap[key]) {
      currentUserRole = rolesMap[key].role || 'viewer';
    } else {
      currentUserRole = 'technician';
    }
  } catch (e) { currentUserRole = 'admin'; }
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
  updateDirectoryBadges();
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
    appUnlockedThisSession = true;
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
  try { await fbAuth.sendPasswordResetEmail(email); alert('✅ Password reset link bhej diya gaya hai!'); }
  catch (err) { alert('❌ ' + err.message); }
}

function handleLocalPinUnlock(e) {
  e.preventDefault();
  const pin = document.getElementById('localPinInput').value.trim();
  const err = document.getElementById('localPinError');
  if (pin !== SECRET_PIN) { err.innerText = '❌ Galat PIN!'; err.classList.remove('hidden'); return; }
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
  if (fbAuth && currentUser) await fbAuth.signOut();
  else {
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

// ================= BIOMETRIC & 4-DIGIT APP LOCK =================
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
  if (lc.enabled && !appUnlockedThisSession) lockAppNow();
}

function lockAppNow() {
  appUnlockedThisSession = false;
  enteredLockPin = '';
  renderLockPinDots();
  document.getElementById('appLockError').innerText = '';
  document.getElementById('appLockOverlay').classList.remove('hidden');
  const lc = getAppLockConfig();
  document.getElementById('bioUnlockBtn').classList.toggle('opacity-30', !lc.bioEnabled);
  if (lc.bioEnabled) setTimeout(() => triggerBiometricUnlock(), 350);
}

function renderLockPinDots() {
  document.querySelectorAll('#pinDotsRow span').forEach((d, idx) => {
    d.className = idx < enteredLockPin.length
      ? 'w-3.5 h-3.5 rounded-full bg-cyan-400 border-2 border-cyan-300 shadow glow-cyan scale-110 transition-all'
      : 'w-3.5 h-3.5 rounded-full border-2 border-cyan-400/60 transition-all';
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

function backspaceLockKey() { enteredLockPin = enteredLockPin.slice(0, -1); renderLockPinDots(); }

function openAppLockSettings() {
  const lc = getAppLockConfig();
  document.getElementById('chkAppLockEnabled').checked = !!lc.enabled;
  const bioTxt = document.getElementById('bioStatusText');
  bioTxt.innerText = window.PublicKeyCredential
    ? (lc.bioEnabled ? '✅ Fingerprint / Face ID registered!' : 'Supported — tap button below to register.')
    : '⚠️ Browser me Biometric unavailable (4-Digit PIN hamesha kaam karega).';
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
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: 'LabTrack Pro' },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: currentUser ? currentUser.email : 'admin', displayName: 'LabTrack User' },
        pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
        timeout: 60000
      }
    });
    const lc = getAppLockConfig();
    lc.bioEnabled = true; lc.enabled = true;
    lc.credId = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
    localStorage.setItem(LS_APPLOCK, JSON.stringify(lc));
    document.getElementById('chkAppLockEnabled').checked = true;
    updateAppLockDrawerBadge();
    openAppLockSettings();
    alert('✅ Fingerprint / Face Unlock registered!');
  } catch (err) { alert('⚠️ Biometric cancelled: ' + (err.message || err)); }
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
        userVerification: 'required', timeout: 60000
      }
    });
    if (assertion) {
      appUnlockedThisSession = true;
      document.getElementById('appLockOverlay').classList.add('hidden');
    }
  } catch (e) { document.getElementById('appLockError').innerText = 'Fingerprint cancel — PIN use karein.'; }
}

// ================= TEAM ROLES =================
async function openRolesModal() {
  if (currentUserRole !== 'admin') return alert('Admin only.');
  openModal('rolesModal');
  await refreshRolesList();
}

async function refreshRolesList() {
  const box = document.getElementById('rolesListBox');
  if (!fbDb) { box.innerHTML = '<p class="text-slate-400">Firebase connected nahi hai.</p>'; return; }
  const snap = await fbDb.ref('labtrack_pro_v6/roles').once('value');
  rolesMap = snap.val() || {};
  const entries = Object.entries(rolesMap);
  box.innerHTML = !entries.length ? '<p class="text-slate-400">No members yet.</p>' : entries.map(([k, u]) => `
    <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border">
      <div class="min-w-0">
        <div class="font-bold truncate">${escHtml(u.name || 'User')} <span class="text-[9px] text-slate-400">(${escHtml(u.email)})</span></div>
        <div class="text-[9.5px] text-cyan-600 dark:text-cyan-400 font-mono">Added: ${u.addedAt || '-'}</div>
      </div>
      <select onchange="updateMemberRole('${k}', this.value)" class="p-1 rounded-lg border bg-white dark:bg-slate-900 font-bold text-[10.5px]">
        <option value="admin" ${u.role==='admin'?'selected':''}>👑 Admin</option>
        <option value="technician" ${u.role==='technician'?'selected':''}>🔧 Technician</option>
        <option value="viewer" ${u.role==='viewer'?'selected':''}>👁️ Viewer</option>
        <option value="disabled" ${u.role==='disabled'?'selected':''}>⛔ Disabled</option>
      </select>
    </div>`).join('');
}

async function updateMemberRole(key, newRole) {
  if (!fbDb) return;
  await fbDb.ref(`labtrack_pro_v6/roles/${key}/role`).set(newRole);
  logActivity(`👥 Changed role of ${rolesMap[key]?.email || key} ➔ ${newRole.toUpperCase()}`);
  saveAll(); refreshRolesList();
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
  btn.disabled = true; btn.innerText = '⏳ Creating...';
  let secApp = null;
  try {
    secApp = firebase.initializeApp(cfg.firebase, 'SecCreator_' + Date.now());
    await secApp.auth().createUserWithEmailAndPassword(email, pass);
    await secApp.auth().signOut();
    await secApp.delete(); secApp = null;
    await fbDb.ref(`labtrack_pro_v6/roles/${emailKey(email)}`).set({ email, name, role, addedAt: getCompactTimestamp() });
    logActivity(`👤 Created ${role.toUpperCase()}: ${name} (${email})`);
    saveAll();
    document.getElementById('newMemName').value = '';
    document.getElementById('newMemEmail').value = '';
    document.getElementById('newMemPass').value = '';
    await refreshRolesList();
    alert(`✅ Account created for ${email} (${role.toUpperCase()})`);
  } catch (err) {
    if (secApp) { try { await secApp.delete(); } catch (_) {} }
    alert('❌ ' + err.message);
  } finally { btn.disabled = false; btn.innerText = 'Create & Assign Role'; }
}

// ================= FIREBASE LIVE SYNC (labtrack_pro_v6 + school_shared) + GOOGLE SHEETS MIRROR =================
function setSyncIndicator(state) {
  const dot = document.getElementById('topSyncDot');
  const txt = document.getElementById('drawerCloudStatus');
  if (dot) dot.className = state === 'syncing' ? 'w-2 h-2 rounded-full bg-amber-400 animate-ping' : state === 'ok' ? 'w-2 h-2 rounded-full bg-emerald-400' : 'w-2 h-2 rounded-full bg-rose-500';
  if (txt) txt.innerHTML = state === 'syncing'
    ? '<span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping"></span> Syncing...'
    : state === 'ok' ? '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> Live Sync'
    : '<span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span> Sync Error';
}

function attachFirebaseLiveSync() {
  if (!fbDb || fbListenerAttached) return;
  fbListenerAttached = true;

  // 1. Live LabTrack Inventory & Logs
  fbDb.ref('labtrack_pro_v6').on('value', (snap) => {
    const data = snap.val();
    if (!data || !Array.isArray(data.inventory) || data.inventory.length === 0) {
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

  // 2. Live Shared School Directory (school_shared/students & school_shared/teachers — ready for Smart Class!)
  fbDb.ref('school_shared').on('value', (snap) => {
    const sdata = snap.val();
    if (!sdata) {
      // Seed default teachers once
      fbDb.ref('school_shared/teachers').set(sharedTeachers).catch(() => {});
      return;
    }
    if (Array.isArray(sdata.students)) {
      sharedStudents = sdata.students;
      localStorage.setItem(LS_SHARED_STUDENTS, JSON.stringify(sharedStudents));
    }
    if (Array.isArray(sdata.teachers) && sdata.teachers.length) {
      sharedTeachers = sdata.teachers;
      localStorage.setItem(LS_SHARED_TEACHERS, JSON.stringify(sharedTeachers));
    }
    updateDirectoryBadges();
    if (!document.getElementById('directoryModal').classList.contains('hidden')) renderDirectoryLists();
  });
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

async function saveSharedDirectory(syncCloud = true) {
  localStorage.setItem(LS_SHARED_STUDENTS, JSON.stringify(sharedStudents));
  localStorage.setItem(LS_SHARED_TEACHERS, JSON.stringify(sharedTeachers));
  updateDirectoryBadges();
  if (syncCloud && fbDb && currentUser) {
    setSyncIndicator('syncing');
    try {
      await fbDb.ref('school_shared').update({
        updatedAt: new Date().toISOString(),
        students: sharedStudents,
        teachers: sharedTeachers
      });
      setSyncIndicator('ok');
    } catch (e) { setSyncIndicator('err'); }
  }
}

async function pushToFirebase(manual = false) {
  if (!fbDb || !currentUser) { if (manual) alert('⚠️ Firebase Login active nahi hai.'); return false; }
  setSyncIndicator('syncing');
  try {
    await fbDb.ref('labtrack_pro_v6').update({
      updatedAt: new Date().toISOString(),
      updatedBy: currentUser.email,
      clientSessionId: CLIENT_SESSION_ID,
      inventory, masterLists, recycleBin, activityLogs
    });
    await fbDb.ref('school_shared').update({
      updatedAt: new Date().toISOString(),
      students: sharedStudents,
      teachers: sharedTeachers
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
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        updatedAt: getCompactTimestamp(),
        syncedBy: currentUser ? currentUser.email : 'Local Admin',
        items: inventory, logs: activityLogs
      })
    });
    setSyncIndicator('ok');
    return true;
  } catch (e) { setSyncIndicator('err'); return false; }
}

async function pushToCloud(manual = false) {
  const cfg = getEffectiveCloudConfig();
  const fbOk = fbDb && currentUser ? await pushToFirebase(manual) : false;
  const gsOk = cfg.gasBackupUrl ? await pushToGoogleSheets(manual) : false;
  if (manual) {
    alert(`✅ Cloud Sync Status:\n• Firebase (Lab + Shared Students/Teachers): ${fbOk ? 'Synced ✔' : 'Not Connected ✖'}\n• Google Sheets Mirror (Inventory + Dues + Logs): ${gsOk ? 'Sent ✔' : 'No URL ✖'}`);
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
      if (manual) alert(`✅ Firebase se ${inventory.length} items + sabhi photos load ho gaye!`);
    } else if (manual) alert('Firebase DB abhi khali hai — pehle Push All dabayein.');
  } catch (e) { setSyncIndicator('err'); if (manual) alert('❌ Pull Error: ' + e.message); }
}

function saveCloudSettings() {
  const dbUrlClean = sanitizeDbUrl(document.getElementById('cfgFbDbUrl').value);
  if (!dbUrlClean) return alert('⚠️ Valid Realtime Database URL dalein.');
  localStorage.setItem(LS_CLOUD, JSON.stringify({
    fbApiKey: document.getElementById('cfgFbApiKey').value.trim(),
    fbAuthDomain: document.getElementById('cfgFbAuthDomain').value.trim(),
    fbDbUrl: dbUrlClean,
    fbProjectId: document.getElementById('cfgFbProjectId').value.trim(),
    fbAppId: document.getElementById('cfgFbAppId').value.trim(),
    cloudName: document.getElementById('cfgCloudName').value.trim(),
    uploadPreset: document.getElementById('cfgUploadPreset').value.trim(),
    removeBgKey: document.getElementById('cfgRemoveBgKey').value.trim(),
    gasUrl: document.getElementById('cfgGasUrl').value.trim(),
    smartClassGasUrl: document.getElementById('cfgSmartClassGasUrl').value.trim(),
    autoSync: document.getElementById('cfgAutoSync').checked
  }));
  closeModal('cloudModal');
  alert('✅ Cloud Settings saved! Reloading...');
  location.reload();
}

// ================= BOXTRACK-STYLE SMART AUTOFILL ENGINE =================
function hideAutofill(id) {
  document.getElementById(id)?.classList.add('hidden');
}

function getUniqueEquipmentCatalogPool() {
  const seen = new Set();
  const list = [];
  // Prioritize existing inventory items, then RAW_382_ITEMS
  inventory.forEach(i => {
    const k = `${i.name.toLowerCase()}|${i.classGroup}|${i.subject}`;
    if (!seen.has(k)) {
      seen.add(k);
      list.push({ id: i.id, sr: i.sr, name: i.name, classGroup: i.classGroup, subject: i.subject, category: i.category, experimentKit: i.experimentKit, rate: i.rate, godrej: i.godrej });
    }
  });
  (window.RAW_382_ITEMS || []).forEach(r => {
    const k = `${r[2].toLowerCase()}|${r[7]}|${r[9]}`;
    if (!seen.has(k)) {
      seen.add(k);
      list.push({ id: r[0], sr: r[1], name: r[2], classGroup: r[7], subject: r[9], category: autoDetectCategory(r[2], r[9]), experimentKit: autoDetectExperiment(r[2], r[9], r[7]), rate: r[5], godrej: 'Catalog' });
    }
  });
  return list;
}

function onMainSearchInput() {
  renderActiveView();
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  const box = document.getElementById('mainSearchAutofill');
  if (q.length < 2) { box.classList.add('hidden'); return; }

  const matches = inventory.filter(i => !(isSafeMode && i.isPrivate) && `${i.name} #${i.sr} ${i.godrej}`.toLowerCase().includes(q)).slice(0, 8);
  if (!matches.length) { box.classList.add('hidden'); return; }

  box.innerHTML = matches.map(m => `
    <div onmousedown="pickMainSearchSuggestion('${m.name.replace(/'/g, "\\'")}')" class="px-3 py-2 hover:bg-indigo-500/15 dark:hover:bg-cyan-500/15 cursor-pointer flex items-center justify-between gap-2 border-b border-slate-200/60 dark:border-slate-800 text-xs">
      <div class="min-w-0">
        <div class="font-bold truncate">#${m.sr} ${escHtml(m.name)}</div>
        <div class="text-[9.5px] text-slate-500 dark:text-slate-400 truncate">${escHtml(m.godrej)} • Qty ${m.qty}</div>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        ${subjectTagBadge(m.classGroup, m.subject)}
        <span class="px-2 py-0.5 rounded-lg bg-indigo-600 text-white text-[9.5px] font-bold">Pick</span>
      </div>
    </div>`).join('');
  box.classList.remove('hidden');
}

function pickMainSearchSuggestion(name) {
  document.getElementById('searchInput').value = name;
  hideAutofill('mainSearchAutofill');
  renderActiveView();
}

function onItemNameAutofill() {
  const q = document.getElementById('fName').value.trim().toLowerCase();
  const box = document.getElementById('fNameAutofill');
  if (q.length < 1) { box.classList.add('hidden'); return; }

  const pool = getUniqueEquipmentCatalogPool();
  const matches = pool.filter(m => m.name.toLowerCase().includes(q)).slice(0, 8);
  if (!matches.length) { box.classList.add('hidden'); return; }

  box.innerHTML = matches.map((m, idx) => `
    <div onmousedown="pickItemFormSuggestion(${idx}, '${q.replace(/'/g, "\\'")}')" class="px-3 py-2 hover:bg-indigo-500/15 dark:hover:bg-cyan-500/15 cursor-pointer flex items-center justify-between gap-2 border-b border-slate-200/60 dark:border-slate-800 text-xs">
      <div class="min-w-0">
        <div class="font-bold truncate">${escHtml(m.name)}</div>
        <div class="text-[9px] text-slate-400 truncate">${escHtml(m.category)} • ₹${m.rate}</div>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        ${subjectTagBadge(m.classGroup, m.subject)}
        <span class="px-2 py-0.5 rounded-lg bg-cyan-600 text-white text-[9.5px] font-bold">Pick</span>
      </div>
    </div>`).join('');
  box.classList.remove('hidden');
}

function pickItemFormSuggestion(idx, q) {
  const matches = getUniqueEquipmentCatalogPool().filter(m => m.name.toLowerCase().includes(q)).slice(0, 8);
  const m = matches[idx];
  if (!m) return;
  document.getElementById('fName').value = m.name;
  document.getElementById('fClass').value = m.classGroup;
  document.getElementById('fSubject').value = m.subject;
  if (masterLists.categories.includes(m.category)) document.getElementById('fCategory').value = m.category;
  if (masterLists.experiments.includes(m.experimentKit)) document.getElementById('fExperiment').value = m.experimentKit;
  if (m.rate) document.getElementById('fRate').value = m.rate;
  hideAutofill('fNameAutofill');
  markFormDirty();
}

function onQaSearchInput() {
  loadQuickArrangeQueue();
  const q = document.getElementById('qaSearchInput').value.trim().toLowerCase();
  const box = document.getElementById('qaAutofill');
  if (q.length < 1 || !qaQueue.length) { box.classList.add('hidden'); return; }

  box.innerHTML = qaQueue.slice(0, 8).map((m, idx) => `
    <div onmousedown="pickQaSuggestion(${idx})" class="px-3 py-2 hover:bg-orange-500/15 cursor-pointer flex items-center justify-between gap-2 border-b border-slate-200/60 dark:border-slate-800 text-xs">
      <div class="min-w-0 font-bold truncate">#${m.sr} ${escHtml(m.name)}</div>
      <div class="flex items-center gap-1.5 shrink-0">
        ${subjectTagBadge(m.classGroup, m.subject)}
        <span class="px-2 py-0.5 rounded-lg bg-orange-600 text-white text-[9.5px] font-bold">Pick</span>
      </div>
    </div>`).join('');
  box.classList.remove('hidden');
}

function pickQaSuggestion(idx) {
  qaIndex = idx;
  hideAutofill('qaAutofill');
  renderQuickPickChips();
  renderQuickArrangeCard();
}

// ================= SIDE DRAWER, AUTO-COLLAPSE HEADER & 4-WAY VIEW SWITCHER =================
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
  const strip = document.getElementById('neonDashboardStrip');
  manualDashHidden = !strip.classList.contains('dash-collapsed');
  strip.classList.toggle('dash-collapsed', manualDashHidden);
}

function handleMainScrollCollapse() {
  if (manualDashHidden || activeMainView === '3d') return;
  const scroller = document.getElementById('mainTableScroll');
  const strip = document.getElementById('neonDashboardStrip');
  if (!scroller || !strip) return;
  if (scroller.scrollTop > 55) strip.classList.add('dash-collapsed');
  else if (scroller.scrollTop < 16) strip.classList.remove('dash-collapsed');
}

function quickFilterSubject(subj) {
  document.getElementById('fltSubject').value = subj;
  renderActiveView();
}

function switchMainView(mode, persist = true) {
  activeMainView = mode;
  if (persist) localStorage.setItem(LS_VIEW_MODE, mode);
  const views = { table: 'viewTable', cards: 'viewCards', '3d': 'view3D', racks: 'viewRacks' };
  Object.entries(views).forEach(([v, elId]) => {
    document.getElementById(elId)?.classList.toggle('hidden', v !== mode);
    const btnEl = document.getElementById('vBtn_' + v);
    if (btnEl) {
      btnEl.className = v === mode
        ? 'px-1.5 py-1 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow'
        : 'px-1.5 py-1 rounded-lg text-slate-500 dark:text-slate-400';
    }
  });
  // Show Filtered Action Bar on Table & Cards views
  document.getElementById('filteredActionBar')?.classList.toggle('hidden', mode === '3d' || mode === 'racks');
  if (mode === '3d' && !manualDashHidden) {
    document.getElementById('neonDashboardStrip')?.classList.add('dash-collapsed');
  } else if (!manualDashHidden) {
    document.getElementById('neonDashboardStrip')?.classList.remove('dash-collapsed');
  }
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

  const arc = document.getElementById('dashRingArc');
  if (arc) arc.style.strokeDashoffset = String(106.8 - (106.8 * pct / 100));
  document.getElementById('dashPctText').innerText = pct + '%';

  const subjCount = (s) => {
    const arr = pool.filter(i => i.subject === s);
    return `${arr.filter(i => i.verified).length}/${arr.length} OK`;
  };
  document.getElementById('dashPhyStat').innerText = subjCount('Physics');
  document.getElementById('dashChemStat').innerText = subjCount('Chemistry');
  document.getElementById('dashBioStat').innerText = subjCount('Biology');
}

// ================= FILTERING, SORTING & 4-VIEW RENDER =================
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
      const hay = `${i.name} #${i.sr} ${shortSubj(i.subject)} ${i.experimentKit || ''} ${i.invoice} ${i.godrej} ${i.partition} ${i.lab} ${i.transferStatus} ${i.issuedTo} ${i.issuedMeta || ''} ${i.remarks}`.toLowerCase();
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

function hasAnyActiveFilter() {
  return activeQuickView !== 'ALL' || onlySelectedMode ||
    document.getElementById('searchInput').value.trim() !== '' ||
    document.getElementById('fltClass').value !== 'ALL' ||
    document.getElementById('fltSubject').value !== 'ALL' ||
    document.getElementById('fltGodrej').value !== 'ALL' ||
    document.getElementById('fltLab').value !== 'ALL' ||
    document.getElementById('fltCategory').value !== 'ALL' ||
    document.getElementById('fltExperiment').value !== 'ALL';
}

function clearAllMainFilters() {
  activeQuickView = 'ALL';
  onlySelectedMode = false;
  document.getElementById('searchInput').value = '';
  ['fltClass', 'fltSubject', 'fltGodrej', 'fltLab', 'fltCategory', 'fltExperiment'].forEach(id => {
    document.getElementById(id).value = 'ALL';
  });
  document.querySelectorAll('.qview-btn').forEach(b => b.classList.toggle('ring-2', b.dataset.view === 'ALL'));
  renderActiveView();
}

function selectAllFilteredItems() {
  const { filtered } = getFilteredItems();
  filtered.forEach(i => selectedIdsSet.add(i.id));
  updateMultiSelectBar();
  renderActiveView();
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
  document.getElementById('filteredCountLabel').innerText = filtered.length;
  document.getElementById('btnClearFilters')?.classList.toggle('hidden', !hasAnyActiveFilter());

  if (activeMainView === 'table') renderTableView(filtered);
  else if (activeMainView === 'cards') renderCardsView(filtered);
  else if (activeMainView === '3d') render3DDeckView(filtered);
  else renderRacksView(pool);
}

// VIEW 1: COMPACT TABLE
function renderTableView(filtered) {
  const canEdit = currentUserRole === 'admin' || currentUserRole === 'technician';
  const tbody = document.getElementById('tableBody');
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="9" class="py-12 text-center text-slate-400 font-semibold">Koi item nahi mila — filter clear karein।</td></tr>`;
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
    const issueTag = i.issuedTo
      ? `<div class="mt-0.5 bg-amber-500/20 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 rounded text-[8.5px] font-bold">🤝 ${escHtml(i.issuedTo)}${i.issuedQty > 1 ? ` (×${i.issuedQty})` : ''}${i.issuedMeta ? ` • ${escHtml(i.issuedMeta)}` : ''}</div>`
      : '';

    return `
      <tr id="row_${i.id}" class="hover:bg-cyan-500/5 transition ${isSel ? 'row-selected' : ''} ${i.isPrivate ? 'bg-purple-500/10' : ''}">
        <td class="py-1.5 px-1.5 text-center"><input type="checkbox" ${isSel ? 'checked' : ''} class="row-cb w-3.5 h-3.5 accent-cyan-500" onchange="toggleRowSelection(${i.id}, this.checked)"></td>
        <td class="py-1.5 px-1 text-center col-verify">${verBtn}</td>
        <td class="py-1.5 px-1.5 font-mono text-[10px]">
          <div class="font-bold">#${i.sr} <span class="text-[8.5px] font-sans px-1 rounded bg-slate-200 dark:bg-slate-800">${i.classGroup}</span></div>
          <div class="text-[8px] text-slate-400">${i.invoice}</div>
        </td>
        <td class="py-1.5 px-2">
          <div class="font-bold flex items-center gap-1.5 leading-tight">${thumb}${i.isPrivate ? '<span class="bg-purple-600 text-white text-[8px] px-1 rounded">🔒</span>' : ''}<span>${escHtml(i.name)}</span></div>
          <div class="text-[9px] text-indigo-600 dark:text-cyan-400 font-semibold">${shortSubj(i.subject)} • ${i.category}</div>
        </td>
        <td class="py-1.5 px-1 text-center col-cond">
          <div class="font-bold text-xs">${i.qty}</div>
          <div class="text-[8.5px] whitespace-nowrap"><span class="text-emerald-500 font-bold">${i.workingQty} OK</span>${Number(i.damagedQty)>0?`<span class="text-rose-500 font-bold">/${i.damagedQty}D</span>`:''}</div>
        </td>
        <td class="py-1.5 px-2 col-loc leading-tight">
          <div class="font-bold text-[10.5px]">${escHtml(i.lab)}</div>
          <div class="text-[9.5px] text-indigo-600 dark:text-cyan-300 font-semibold">${escHtml(i.godrej)} ➔ <span class="text-slate-500 dark:text-slate-400">${escHtml(i.partition)}</span></div>
        </td>
        <td class="py-1.5 px-1.5 col-rem leading-tight">
          <span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-200/70 dark:bg-slate-800 inline-block">${dispStatus}</span>
          ${issueTag}
          ${i.remarks ? `<div class="text-[8.5px] text-slate-400 italic">${escHtml(i.remarks)}</div>` : ''}
        </td>
        <td class="py-1.5 px-1.5 text-right font-mono col-price whitespace-nowrap">
          <div class="font-bold text-[10.5px]">₹${Number(i.amt || 0).toLocaleString('en-IN')}</div>
          <div class="text-[8px] text-slate-400">@₹${i.rate}</div>
        </td>
        <td class="py-1.5 px-1 text-center whitespace-nowrap">
          ${canEdit ? (i.issuedTo
            ? `<button onclick="openReturnModal(${i.id})" class="p-1 text-emerald-500" title="Return"><i class="fa-solid fa-rotate-left"></i></button>`
            : `<button onclick="openIssueModal(${i.id})" class="p-1 text-amber-500" title="Issue"><i class="fa-solid fa-hand-holding-hand"></i></button>`) +
            `<button onclick="openItemModal(${i.id})" class="p-1 text-cyan-500" title="Edit"><i class="fa-solid fa-pen"></i></button>` : '<i class="fa-solid fa-eye text-slate-400"></i>'}
        </td>
      </tr>`;
  }).join('');
}

// VIEW 2: PRO CARDS GRID (Rich Subject Color Coding + Single-Line Verify Date & Time!)
function renderCardsView(filtered) {
  const canEdit = currentUserRole === 'admin' || currentUserRole === 'technician';
  const box = document.getElementById('cardsGridContainer');
  if (!filtered.length) {
    box.innerHTML = `<div class="col-span-full py-12 text-center text-slate-400 text-xs font-semibold">Koi item nahi mila।</div>`;
    return;
  }
  box.innerHTML = filtered.map(i => {
    const isSel = selectedIdsSet.has(i.id);
    const dispStatus = normalizeLabStatus(i.transferStatus, i.classGroup);
    const sCls = subjectClass(i.subject);
    const verTimeHtml = i.verified && i.verifiedAt
      ? `<div class="text-[8.5px] font-mono text-emerald-600 dark:text-emerald-400 whitespace-nowrap mt-0.5"><i class="fa-regular fa-clock mr-0.5"></i>${i.verifiedAt}</div>`
      : '';
    const issueStrip = i.issuedTo
      ? `<div class="bg-amber-500/15 border border-amber-400/40 text-amber-800 dark:text-amber-200 px-2 py-1 rounded-lg text-[9.5px] font-bold flex items-center justify-between gap-1">
           <span class="truncate">🤝 ${escHtml(i.issuedTo)}${i.issuedMeta ? ` (${escHtml(i.issuedMeta)})` : ''}</span>
           <span class="shrink-0 font-mono">×${i.issuedQty || 1}</span>
         </div>`
      : '';

    return `
      <div class="neon-card ${sCls} rounded-2xl p-3 flex flex-col gap-2 ${isSel ? 'ring-2 ring-cyan-400' : ''}">
        <div class="flex items-start gap-2.5">
          <div onclick="${i.photo ? `openLightbox(${i.id})` : (canEdit ? `openItemModal(${i.id})` : '')}" class="w-16 h-16 rounded-xl bg-slate-200/80 dark:bg-slate-800 border border-cyan-500/30 flex items-center justify-center overflow-hidden shrink-0 cursor-pointer relative">
            ${i.photo ? `<img src="${i.photo}" loading="lazy" class="w-full h-full object-cover">` : `<i class="fa-solid fa-flask text-cyan-500/60 text-xl"></i>`}
            <input type="checkbox" ${isSel ? 'checked' : ''} onclick="event.stopPropagation()" onchange="toggleRowSelection(${i.id}, this.checked)" class="absolute top-1 left-1 w-4 h-4 accent-cyan-500">
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-start justify-between gap-1">
              <div class="flex items-center gap-1 flex-wrap">
                <span class="font-mono text-[10px] font-extrabold text-indigo-700 dark:text-cyan-400">#${i.sr}</span>
                ${subjectTagBadge(i.classGroup, i.subject)}
              </div>
              <div class="text-right shrink-0">
                <span class="px-1.5 py-0.5 rounded-full text-[9px] font-bold ${i.verified ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-400/40' : 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-400/40'}">${i.verified ? '✓ Verified' : 'Pending'}</span>
                ${verTimeHtml}
              </div>
            </div>
            <div class="font-extrabold text-xs leading-snug mt-1 line-clamp-2">${escHtml(i.name)}</div>
            <div class="text-[9.5px] text-slate-600 dark:text-slate-400 truncate mt-0.5">📍 ${escHtml(i.godrej)} ➔ ${escHtml(i.partition)}</div>
          </div>
        </div>

        ${issueStrip}

        <div class="flex items-center justify-between text-[10px] bg-slate-100/90 dark:bg-slate-900/70 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800">
          <span><strong>Qty:</strong> ${i.qty} (<span class="text-emerald-600 dark:text-emerald-400 font-bold">${i.workingQty} OK</span>${Number(i.damagedQty)>0?` / <span class="text-rose-500 font-bold">${i.damagedQty}D</span>`:''})</span>
          <span class="font-bold text-indigo-700 dark:text-cyan-300">${dispStatus}</span>
        </div>

        ${canEdit ? `
        <div class="grid grid-cols-3 gap-1.5 text-[10.5px] font-bold">
          <button onclick="toggleVerifySingle(${i.id})" class="py-1.5 rounded-xl ${i.verified ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-400/40' : 'bg-emerald-600 text-white shadow'}">${i.verified ? '✓ OK' : 'Verify'}</button>
          <button onclick="${i.issuedTo ? `openReturnModal(${i.id})` : `openIssueModal(${i.id})`}" class="py-1.5 rounded-xl ${i.issuedTo ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-400/40' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-400/30'}">${i.issuedTo ? '↩ Return' : '🤝 Issue'}</button>
          <button onclick="openItemModal(${i.id})" class="py-1.5 rounded-xl bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-400/30">✏️ Edit</button>
        </div>` : ''}
      </div>`;
  }).join('');
}

// ================= VIEW 3: TRUE 3D COVERFLOW + VERTICAL FLIP + 180° TAP-TO-FLIP + SCRUBBER =================
let deckItemsCache = [];
let touchStartX = 0, touchStartY = 0, touchCurX = 0, touchCurY = 0, isDeckDragging = false;

function set3DMode(mode) {
  deck3DMode = mode;
  deckCardFlipped = false;
  document.getElementById('cfModeHorizBtn').className = mode === 'horizontal'
    ? 'px-2.5 py-1 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 text-white'
    : 'px-2.5 py-1 rounded-lg text-slate-500 dark:text-slate-400';
  document.getElementById('cfModeVertBtn').className = mode === 'vertical'
    ? 'px-2.5 py-1 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 text-white'
    : 'px-2.5 py-1 rounded-lg text-slate-500 dark:text-slate-400';
  render3DDeckView(deckItemsCache);
}

function flipActive3DCard() {
  deckCardFlipped = !deckCardFlipped;
  document.getElementById('activeDeckFlipper')?.classList.toggle('is-flipped', deckCardFlipped);
}

function jumpToDeckIndex(idx) {
  if (!deckItemsCache.length) return;
  deckIndex = Math.max(0, Math.min(deckItemsCache.length - 1, idx));
  deckCardFlipped = false;
  render3DDeckView(deckItemsCache);
}

function swipeDeck(dir) {
  if (!deckItemsCache.length) return;
  deckIndex = (deckIndex + dir + deckItemsCache.length) % deckItemsCache.length;
  deckCardFlipped = false;
  render3DDeckView(deckItemsCache);
}

function render3DDeckView(filtered) {
  deckItemsCache = filtered;
  const stage = document.getElementById('coverflowStage');
  const pill = document.getElementById('deckCounterPill');
  const scrubber = document.getElementById('deckScrubber');
  const scrubLbl = document.getElementById('deckScrubberLabel');

  stage.classList.toggle('deck-mode-vertical', deck3DMode === 'vertical');

  if (!filtered.length) {
    pill.innerText = '0 / 0';
    scrubber.max = 0; scrubber.value = 0; scrubLbl.innerText = '—';
    stage.innerHTML = `<div class="neon-card rounded-3xl h-full flex items-center justify-center p-6 text-center text-slate-400 text-xs font-bold">Koi item nahi mila — filter clear karein।</div>`;
    return;
  }

  if (deckIndex >= filtered.length) deckIndex = 0;
  if (deckIndex < 0) deckIndex = filtered.length - 1;
  pill.innerText = `${deckIndex + 1} / ${filtered.length}`;
  scrubber.max = Math.max(0, filtered.length - 1);
  scrubber.value = deckIndex;
  scrubLbl.innerText = `#${filtered[deckIndex].sr}`;

  const total = filtered.length;
  const canEdit = currentUserRole === 'admin' || currentUserRole === 'technician';

  const makeSlotCard = (idx, slotClass, clickNavDir) => {
    const i = filtered[idx];
    const isCenter = slotClass === 'cf-center';
    const dispStatus = normalizeLabStatus(i.transferStatus, i.classGroup);
    const sCls = subjectClass(i.subject);

    return `
      <div ${isCenter ? 'id="activeDeckSlot"' : ''} ${clickNavDir ? `onclick="swipeDeck(${clickNavDir})"` : ''} class="cf-slot ${slotClass}">
        <div ${isCenter ? 'id="activeDeckFlipper"' : ''} class="cf-flipper ${isCenter && deckCardFlipped ? 'is-flipped' : ''}">
          <!-- FRONT FACE -->
          <div ${isCenter ? 'onclick="if(!event.target.closest(\'button\')) flipActive3DCard()"' : ''} class="cf-face neon-card ${sCls} p-3.5 flex flex-col justify-between cursor-pointer">
            <div>
              <div class="flex items-center justify-between gap-1.5 mb-2">
                <div class="flex items-center gap-1">
                  <span class="font-cyber text-[10px] font-extrabold text-indigo-700 dark:text-cyan-300">#${i.sr}</span>
                  ${subjectTagBadge(i.classGroup, i.subject)}
                </div>
                <span class="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold ${i.verified ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-400/50 glow-emerald' : 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-400/40'}">${i.verified ? '✓ Verified' : '⏳ Pending'}</span>
              </div>

              <div class="h-40 rounded-2xl bg-slate-900/90 border border-cyan-500/25 flex items-center justify-center overflow-hidden mb-2.5 relative">
                ${i.photo
                  ? `<img src="${i.photo}" class="w-full h-full object-contain bg-slate-950">`
                  : `<div class="text-center text-cyan-400/60"><i class="fa-solid fa-atom text-4xl mb-1"></i><div class="text-[9.5px] font-bold">${escHtml(i.category)}</div></div>`}
                ${i.verifiedAt ? `<span class="absolute bottom-1.5 right-1.5 bg-slate-950/85 text-emerald-300 text-[8.5px] font-mono px-2 py-0.5 rounded-full border border-emerald-400/30">${i.verifiedAt}</span>` : ''}
                ${isCenter ? `<span class="absolute top-1.5 left-1.5 bg-slate-950/75 text-cyan-300 text-[8px] font-bold px-2 py-0.5 rounded-full">Tap to Flip ↻</span>` : ''}
              </div>

              <h3 class="font-extrabold text-sm leading-tight line-clamp-2">${escHtml(i.name)}</h3>
              <div class="text-[10px] text-indigo-700 dark:text-cyan-300 font-semibold mt-1 truncate">📍 ${escHtml(i.godrej)} • ${escHtml(i.partition)}</div>
              <div class="text-[9.5px] text-slate-500 dark:text-slate-400 truncate mt-0.5">🧪 ${escHtml(i.experimentKit || i.category)}</div>
            </div>

            <div class="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div class="flex justify-between text-[10.5px] font-bold">
                <span>Qty: <span class="text-cyan-600 dark:text-cyan-400">${i.qty}</span> (<span class="text-emerald-500">${i.workingQty} OK</span>${Number(i.damagedQty)>0?` / <span class="text-rose-500">${i.damagedQty}D</span>`:''})</span>
                <span class="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[9px]">${dispStatus}</span>
              </div>
              ${isCenter && canEdit ? `
              <div class="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
                <button onclick="toggleVerifySingle(${i.id})" class="py-1.5 rounded-xl ${i.verified ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-400/40' : 'bg-emerald-600 text-white shadow'}">${i.verified ? '✓ OK' : 'Verify'}</button>
                <button onclick="openItemModal(${i.id})" class="py-1.5 rounded-xl bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-400/40">✏️ Edit</button>
                <button onclick="${i.issuedTo ? `openReturnModal(${i.id})` : `openIssueModal(${i.id})`}" class="py-1.5 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-400/40">${i.issuedTo ? '↩ Ret' : '🤝 Issue'}</button>
              </div>` : ''}
            </div>
          </div>

          <!-- BACK FACE (180° Flipped Full Details) -->
          <div onclick="if(!event.target.closest('button')) flipActive3DCard()" class="cf-face cf-back neon-card ${sCls} p-4 flex flex-col justify-between cursor-pointer">
            <div class="space-y-2 text-[11px]">
              <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                <span class="font-cyber text-xs font-extrabold text-cyan-600 dark:text-cyan-300">FULL DETAILS #${i.sr}</span>
                <span class="text-[9.5px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-600 dark:text-purple-300 font-bold">Tap to Return ↺</span>
              </div>
              <div class="font-extrabold text-sm">${escHtml(i.name)}</div>
              <div class="grid grid-cols-2 gap-1.5 text-[10.5px]">
                <div class="bg-slate-100 dark:bg-slate-800/80 p-2 rounded-xl"><strong>Invoice:</strong><div class="font-mono">${escHtml(i.invoice)}</div></div>
                <div class="bg-slate-100 dark:bg-slate-800/80 p-2 rounded-xl"><strong>Value:</strong><div class="font-mono text-emerald-600 dark:text-emerald-400 font-bold">₹${Number(i.amt||0).toLocaleString('en-IN')} (@₹${i.rate})</div></div>
                <div class="bg-slate-100 dark:bg-slate-800/80 p-2 rounded-xl col-span-2"><strong>Lab Location:</strong><div>${escHtml(i.lab)} ➔ ${escHtml(i.godrej)} (${escHtml(i.partition)})</div></div>
                <div class="bg-slate-100 dark:bg-slate-800/80 p-2 rounded-xl col-span-2"><strong>Experiment Kit:</strong><div>${escHtml(i.experimentKit || 'General')}</div></div>
                <div class="bg-slate-100 dark:bg-slate-800/80 p-2 rounded-xl col-span-2"><strong>Issue / Remarks:</strong><div>${i.issuedTo ? `🤝 Issued to ${escHtml(i.issuedTo)} (${escHtml(i.issuedMeta || i.issuedType || '')}) ×${i.issuedQty || 1}` : 'Available in Lab'}${i.remarks ? ` • ${escHtml(i.remarks)}` : ''}</div></div>
              </div>
            </div>
            ${canEdit ? `
            <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs font-bold">
              <button onclick="openItemModal(${i.id})" class="py-2 rounded-xl bg-indigo-600 text-white">✏️ Edit Full Details</button>
              <button onclick="${i.photo ? `openLightbox(${i.id})` : `openItemModal(${i.id})`}" class="py-2 rounded-xl bg-cyan-600 text-white">📷 View Photo</button>
            </div>` : ''}
          </div>
        </div>
      </div>`;
  };

  let html = '';
  if (total > 4) html += makeSlotCard((deckIndex - 2 + total) % total, 'cf-far-left', 0);
  if (total > 1) html += makeSlotCard((deckIndex - 1 + total) % total, 'cf-left', -1);
  if (total > 2) html += makeSlotCard((deckIndex + 1) % total, 'cf-right', 1);
  if (total > 4) html += makeSlotCard((deckIndex + 2) % total, 'cf-far-right', 0);
  html += makeSlotCard(deckIndex, 'cf-center', 0);
  stage.innerHTML = html;

  // Bind touch swipe (horizontal in Coverflow, vertical in Vertical Flip!)
  const slot = document.getElementById('activeDeckSlot');
  if (slot) {
    slot.addEventListener('touchstart', (e) => {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchCurX = touchStartX; touchCurY = touchStartY;
      isDeckDragging = true;
      slot.classList.add('dragging');
    }, { passive: true });

    slot.addEventListener('touchmove', (e) => {
      if (!isDeckDragging) return;
      touchCurX = e.touches[0].clientX;
      touchCurY = e.touches[0].clientY;
      const dx = touchCurX - touchStartX;
      const dy = touchCurY - touchStartY;
      if (deck3DMode === 'horizontal') {
        slot.style.transform = `translate3d(${dx}px, ${Math.abs(dx)*0.04}px, 40px) rotateY(${dx * 0.09}deg) rotateZ(${dx * 0.03}deg)`;
      } else {
        slot.style.transform = `translate3d(0, ${dy}px, 40px) rotateX(${-dy * 0.12}deg)`;
      }
    }, { passive: true });

    slot.addEventListener('touchend', () => {
      if (!isDeckDragging) return;
      isDeckDragging = false;
      slot.classList.remove('dragging');
      const dx = touchCurX - touchStartX;
      const dy = touchCurY - touchStartY;
      if (deck3DMode === 'horizontal') {
        if (dx < -55) swipeDeck(1);
        else if (dx > 55) swipeDeck(-1);
        else slot.style.transform = '';
      } else {
        if (dy < -55) swipeDeck(1);
        else if (dy > 55) swipeDeck(-1);
        else slot.style.transform = '';
      }
    });
  }
}

// ================= VIEW 4: RACK / GODREJ VISUAL EXPLORER (BoxTrack Style!) =================
function renderRacksView(pool) {
  const box = document.getElementById('racksExplorerContainer');
  const canEdit = currentUserRole === 'admin' || currentUserRole === 'technician';

  const rackNames = Array.from(new Set([...masterLists.godrejs, ...pool.map(i => i.godrej)])).filter(Boolean);
  box.innerHTML = rackNames.map(rack => {
    const items = pool.filter(i => i.godrej === rack);
    const ver = items.filter(i => i.verified).length;
    const pct = items.length ? Math.round((ver / items.length) * 100) : 0;
    const phy = items.filter(i => i.subject === 'Physics').length;
    const chem = items.filter(i => i.subject === 'Chemistry').length;
    const bio = items.filter(i => i.subject === 'Biology').length;
    const isUnpacked = rack === 'Unpacked / In Carton Box';
    const safeRack = rack.replace(/'/g, "\\'");

    return `
      <div class="neon-card rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 ${isUnpacked ? 'border-orange-400/60' : 'border-cyan-400/35'}">
        <div onclick="openRackItems('${safeRack}')" class="cursor-pointer space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-10 h-10 rounded-xl ${isUnpacked ? 'bg-orange-500/20 text-orange-500' : 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-300'} flex items-center justify-center shrink-0 text-base">
                <i class="fa-solid ${isUnpacked ? 'fa-box-open' : 'fa-boxes-stacked'}"></i>
              </div>
              <div class="min-w-0">
                <h3 class="font-extrabold text-sm truncate">${escHtml(rack)}</h3>
                <div class="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">${items.length} Items • ${ver} Verified (${pct}%)</div>
              </div>
            </div>
            <span class="font-cyber text-xs font-extrabold px-2 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-cyan-300 shrink-0">${items.length}</span>
          </div>

          <!-- Progress Bar -->
          <div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div class="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-500" style="width:${pct}%"></div>
          </div>

          <div class="flex flex-wrap gap-1.5 text-[9.5px] font-bold">
            ${phy ? `<span class="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">PHY: ${phy}</span>` : ''}
            ${chem ? `<span class="px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-700 dark:text-purple-300">Chem: ${chem}</span>` : ''}
            ${bio ? `<span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">Bio: ${bio}</span>` : ''}
            ${!items.length ? `<span class="text-slate-400 italic">Empty Rack</span>` : ''}
          </div>
        </div>

        <div class="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-800 text-[10.5px] font-bold">
          <button onclick="openRackItems('${safeRack}')" class="py-1.5 rounded-xl bg-indigo-600 text-white">📂 Open</button>
          ${canEdit ? `<button onclick="quickRenameRackFromExplorer('${safeRack}')" class="py-1.5 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-400/30">✏️ Rename</button>
          <button onclick="openBulkTransferModal('BY_GODREJ','${safeRack}')" class="py-1.5 rounded-xl bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-400/30">🚚 Shift All</button>` : ''}
        </div>
      </div>`;
  }).join('');
}

function openRackItems(rackName) {
  document.getElementById('fltGodrej').value = rackName;
  switchMainView('cards');
}

function quickRenameRackFromExplorer(oldName) {
  const newName = prompt(`"${oldName}" ka naya naam likhein (poori inventory me auto-update hoga):`, oldName);
  if (!newName || !newName.trim() || newName.trim() === oldName) return;
  const clean = newName.trim();
  const idx = masterLists.godrejs.indexOf(oldName);
  if (idx > -1) masterLists.godrejs[idx] = clean;
  else if (!masterLists.godrejs.includes(clean)) masterLists.godrejs.push(clean);

  let updated = 0;
  inventory.forEach(i => { if (i.godrej === oldName) { i.godrej = clean; updated++; } });
  logActivity(`✏️ Renamed Rack "${oldName}" ➔ "${clean}" (${updated} items updated)`);
  saveAll(); populateAllDropdowns(); renderActiveView();
  alert(`✅ "${oldName}" ➔ "${clean}" rename ho gaya (${updated} items auto-updated)!`);
}

// ================= SMART ISSUE (TEACHER / STUDENT DUAL SEARCH + QTY) & SMART RETURN =================
function setIssueRoleTab(role) {
  activeIssueRole = role;
  document.getElementById('issueTabTeacher').className = role === 'Teacher' ? 'py-2 rounded-lg bg-indigo-600 text-white shadow' : 'py-2 rounded-lg text-slate-600 dark:text-slate-300';
  document.getElementById('issueTabStudent').className = role === 'Student' ? 'py-2 rounded-lg bg-amber-600 text-white shadow' : 'py-2 rounded-lg text-slate-600 dark:text-slate-300';
  document.getElementById('issueTeacherPane').classList.toggle('hidden', role !== 'Teacher');
  document.getElementById('issueStudentPane').classList.toggle('hidden', role !== 'Student');
}

function openIssueModal(id) {
  if (currentUserRole === 'viewer') return;
  const i = inventory.find(x => x.id === id);
  if (!i) return;
  document.getElementById('issueItemId').value = id;
  document.getElementById('issueItemLabel').innerText = `#${i.sr} — ${i.name} (Available Working Qty: ${i.workingQty})`;
  document.getElementById('issueAvailHint').innerText = `(Max ${Math.max(1, i.workingQty)})`;
  const qtyInp = document.getElementById('issueQty');
  qtyInp.max = Math.max(1, i.workingQty);
  qtyInp.value = 1;
  document.getElementById('issueTeacherInput').value = '';
  document.getElementById('issueStuName').value = '';
  document.getElementById('issueStuRoll').value = '';
  document.getElementById('issueReturnDate').valueAsDate = new Date();
  setIssueRoleTab('Teacher');
  openModal('issueModal');
}

function onIssueTeacherAutofill() {
  const q = document.getElementById('issueTeacherInput').value.trim().toLowerCase();
  const box = document.getElementById('issueTeacherAutofill');
  const matches = sharedTeachers.filter(t => `${t.name} ${t.dept || ''}`.toLowerCase().includes(q)).slice(0, 8);
  if (!matches.length) { box.classList.add('hidden'); return; }

  box.innerHTML = matches.map(t => `
    <div onmousedown="pickIssueTeacher('${t.name.replace(/'/g, "\\'")}')" class="px-3 py-2 hover:bg-indigo-500/15 cursor-pointer flex items-center justify-between gap-2 border-b border-slate-200/60 dark:border-slate-800 text-xs">
      <div class="font-bold truncate">👨‍🏫 ${escHtml(t.name)}</div>
      <span class="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-cyan-300 text-[9.5px] font-bold shrink-0">${escHtml(t.dept || 'Teacher')}</span>
    </div>`).join('');
  box.classList.remove('hidden');
}

function pickIssueTeacher(name) {
  document.getElementById('issueTeacherInput').value = name;
  hideAutofill('issueTeacherAutofill');
}

function quickSaveNewTeacherFromIssue() {
  const nm = document.getElementById('issueTeacherInput').value.trim();
  if (!nm) return alert('Pehle Teacher ka naam likhein!');
  const dept = prompt('Subject / Department (optional, e.g. Physics):', 'Teacher') || 'Teacher';
  if (!sharedTeachers.some(t => t.name.toLowerCase() === nm.toLowerCase())) {
    sharedTeachers.push({ id: 't_' + Date.now(), name: nm, dept: dept.trim() });
    saveSharedDirectory(true);
    alert(`✅ "${nm}" Teachers Directory me save ho gaye!`);
  }
}

function onIssueStudentAutofill() {
  const q = document.getElementById('issueStuName').value.trim().toLowerCase();
  const fSess = document.getElementById('issueStuSession').value;
  const fCls = document.getElementById('issueStuClass').value;
  const fSec = document.getElementById('issueStuSection').value;
  const box = document.getElementById('issueStudentAutofill');

  const matches = sharedStudents.filter(s => {
    if (fSess !== 'ALL' && s.session && s.session !== fSess) return false;
    if (fCls !== 'ALL' && String(s.cls) !== fCls) return false;
    if (fSec !== 'ALL' && (s.section || '').toLowerCase() !== fSec.toLowerCase()) return false;
    if (q && !`${s.name} ${s.roll || ''} ${s.cls} ${s.section}`.toLowerCase().includes(q)) return false;
    return true;
  }).slice(0, 10);

  if (!matches.length) { box.classList.add('hidden'); return; }
  box.innerHTML = matches.map(s => `
    <div onmousedown="pickIssueStudent('${s.id}')" class="px-3 py-2 hover:bg-amber-500/15 cursor-pointer flex items-center justify-between gap-2 border-b border-slate-200/60 dark:border-slate-800 text-xs">
      <div class="font-bold truncate">🎓 ${escHtml(s.name)}</div>
      <span class="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[9px] font-bold shrink-0">${escHtml(s.session || '2026-27')} • ${escHtml(s.cls)}-${escHtml(s.section || 'A')} • Roll ${escHtml(s.roll || '-')}</span>
    </div>`).join('');
  box.classList.remove('hidden');
}

function pickIssueStudent(stuId) {
  const s = sharedStudents.find(x => String(x.id) === String(stuId));
  if (!s) return;
  document.getElementById('issueStuName').value = s.name;
  document.getElementById('issueStuRoll').value = s.roll || '';
  if (s.session) document.getElementById('issueStuSession').value = s.session;
  if (s.cls) {
    const clsSel = document.getElementById('issueStuClass');
    if ([...clsSel.options].some(o => o.value === String(s.cls))) clsSel.value = String(s.cls);
  }
  if (s.section) {
    const secSel = document.getElementById('issueStuSection');
    if ([...secSel.options].some(o => o.value === String(s.section))) secSel.value = String(s.section);
  }
  hideAutofill('issueStudentAutofill');
}

function quickSaveNewStudentFromIssue() {
  const nm = document.getElementById('issueStuName').value.trim();
  if (!nm) return alert('Pehle Student ka naam likhein!');
  const stu = {
    id: 'stu_' + Date.now(),
    name: nm,
    session: document.getElementById('issueStuSession').value === 'ALL' ? '2026-27' : document.getElementById('issueStuSession').value,
    cls: document.getElementById('issueStuClass').value === 'ALL' ? '11' : document.getElementById('issueStuClass').value,
    section: document.getElementById('issueStuSection').value === 'ALL' ? 'A' : document.getElementById('issueStuSection').value,
    roll: document.getElementById('issueStuRoll').value.trim() || '-'
  };
  sharedStudents.unshift(stu);
  saveSharedDirectory(true);
  alert(`✅ Student "${nm}" (${stu.session} • ${stu.cls}-${stu.section}) Shared Directory me save ho gaya!`);
}

function confirmIssueItem() {
  const id = Number(document.getElementById('issueItemId').value);
  const qty = Math.max(1, Number(document.getElementById('issueQty').value || 1));
  const retDate = document.getElementById('issueReturnDate').value;
  const i = inventory.find(x => x.id === id);
  if (!i) return;

  let borrower = '', meta = '';
  if (activeIssueRole === 'Teacher') {
    borrower = document.getElementById('issueTeacherInput').value.trim();
    if (!borrower) return alert('Teacher ka naam chunein ya likhein!');
    const foundT = sharedTeachers.find(t => t.name.toLowerCase() === borrower.toLowerCase());
    meta = foundT ? foundT.dept : 'Faculty';
  } else {
    borrower = document.getElementById('issueStuName').value.trim();
    if (!borrower) return alert('Student ka naam chunein ya likhein!');
    const sess = document.getElementById('issueStuSession').value;
    const cls = document.getElementById('issueStuClass').value;
    const sec = document.getElementById('issueStuSection').value;
    const roll = document.getElementById('issueStuRoll').value.trim();
    meta = [sess !== 'ALL' ? sess : '', cls !== 'ALL' ? `Class ${cls}${sec !== 'ALL' ? '-' + sec : ''}` : '', roll ? `Roll ${roll}` : ''].filter(Boolean).join(' • ');
  }

  i.issuedTo = borrower;
  i.issuedType = activeIssueRole;
  i.issuedMeta = meta;
  i.issuedQty = qty;
  i.issuedAt = getCompactTimestamp();
  i.returnDate = retDate;

  logActivity(`🤝 Issued #${i.sr} "${i.name}" (×${qty}) to ${activeIssueRole}: ${borrower}${meta ? ' [' + meta + ']' : ''}`);
  saveAll(); closeModal('issueModal'); renderActiveView();
}

// SMART RETURN (Return OK vs Return Damaged!)
function openReturnModal(id) {
  const i = inventory.find(x => x.id === id);
  if (!i) return;
  document.getElementById('returnItemId').value = id;
  document.getElementById('returnItemInfo').innerHTML = `
    <div class="font-bold text-sm">#${i.sr} ${escHtml(i.name)}</div>
    <div class="text-[10.5px] text-amber-600 dark:text-amber-300 font-semibold">Issued to: ${escHtml(i.issuedTo)} ${i.issuedMeta ? `(${escHtml(i.issuedMeta)})` : ''} • Qty: ${i.issuedQty || 1}</div>
  `;
  const dmgInp = document.getElementById('returnDmgQty');
  dmgInp.max = Math.max(1, i.issuedQty || 1);
  dmgInp.value = 1;
  document.getElementById('returnNote').value = '';
  setReturnCondition('OK');
  openModal('returnModal');
}

function setReturnCondition(cond) {
  activeReturnCondition = cond;
  document.getElementById('retBtnOk').className = cond === 'OK' ? 'py-2 rounded-xl bg-emerald-600 text-white font-bold shadow' : 'py-2 rounded-xl border border-emerald-400/50 text-emerald-600 font-bold';
  document.getElementById('retBtnDmg').className = cond === 'DAMAGED' ? 'py-2 rounded-xl bg-rose-600 text-white font-bold shadow' : 'py-2 rounded-xl border border-rose-400/50 text-rose-500 font-bold';
  document.getElementById('returnDmgQtyBox').classList.toggle('hidden', cond !== 'DAMAGED');
}

function confirmReturnItem() {
  const id = Number(document.getElementById('returnItemId').value);
  const i = inventory.find(x => x.id === id);
  if (!i) return;

  const prevBorrower = i.issuedTo;
  const prevQty = i.issuedQty || 1;
  if (activeReturnCondition === 'DAMAGED') {
    const dQty = Math.min(prevQty, Math.max(1, Number(document.getElementById('returnDmgQty').value || 1)));
    const note = document.getElementById('returnNote').value.trim();
    i.damagedQty = Math.min(Number(i.qty || 0), Number(i.damagedQty || 0) + dQty);
    i.workingQty = Math.max(0, Number(i.qty || 0) - i.damagedQty);
    const dmgText = `Damaged ×${dQty} by ${prevBorrower}${note ? ': ' + note : ''}`;
    i.remarks = i.remarks ? `${i.remarks} | ${dmgText}` : dmgText;
    logActivity(`⚠️ Returned DAMAGED (×${dQty}) #${i.sr} "${i.name}" from ${prevBorrower}`);
  } else {
    logActivity(`✅ Returned OK (×${prevQty}) #${i.sr} "${i.name}" from ${prevBorrower}`);
  }

  i.issuedTo = ''; i.issuedType = ''; i.issuedMeta = ''; i.issuedQty = 0; i.issuedAt = ''; i.returnDate = '';
  saveAll(); closeModal('returnModal'); renderActiveView();
}

// ================= 🎓 SHARED STUDENTS & TEACHERS DIRECTORY + SMART CLASS SYNC =================
function updateDirectoryBadges() {
  const d = document.getElementById('drawerStuCount');
  if (d) d.innerText = sharedStudents.length;
  const s = document.getElementById('dirStuCount');
  if (s) s.innerText = sharedStudents.length;
  const t = document.getElementById('dirTchCount');
  if (t) t.innerText = sharedTeachers.length;
}

function openDirectoryModal() {
  const cfg = getEffectiveCloudConfig();
  if (cfg.smartClassStudentsGasUrl) document.getElementById('smartClassSheetUrlInput').value = cfg.smartClassStudentsGasUrl;
  renderDirectoryLists();
  openModal('directoryModal');
}

function switchDirectoryTab(tab) {
  ['students', 'teachers', 'sync'].forEach(t => {
    document.getElementById('dirPane_' + t).classList.toggle('hidden', t !== tab);
    document.getElementById('dirTab_' + t).className = t === tab
      ? 'px-3 py-1.5 rounded-xl bg-indigo-600 text-white'
      : 'px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border';
  });
}

function renderDirectoryLists() {
  updateDirectoryBadges();
  const q = (document.getElementById('dirStuFilter')?.value || '').toLowerCase().trim();
  const stuFiltered = sharedStudents.filter(s => !q || `${s.name} ${s.cls} ${s.section} ${s.roll} ${s.session}`.toLowerCase().includes(q));
  const stuBox = document.getElementById('dirStudentsList');
  stuBox.innerHTML = !stuFiltered.length
    ? '<p class="text-center text-slate-400 py-6">Abhi koi student synced nahi hai — upar Add karein ya Smart Class Sync tab se Sheet/CSV import karein।</p>'
    : stuFiltered.slice(0, 120).map(s => `
      <div class="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 border">
        <div class="min-w-0">
          <div class="font-bold truncate">🎓 ${escHtml(s.name)}</div>
          <div class="text-[9.5px] text-amber-700 dark:text-amber-300 font-semibold">${escHtml(s.session || '2026-27')} • Class ${escHtml(s.cls)}-${escHtml(s.section || 'A')} • Roll ${escHtml(s.roll || '-')}</div>
        </div>
        <button onclick="deleteStudentFromDirectory('${s.id}')" class="text-rose-500 px-2 py-1 rounded hover:bg-rose-500/15 font-bold">×</button>
      </div>`).join('');

  const tchBox = document.getElementById('dirTeachersList');
  tchBox.innerHTML = sharedTeachers.map(t => `
    <div class="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 border">
      <div>
        <div class="font-bold">👨‍🏫 ${escHtml(t.name)}</div>
        <div class="text-[9.5px] text-indigo-600 dark:text-cyan-300">${escHtml(t.dept || 'Faculty')}</div>
      </div>
      <button onclick="deleteTeacherFromDirectory('${t.id}')" class="text-rose-500 px-2 py-1 rounded hover:bg-rose-500/15 font-bold">×</button>
    </div>`).join('');
}

function addStudentToDirectory(e) {
  e.preventDefault();
  sharedStudents.unshift({
    id: 'stu_' + Date.now(),
    name: document.getElementById('dirStuName').value.trim(),
    session: document.getElementById('dirStuSession').value.trim() || '2026-27',
    cls: document.getElementById('dirStuClass').value,
    section: document.getElementById('dirStuSec').value.trim() || 'A',
    roll: document.getElementById('dirStuRoll').value.trim() || '-'
  });
  document.getElementById('dirStuName').value = '';
  document.getElementById('dirStuRoll').value = '';
  saveSharedDirectory(true);
  renderDirectoryLists();
}

function deleteStudentFromDirectory(id) {
  sharedStudents = sharedStudents.filter(s => String(s.id) !== String(id));
  saveSharedDirectory(true); renderDirectoryLists();
}

function addTeacherToDirectory(e) {
  e.preventDefault();
  sharedTeachers.push({
    id: 't_' + Date.now(),
    name: document.getElementById('dirTchName').value.trim(),
    dept: document.getElementById('dirTchSubj').value.trim() || 'Faculty'
  });
  document.getElementById('dirTchName').value = '';
  document.getElementById('dirTchSubj').value = '';
  saveSharedDirectory(true); renderDirectoryLists();
}

function deleteTeacherFromDirectory(id) {
  sharedTeachers = sharedTeachers.filter(t => String(t.id) !== String(id));
  saveSharedDirectory(true); renderDirectoryLists();
}

async function syncStudentsFromSmartClassSheet() {
  const url = document.getElementById('smartClassSheetUrlInput').value.trim();
  if (!url) return alert('Pehle Smart Class Student Reader /exec URL paste karein!');
  const btn = document.getElementById('btnPullSmartClass');
  btn.disabled = true; btn.innerText = '⏳ Pulling Students from Google Sheet...';
  try {
    const res = await fetch(url);
    const data = await res.json();
    const list = Array.isArray(data) ? data : (data.students || []);
    if (!list.length) throw new Error('Sheet me koi student rows nahi mile.');
    sharedStudents = list.map((s, idx) => ({
      id: s.id || ('stu_gs_' + idx),
      name: String(s.name || '').trim(),
      session: String(s.session || '2026-27').trim(),
      cls: String(s.cls || s.class || '11').trim(),
      section: String(s.section || 'A').trim(),
      roll: String(s.roll || idx + 1).trim()
    })).filter(s => s.name);

    // Remember URL
    const saved = JSON.parse(localStorage.getItem(LS_CLOUD) || '{}');
    saved.smartClassGasUrl = url;
    localStorage.setItem(LS_CLOUD, JSON.stringify(saved));

    await saveSharedDirectory(true);
    renderDirectoryLists();
    logActivity(`🎓 Synced ${sharedStudents.length} students from Smart Class Sheet ➔ Firebase`);
    saveAll(false);
    alert(`✅ ${sharedStudents.length} students Smart Class Sheet se Firebase (school_shared/students) me sync ho gaye!`);
  } catch (err) {
    alert('❌ Sync failed: ' + err.message + '\nEnsure SmartClass_StudentReader.gs is deployed with "Who has access: Anyone".');
  } finally {
    btn.disabled = false; btn.innerText = '🔄 Sync Students from Smart Class Sheet ➔ Firebase';
  }
}

function importStudentsFile(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (ev) => {
    try {
      const txt = ev.target.result;
      let imported = [];
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(txt);
        const arr = Array.isArray(parsed) ? parsed : (parsed.students || []);
        imported = arr.map((s, idx) => ({
          id: s.id || ('stu_j_' + Date.now() + '_' + idx),
          name: String(s.name || s.studentName || '').trim(),
          session: String(s.session || '2026-27').trim(),
          cls: String(s.cls || s.class || '11').trim(),
          section: String(s.section || 'A').trim(),
          roll: String(s.roll || s.rollNo || idx + 1).trim()
        })).filter(x => x.name);
      } else {
        const lines = txt.split(/\r?\n/).filter(l => l.trim());
        const hdr = lines[0].split(',').map(h => h.replace(/^"|"$/g, '').trim().toLowerCase());
        const iName = hdr.findIndex(h => h.includes('name') && !h.includes('father') && !h.includes('mother'));
        const iSess = hdr.findIndex(h => h.includes('session') || h.includes('year'));
        const iCls = hdr.findIndex(h => h.includes('class') || h.includes('std'));
        const iSec = hdr.findIndex(h => h.includes('sec'));
        const iRoll = hdr.findIndex(h => h.includes('roll'));
        if (iName === -1) throw new Error('CSV header me "Name" column hona chahiye.');
        for (let r = 1; r < lines.length; r++) {
          const cols = lines[r].split(',').map(c => c.replace(/^"|"$/g, '').trim());
          if (!cols[iName]) continue;
          imported.push({
            id: 'stu_csv_' + Date.now() + '_' + r,
            name: cols[iName],
            session: iSess > -1 && cols[iSess] ? cols[iSess] : '2026-27',
            cls: iCls > -1 && cols[iCls] ? cols[iCls] : '11',
            section: iSec > -1 && cols[iSec] ? cols[iSec] : 'A',
            roll: iRoll > -1 && cols[iRoll] ? cols[iRoll] : String(r)
          });
        }
      }
      if (!imported.length) throw new Error('File me valid students nahi mile.');
      sharedStudents = imported;
      await saveSharedDirectory(true);
      renderDirectoryLists();
      logActivity(`📥 Imported ${imported.length} students into Shared Directory`);
      saveAll(false);
      alert(`✅ ${imported.length} students successfully import aur Firebase par sync ho gaye!`);
    } catch (err) { alert('❌ Import Error: ' + err.message); }
  };
  reader.readAsText(file);
  e.target.value = '';
}

// ================= SETTINGS MASTER LISTS DRAFT + AUTO-CASCADE RENAME + SAVE GUARD =================
function openSettingsModal() {
  masterDraft = JSON.parse(JSON.stringify(masterLists));
  masterDraftDirty = false;
  pendingMasterRenames = [];
  updateMasterDraftUI();
  renderSettingChips();
  updateLastBackupUI();

  const logBox = document.getElementById('activityLogBox');
  logBox.innerHTML = activityLogs.length
    ? activityLogs.map(l => `<div class="border-l-2 border-cyan-500 pl-2"><div class="text-[9px] text-slate-400 font-mono font-bold">${l.time}</div><div>${escHtml(l.msg)}</div></div>`).join('')
    : '<p class="text-slate-400 italic">No recent activity.</p>';
  openModal('settingsModal');
}

function updateMasterDraftUI() {
  document.getElementById('masterDraftBanner')?.classList.toggle('hidden', !masterDraftDirty);
  document.getElementById('settingsTopSaveBtn')?.classList.toggle('hidden', !masterDraftDirty);
}

function renderSettingChips() {
  const src = masterDraft || masterLists;
  const makeChips = (key, elId) => {
    const el = document.getElementById(elId);
    if (!el) return;
    el.innerHTML = src[key].map(val => {
      const safe = val.replace(/'/g, "\\'");
      return `
        <span class="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-2 py-0.5 rounded-full text-[10px] inline-flex items-center gap-1.5 shadow-xs">
          <span>${escHtml(val)}</span>
          <button type="button" onclick="renameMasterDraftItem('${key}','${safe}')" class="text-amber-500 hover:text-amber-400 font-bold" title="Rename">✏️</button>
          <button type="button" onclick="removeMasterDraftItem('${key}','${safe}')" class="text-rose-500 hover:text-rose-400 font-bold" title="Delete">×</button>
        </span>`;
    }).join('');
  };
  makeChips('labs', 'chipLabs');
  makeChips('godrejs', 'chipGodrejs');
  makeChips('partitions', 'chipPartitions');
  makeChips('experiments', 'chipExperiments');
}

function addMasterDraftItem(key, inputId) {
  const val = document.getElementById(inputId).value.trim();
  if (!val || masterDraft[key].includes(val)) return;
  masterDraft[key].push(val);
  document.getElementById(inputId).value = '';
  masterDraftDirty = true;
  updateMasterDraftUI();
  renderSettingChips();
}

function renameMasterDraftItem(key, oldVal) {
  const newVal = prompt(`"${oldVal}" ko naya naam dein:`, oldVal);
  if (!newVal || !newVal.trim() || newVal.trim() === oldVal) return;
  const clean = newVal.trim();
  if (masterDraft[key].includes(clean)) return alert('Yeh naam pehle se list me hai.');
  const idx = masterDraft[key].indexOf(oldVal);
  if (idx > -1) {
    masterDraft[key][idx] = clean;
    pendingMasterRenames.push({ key, oldVal, newVal: clean });
    masterDraftDirty = true;
    updateMasterDraftUI();
    renderSettingChips();
  }
}

function removeMasterDraftItem(key, val) {
  if (!confirm(`"${val}" ko draft list se hatayein? (Final delete Save dabane par hoga)`)) return;
  masterDraft[key] = masterDraft[key].filter(x => x !== val);
  masterDraftDirty = true;
  updateMasterDraftUI();
  renderSettingChips();
}

function saveMasterListDraft() {
  if (!masterDraftDirty) { closeModal('settingsModal'); return; }
  masterLists = JSON.parse(JSON.stringify(masterDraft));
  const fieldMap = { labs: 'lab', godrejs: 'godrej', partitions: 'partition', experiments: 'experimentKit' };
  let cascadedCount = 0;

  pendingMasterRenames.forEach(r => {
    const prop = fieldMap[r.key];
    if (!prop) return;
    inventory.forEach(item => {
      if (item[prop] === r.oldVal) { item[prop] = r.newVal; cascadedCount++; }
    });
    logActivity(`✏️ Renamed ${prop}: "${r.oldVal}" ➔ "${r.newVal}"`);
  });

  masterDraftDirty = false;
  pendingMasterRenames = [];
  updateMasterDraftUI();
  saveAll();
  populateAllDropdowns();
  renderActiveView();
  alert(`✅ Master Lists saved!${cascadedCount ? `\n🔄 ${cascadedCount} inventory items automatically updated!` : ''}`);
}

function discardMasterListDraft() {
  masterDraft = JSON.parse(JSON.stringify(masterLists));
  masterDraftDirty = false;
  pendingMasterRenames = [];
  updateMasterDraftUI();
  renderSettingChips();
}

function attemptCloseSettingsModal() {
  if (masterDraftDirty) {
    if (confirm('⚠️ Master Lists me unsaved changes hain!\n\nOK = Save karke band karein\nCancel = Bina save kiye wapas rukें')) {
      saveMasterListDraft();
    } else if (!confirm('Kya aap bina save kiye saare changes Discard karna chahte hain?')) {
      return false;
    } else {
      discardMasterListDraft();
    }
  }
  closeModal('settingsModal');
  return true;
}

// ================= UPGRADED TRANSFER MODAL (CHECKED / FILTERED / ENTIRE RACK) =================
function openBulkTransferModal(presetScope = '', presetSourceGodrej = '') {
  if (currentUserRole === 'viewer') return;
  const checked = getCheckedIds().length;
  const { filtered } = getFilteredItems();
  document.getElementById('trCheckedCount').innerText = checked;
  document.getElementById('trFilteredCount').innerText = filtered.length;

  const scopeEl = document.getElementById('trScope');
  if (presetScope) scopeEl.value = presetScope;
  else scopeEl.value = checked > 0 ? 'CHECKED' : 'FILTERED';

  if (presetSourceGodrej) document.getElementById('trSourceGodrej').value = presetSourceGodrej;
  onTransferScopeChange();
  openModal('transferModal');
}

function onTransferScopeChange() {
  const scope = document.getElementById('trScope').value;
  document.getElementById('trSourceRackBox').classList.toggle('hidden', scope !== 'BY_GODREJ');
}

function executeTransfer() {
  const scope = document.getElementById('trScope').value;
  const checkedIds = getCheckedIds();
  const filteredIds = getFilteredItems().filtered.map(x => x.id);
  const srcGodrej = document.getElementById('trSourceGodrej').value;
  const srcCls = document.getElementById('trSourceClass').value;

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
    else if (scope === 'FILTERED' && filteredIds.includes(i.id)) hit = true;
    else if (scope === 'BY_GODREJ' && i.godrej === srcGodrej && (srcCls === 'ALL' || i.classGroup === srcCls)) hit = true;
    else if (scope === 'ALL_9_10' && i.classGroup === '9-10') hit = true;
    else if (scope === 'ALL_CHEM' && i.classGroup === '11-12' && i.subject === 'Chemistry') hit = true;
    else if (scope === 'ALL_BIO' && i.classGroup === '11-12' && i.subject === 'Biology') hit = true;

    if (hit) {
      i.lab = tLab; i.godrej = tGod; i.partition = tPart; i.transferStatus = tStat;
      if (alsoVer) { i.verified = true; if (!i.verifiedAt) i.verifiedAt = ts; }
      count++;
    }
  });
  logActivity(`🚚 Shifted ${count} item(s) ➔ ${tLab} / ${tGod} (${tPart})`);
  clearSelection(); saveAll(); closeModal('transferModal'); renderActiveView();
  alert(`✅ ${count} items successfully shifted to "${tGod}"!`);
}

// ================= CLOUDINARY UPLOAD + SMART PHOTO STUDIO =================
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
          canvas.toBlob(blob => resolve({ blob, dataUrl, kb: Math.round((dataUrl.length * 0.75) / 1024), ext: 'png' }), 'image/png');
          return;
        }
        let q = 0.8, dataUrl = canvas.toDataURL('image/jpeg', q);
        while ((dataUrl.length * 0.75) / 1024 > 70 && q > 0.2) { q -= 0.08; dataUrl = canvas.toDataURL('image/jpeg', q); }
        canvas.toBlob(blob => resolve({ blob, dataUrl, kb: Math.round((dataUrl.length * 0.75) / 1024), ext: 'jpg' }), 'image/jpeg', q);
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
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudinary.cloudName}/image/upload`, { method: 'POST', body: fd });
    if (!res.ok) throw new Error('Cloudinary error ' + res.status);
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
  if (badgeEl) badgeEl.innerText = '⏳ Uploading...';
  try {
    const comp = await compressImageBlob(file, false);
    const res = await uploadBlobToCloudinary(comp.blob, comp.dataUrl, comp.kb, 'jpg');
    if (mode === 'qa') qaTempPhoto = res.url;
    else { currentPhotoUrl = res.url; markFormDirty(); }
    if (boxEl) boxEl.innerHTML = `<img src="${res.url}" class="w-full h-full object-cover">`;
    if (badgeEl) badgeEl.innerText = res.isCloud ? `☁️ Cloudinary (${res.kb} KB)` : `📱 Local (${res.kb} KB)`;
  } catch (err) { if (badgeEl) badgeEl.innerText = '❌ ' + err.message; }
  e.target.value = '';
}

function openPhotoStudio(mode = 'item') {
  studioTargetMode = mode; studioRawImg = null; studioRawBlob = null; studioAiCutoutImg = null; studioMode = 'original'; studioBgColor = '#ffffff';
  document.getElementById('studioStatusMsg').innerText = '';
  const cvs = document.getElementById('studioCanvas');
  cvs.getContext('2d').clearRect(0, 0, cvs.width, cvs.height);
  document.getElementById('studioEmptyHint').classList.remove('hidden');
  const existingUrl = mode === 'qa' ? qaTempPhoto : currentPhotoUrl;
  if (existingUrl) {
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => { studioRawImg = img; document.getElementById('studioEmptyHint').classList.add('hidden'); renderStudioOutput(); };
    img.src = existingUrl;
  }
  openModal('photoStudioModal');
}

function loadStudioSourceFile(e) {
  const file = e.target.files[0]; if (!file) return;
  studioRawBlob = file; studioAiCutoutImg = null;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      studioRawImg = img; studioMode = 'smart';
      document.getElementById('studioEmptyHint').classList.add('hidden');
      renderStudioOutput();
      document.getElementById('studioStatusMsg').innerText = '✨ Smart Cutout applied!';
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file); e.target.value = '';
}

function setStudioBg(color) { studioBgColor = color; renderStudioOutput(); }

async function applyStudioCutout(mode) {
  if (!studioRawImg) return alert('Pehle photo select karein!');
  const statusEl = document.getElementById('studioStatusMsg');
  if (mode === 'removebg') {
    const cfg = getEffectiveCloudConfig();
    if (!cfg.removeBgApiKey) {
      alert('Cloud Settings me Remove.bg API key dalein (50 HD/month free). Abhi Free Smart Cutout chal raha hai!');
      studioMode = 'smart'; renderStudioOutput(); return;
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
      const fd = new FormData(); fd.append('image_file', uploadBlob); fd.append('size', 'auto');
      const res = await fetch('https://api.remove.bg/v1.0/removebg', { method: 'POST', headers: { 'X-Api-Key': cfg.removeBgApiKey }, body: fd });
      if (!res.ok) throw new Error('Error ' + res.status);
      const cutImg = new Image();
      cutImg.onload = () => { studioAiCutoutImg = cutImg; studioMode = 'removebg'; renderStudioOutput(); statusEl.innerText = '✅ HD Cutout Ready!'; };
      cutImg.src = URL.createObjectURL(await res.blob());
    } catch (err) { statusEl.innerText = '⚠️ Fallback to Free Cutout.'; studioMode = 'smart'; renderStudioOutput(); }
    return;
  }
  studioMode = mode; renderStudioOutput();
}

function renderStudioOutput() {
  if (!studioRawImg) return;
  const cvs = document.getElementById('studioCanvas');
  const ctx = cvs.getContext('2d', { willReadFrequently: true });
  const maxDim = 680;
  let w = studioRawImg.width, h = studioRawImg.height;
  if (w > h && w > maxDim) { h = Math.round(h * maxDim / w); w = maxDim; }
  else if (h > maxDim) { w = Math.round(w * maxDim / h); h = maxDim; }
  cvs.width = w; cvs.height = h; ctx.clearRect(0, 0, w, h);

  const fg = document.createElement('canvas'); fg.width = w; fg.height = h;
  const fctx = fg.getContext('2d', { willReadFrequently: true });
  if (studioMode === 'removebg' && studioAiCutoutImg) fctx.drawImage(studioAiCutoutImg, 0, 0, w, h);
  else {
    fctx.drawImage(studioRawImg, 0, 0, w, h);
    if (studioMode === 'smart') {
      const tol = Number(document.getElementById('studioTolerance').value || 42);
      document.getElementById('studioTolVal').innerText = tol;
      smartFloodRemoveBackground(fctx, w, h, tol);
    }
  }
  if (studioBgColor !== 'transparent') { ctx.fillStyle = studioBgColor; ctx.fillRect(0, 0, w, h); }
  ctx.drawImage(fg, 0, 0);
}

function smartFloodRemoveBackground(ctx, w, h, tolerance) {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const visited = new Uint8Array(w * h);
  const samples = [0, (w - 1) * 4, ((h - 1) * w) * 4, ((h - 1) * w + (w - 1)) * 4, Math.floor(w / 2) * 4];
  const seeds = samples.map(idx => [d[idx], d[idx + 1], d[idx + 2]]);
  const tolSq = tolerance * tolerance * 3;
  const featherSq = (tolerance + 16) * (tolerance + 16) * 3;

  const isBg = (r, g, b) => {
    for (let s = 0; s < seeds.length; s++) {
      const dr = r - seeds[s][0], dg = g - seeds[s][1], db = b - seeds[s][2];
      const dist = dr * dr + dg * dg + db * db;
      if (dist <= tolSq) return 2;
      if (dist <= featherSq) return 1;
    }
    return 0;
  };
  const stack = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + (w - 1));
  while (stack.length > 0) {
    const pos = stack.pop();
    if (visited[pos]) continue;
    visited[pos] = 1;
    const p4 = pos * 4, match = isBg(d[p4], d[p4 + 1], d[p4 + 2]);
    if (match === 0) continue;
    if (match === 2) {
      d[p4 + 3] = 0;
      const x = pos % w, y = (pos / w) | 0;
      if (x > 0 && !visited[pos - 1]) stack.push(pos - 1);
      if (x < w - 1 && !visited[pos + 1]) stack.push(pos + 1);
      if (y > 0 && !visited[pos - w]) stack.push(pos - w);
      if (y < h - 1 && !visited[pos + w]) stack.push(pos + w);
    } else d[p4 + 3] = Math.min(d[p4 + 3], 95);
  }
  ctx.putImageData(imgData, 0, 0);
}

async function saveStudioPhotoToCloudinary() {
  if (!studioRawImg) return alert('Pehle photo select karein!');
  const btn = document.getElementById('studioSaveBtn');
  const statusEl = document.getElementById('studioStatusMsg');
  btn.disabled = true; statusEl.innerText = '☁️ Uploading...';
  try {
    const cvs = document.getElementById('studioCanvas');
    const isPng = studioBgColor === 'transparent';
    const mime = isPng ? 'image/png' : 'image/jpeg', ext = isPng ? 'png' : 'jpg';
    const dataUrl = cvs.toDataURL(mime, 0.85);
    const kb = Math.round((dataUrl.length * 0.75) / 1024);
    const blob = await new Promise(r => cvs.toBlob(r, mime, 0.85));
    const res = await uploadBlobToCloudinary(blob, dataUrl, kb, ext);
    if (studioTargetMode === 'qa') {
      qaTempPhoto = res.url;
      const b = document.getElementById('qaPhotoPreview'); if (b) b.innerHTML = `<img src="${res.url}" class="w-full h-full object-cover">`;
      const t = document.getElementById('qaPhotoBadge'); if (t) t.innerText = `☁️ Studio (${kb} KB)`;
    } else {
      currentPhotoUrl = res.url; markFormDirty();
      document.getElementById('photoPreviewBox').innerHTML = `<img src="${res.url}" class="w-full h-full object-cover">`;
      document.getElementById('photoSizeBadge').innerText = `☁️ Studio (${kb} KB)`;
    }
    closeModal('photoStudioModal');
  } catch (err) { statusEl.innerText = '❌ ' + err.message; }
  finally { btn.disabled = false; }
}

// ================= QUICK ARRANGE, GALLERY, PRINT STUDIO =================
let qaQueue = [], qaIndex = 0, qaTempPhoto = '';

function openQuickArrangeModal() {
  if (currentUserRole === 'viewer') return;
  document.getElementById('qaSearchInput').value = '';
  loadQuickArrangeQueue();
  openModal('quickArrangeModal');
}

function loadQuickArrangeQueue() {
  const mode = document.getElementById('qaClassFilter').value;
  const q = (document.getElementById('qaSearchInput')?.value || '').toLowerCase().trim();
  qaQueue = inventory.filter(i => {
    if (isSafeMode && i.isPrivate) return false;
    if (mode === '11-12_Physics' && !(i.classGroup === '11-12' && i.subject === 'Physics')) return false;
    if (mode === '11-12_Chemistry' && !(i.classGroup === '11-12' && i.subject === 'Chemistry')) return false;
    if (mode === '11-12_Biology' && !(i.classGroup === '11-12' && i.subject === 'Biology')) return false;
    if (mode === '9-10_ALL' && i.classGroup !== '9-10') return false;
    if (i.godrej !== 'Unpacked / In Carton Box' && i.partition !== 'Not Assigned Yet') return false;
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
  box.innerHTML = qaQueue.slice(0, 25).map((item, idx) => `
    <button onclick="selectQuickArrangeIdx(${idx})" class="shrink-0 px-2.5 py-1 rounded-full font-bold border transition ${idx === qaIndex ? 'bg-orange-600 text-white border-orange-500 shadow' : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'}">
      #${item.sr} ${escHtml(item.name.slice(0, 18))}${item.name.length > 18 ? '…' : ''}
    </button>`).join('');
}

function selectQuickArrangeIdx(idx) { qaIndex = idx; renderQuickPickChips(); renderQuickArrangeCard(); }

function renderQuickArrangeCard() {
  const body = document.getElementById('qaBody');
  const footer = document.getElementById('qaFooter');
  document.getElementById('qaCounterText').innerText = `${qaQueue.length} unpacked items matched`;
  if (!qaQueue.length) {
    body.innerHTML = `<div class="py-10 text-center space-y-2"><div class="text-3xl">🎉</div><div class="font-bold text-emerald-500 text-sm">Sabhi unpacked items arrange ho chuke hain!</div></div>`;
    footer.classList.add('hidden'); return;
  }
  footer.classList.remove('hidden');
  const i = qaQueue[qaIndex];
  qaTempPhoto = i.photo || '';
  const opts = (arr, cur) => arr.map(v => `<option value="${escHtml(v)}" ${v === cur ? 'selected' : ''}>${escHtml(v)}</option>`).join('');
  const defGodrej = i.godrej === 'Unpacked / In Carton Box' ? (i.classGroup === '9-10' ? '9-10 Transfer Box' : 'Godrej No. 1') : i.godrej;
  const defPart = i.partition === 'Not Assigned Yet' ? 'Partition A - Top Shelf' : i.partition;

  body.innerHTML = `
    <div class="bg-slate-100 dark:bg-slate-800/80 p-3 rounded-2xl border flex gap-3 items-center">
      <div id="qaPhotoPreview" class="w-16 h-16 rounded-xl bg-slate-200 dark:bg-slate-700 border border-cyan-400/40 flex items-center justify-center overflow-hidden shrink-0">
        ${i.photo ? `<img src="${i.photo}" class="w-full h-full object-cover">` : '<i class="fa-solid fa-camera text-slate-400"></i>'}
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-1.5 flex-wrap"><span class="font-mono text-[10px] font-bold text-cyan-600 dark:text-cyan-400">#${i.sr} • Qty ${i.qty}</span>${subjectTagBadge(i.classGroup, i.subject)}</div>
        <div class="font-extrabold text-sm leading-tight mt-0.5">${escHtml(i.name)}</div>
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
      <div><label class="font-bold block mb-0.5">2. Godrej / Table / Rack</label><select id="qaGodrej" class="w-full p-2 border rounded-xl bg-slate-50 dark:bg-slate-800 font-semibold">${opts(masterLists.godrejs, defGodrej)}</select></div>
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
    </div>`;
}

function skipQuickArrange() { if (!qaQueue.length) return; qaIndex = (qaIndex + 1) % qaQueue.length; renderQuickPickChips(); renderQuickArrangeCard(); }

function saveAndNextQuickArrange() {
  const i = qaQueue[qaIndex]; if (!i) return;
  i.lab = document.getElementById('qaLab').value;
  i.godrej = document.getElementById('qaGodrej').value;
  i.partition = document.getElementById('qaPart').value;
  i.transferStatus = document.getElementById('qaStatus').value;
  i.experimentKit = document.getElementById('qaExp').value;
  i.verified = true; i.verifiedAt = getCompactTimestamp();
  if (qaTempPhoto) i.photo = qaTempPhoto;
  logActivity(`⚡ Quick Arranged: #${i.sr} "${i.name}" ➔ ${i.godrej}`);
  saveAll(); renderActiveView(); loadQuickArrangeQueue();
}

function openGalleryModal() { renderGalleryGrid(); openModal('galleryModal'); }
function setGalleryCols(n) {
  galleryCols = n;
  [2, 3, 4, 5].forEach(k => { const b = document.getElementById('galBtn' + k); if (b) b.className = k === n ? 'px-2 py-1 rounded bg-teal-600 text-white' : 'px-2 py-1 rounded text-slate-300'; });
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
  if (!list.length) { box.innerHTML = `<div class="py-14 text-center text-slate-400 text-xs">Koi photo nahi mili।</div>`; return; }
  const gridClass = galleryCols === 2 ? 'grid-cols-2' : galleryCols === 3 ? 'grid-cols-3' : galleryCols === 4 ? 'grid-cols-4' : 'grid-cols-5';
  const compactText = galleryCols >= 4 ? 'text-[9px]' : 'text-[10.5px]';
  box.innerHTML = `<div class="grid ${gridClass} gap-2 sm:gap-3">` + list.map(i => `
    <div onclick="${i.photo ? `openLightbox(${i.id})` : `openItemModal(${i.id})`}" class="neon-card ${subjectClass(i.subject)} rounded-xl overflow-hidden cursor-pointer flex flex-col">
      <div class="aspect-square bg-slate-900/60 relative overflow-hidden flex items-center justify-center">
        ${i.photo ? `<img src="${i.photo}" loading="lazy" class="w-full h-full object-cover">` : `<div class="text-slate-400 flex flex-col items-center"><i class="fa-solid fa-camera text-lg opacity-50"></i><span class="text-[8px] mt-0.5">Add Photo</span></div>`}
        <span class="absolute top-1 left-1 bg-slate-950/80 text-cyan-300 text-[8px] font-mono font-bold px-1.5 py-0.5 rounded">#${i.sr}</span>
        <span class="absolute top-1 right-1 bg-indigo-600/90 text-white text-[7.5px] font-bold px-1 py-0.5 rounded">${shortSubj(i.subject)}</span>
      </div>
      <div class="p-1.5 leading-tight"><div class="font-bold ${compactText} truncate">${escHtml(i.name)}</div><div class="text-[8.5px] text-slate-400 truncate mt-0.5">${escHtml(i.godrej)}</div></div>
    </div>`).join('') + `</div>`;
}

function openLightbox(id) {
  const i = inventory.find(x => x.id === id); if (!i) return;
  const canEdit = currentUserRole === 'admin' || currentUserRole === 'technician';
  document.getElementById('lbTitle').innerText = `#${i.sr} ${i.name} (${i.classGroup} • ${shortSubj(i.subject)})`;
  document.getElementById('lbImage').src = i.photo || '';
  document.getElementById('lbDetails').innerHTML = `
    <div class="flex flex-wrap justify-between gap-2">
      <div><strong>Location:</strong> ${escHtml(i.lab)} ➔ ${escHtml(i.godrej)} (${escHtml(i.partition)})</div>
      <div><strong>Qty:</strong> ${i.qty} (${i.workingQty} OK / ${i.damagedQty} Dmg)</div>
    </div>
    <div class="flex flex-wrap gap-1.5 pt-1">
      ${canEdit ? `<button onclick="closeModal('lightboxModal');toggleVerifySingle(${i.id});renderGalleryGrid();" class="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">${i.verified ? '✅ Verified' : 'Verify Now'}</button>
      <button onclick="closeModal('lightboxModal');openItemModal(${i.id});" class="flex-1 py-1.5 rounded-lg bg-indigo-600 text-white font-bold">✏️ Edit</button>` : ''}
      ${i.photo && i.photo.startsWith('http') ? `<a href="${i.photo}" target="_blank" class="py-1.5 px-3 rounded-lg bg-cyan-600 text-white font-bold">🔗 Open</a>` : ''}
    </div>`;
  openModal('lightboxModal');
}

// ================= PRINT STUDIO (INCLUDES PENDING DUES REGISTER + 3 FORMATS) =================
function switchPrintTab(tabId) {
  document.querySelectorAll('.ptab-pane').forEach(p => p.classList.add('hidden'));
  document.getElementById(tabId).classList.remove('hidden');
  document.querySelectorAll('.ptab-btn').forEach(b => {
    b.className = b.id === 'btn_' + tabId ? 'ptab-btn bg-indigo-600 text-white px-2.5 py-1 rounded-lg' : 'ptab-btn bg-white dark:bg-slate-800 px-2.5 py-1 rounded-lg border';
  });
  document.getElementById('printOptionsDrawer').classList.remove('hidden');
  document.getElementById('toggleDrawerBtn').innerText = '▲ Hide';
}
function togglePrintDrawer() {
  const hidden = document.getElementById('printOptionsDrawer').classList.toggle('hidden');
  document.getElementById('toggleDrawerBtn').innerText = hidden ? '▼ Options' : '▲ Hide';
}
function togglePrintColorMode() {
  isColorPrint = !isColorPrint;
  const btn = document.getElementById('btnColorToggle');
  btn.className = isColorPrint ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 text-white font-bold px-2.5 py-1 rounded-lg text-[11px] shadow' : 'bg-slate-200 text-slate-900 font-bold px-2.5 py-1 rounded-lg text-[11px] shadow';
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
  wrap.style.width = paperPx + 'px';
  wrap.style.transform = isPreviewFitScreen ? `scale(${Math.min(1, Math.max(280, vp.clientWidth - 20) / paperPx)})` : 'none';
  wrap.style.transformOrigin = 'top left';
}
window.addEventListener('resize', () => { if (!document.getElementById('printModal').classList.contains('hidden')) applyPreviewScale(); });

function applyHandoverPreset(type) {
  document.getElementById('pStatusMode').value = 'ALL';
  document.getElementById('pLayoutFormat').value = 'TABLE';
  if (type === 'PHY') { document.getElementById('pClassMode').value = 'ONLY_11_12'; document.getElementById('fltSubject').value = 'Physics'; document.getElementById('chkFinalReceiver').checked = false; }
  else if (type === 'CHEM') { document.getElementById('pClassMode').value = 'ONLY_11_12'; document.getElementById('fltSubject').value = 'Chemistry'; document.getElementById('chkFinalReceiver').checked = true; }
  else if (type === 'BIO') { document.getElementById('pClassMode').value = 'ONLY_11_12'; document.getElementById('fltSubject').value = 'Biology'; document.getElementById('chkFinalReceiver').checked = true; }
  else if (type === 'ISM910') { document.getElementById('pClassMode').value = 'ONLY_9_10'; document.getElementById('fltSubject').value = 'ALL'; document.getElementById('chkFinalReceiver').checked = true; }
  else if (type === 'DUES') {
    document.getElementById('pClassMode').value = 'CURRENT';
    document.getElementById('pStatusMode').value = 'ISSUED_ONLY';
    document.getElementById('pLayoutFormat').value = 'DUES_REGISTER';
    document.getElementById('printTitleSelect').value = 'SCIENCE LAB PENDING ISSUED ITEMS & NO-DUES REGISTER';
  } else {
    document.getElementById('pClassMode').value = 'CURRENT'; document.getElementById('fltSubject').value = 'ALL'; document.getElementById('chkFinalReceiver').checked = false;
    document.getElementById('printTitleSelect').value = 'SCIENCE LAB INVENTORY & STOCK VERIFICATION REGISTER';
  }
  renderActiveView(); updateLivePrintPreview();
}

function handlePrintPrivateToggle(cb) {
  if (cb.checked) {
    if (prompt('Admin PIN dalein:') !== SECRET_PIN) { cb.checked = false; printPrivateUnlocked = false; return alert('❌ Galat PIN!'); }
    printPrivateUnlocked = true;
  } else printPrivateUnlocked = false;
  updateLivePrintPreview();
}

function openPrintCustomizer() {
  const privCb = document.getElementById('chkPrintPrivate'); if (privCb) privCb.checked = false;
  printPrivateUnlocked = false;
  if (window.innerWidth < 640) { document.getElementById('printOptionsDrawer').classList.add('hidden'); document.getElementById('toggleDrawerBtn').innerText = '▼ Options'; }
  openModal('printModal'); updateLivePrintPreview(); setTimeout(applyPreviewScale, 60);
}

function getPrintFilteredDataset() {
  const includePriv = document.getElementById('chkPrintPrivate')?.checked && printPrivateUnlocked;
  const classMode = document.getElementById('pClassMode')?.value || 'CURRENT';
  const statusMode = document.getElementById('pStatusMode')?.value || 'ALL';
  const fSub = document.getElementById('fltSubject').value;
  let base = classMode === 'CURRENT'
    ? (includePriv ? getFilteredItems().filtered : getFilteredItems().filtered.filter(i => !i.isPrivate))
    : inventory.filter(i => {
        if (!includePriv && i.isPrivate) return false;
        if (classMode === 'ONLY_11_12' && i.classGroup !== '11-12') return false;
        if (classMode === 'ONLY_9_10' && i.classGroup !== '9-10') return false;
        if (classMode === 'ONLY_11_12' && fSub !== 'ALL' && i.subject !== fSub) return false;
        return true;
      });

  const layoutFmt = document.getElementById('pLayoutFormat')?.value || 'TABLE';
  base = base.filter(i => {
    if (layoutFmt === 'DUES_REGISTER' && !i.issuedTo) return false;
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
  base.sort((a, b) => sortMode === 'name_asc' ? a.name.localeCompare(b.name, 'en') : sortMode === 'name_desc' ? b.name.localeCompare(a.name, 'en') : sortMode === 'qty_desc' ? Number(b.qty||0) - Number(a.qty||0) : (a.classGroup === b.classGroup ? a.sr - b.sr : a.classGroup.localeCompare(b.classGroup)));
  return base;
}

function buildContinuousSectionHtml(items, sectionSubTitle, cfg, secMeta, isSecondSection = false) {
  if (!items.length) return `<div class="p-6 text-center italic bg-white rounded border text-black">Is section me koi item nahi hai।</div>`;
  const lineGapCss = cfg.headerGap === 'ultratight' ? '1.08' : cfg.headerGap === 'tight' ? '1.22' : '1.4';
  const themeClass = isColorPrint ? 'theme-color' : 'theme-bw';
  const school = (window.LABTRACK_CONFIG && window.LABTRACK_CONFIG.school) || { name: 'Mano Baijnath +2 High School, Kulharia', shortName: 'Mano Baijnath +2 H.S. Kulharia', district: 'Dist: Bhojpur (Bihar)', udise: '10290404007', hm: 'Sri Manoj Kumar Mishra' };

  let bodyHtml = '';
  if (cfg.layoutFormat === 'DUES_REGISTER') {
    const duesRows = items.map((i, idx) => `
      <tr>
        <td style="width:28px;text-align:center;font-weight:bold;">${idx + 1}</td>
        <td style="width:40px;text-align:center;font-family:monospace;">#${i.sr}</td>
        <td><strong>${escHtml(i.name)}</strong><div style="font-size:7.5px;opacity:.75;">${i.classGroup} • ${shortSubj(i.subject)} • ${escHtml(i.godrej)}</div></td>
        <td style="width:36px;text-align:center;font-weight:bold;">${i.issuedQty || 1}</td>
        <td><strong>${escHtml(i.issuedType || 'Borrower')}:</strong> ${escHtml(i.issuedTo)}<div style="font-size:7.5px;">${escHtml(i.issuedMeta || '')}</div></td>
        <td style="width:80px;text-align:center;font-family:monospace;">${escHtml(i.issuedAt || '')}</td>
        <td style="width:74px;text-align:center;font-family:monospace;">${escHtml(i.returnDate || '')}</td>
        <td style="width:70px;"></td>
      </tr>`).join('');
    bodyHtml = `
      <table class="print-doc-table">
        <thead><tr class="uppercase"><th>#</th><th>Sr</th><th>Equipment Name</th><th>Qty</th><th>Issued To (Teacher / Student Details)</th><th>Issued On</th><th>Due Date</th><th>Sign</th></tr></thead>
        <tbody>${duesRows}</tbody>
      </table>`;
  } else if (cfg.layoutFormat === 'PHOTO_CARDS') {
    bodyHtml = `<div class="print-photo-grid">` + items.map(i => `
      <div class="print-photo-card">
        ${i.photo ? `<img src="${i.photo}" alt="">` : `<div style="width:68px;height:68px;border:1px dashed #94a3b8;border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:8px;color:#64748b;flex-shrink:0;">No Photo</div>`}
        <div style="flex:1;min-width:0;line-height:1.25;">
          <div style="font-size:8.5px;color:#1e40af;font-weight:700;">#${i.sr} • Class ${i.classGroup} • ${shortSubj(i.subject)} ${i.verified ? '✅' : ''}</div>
          <div style="font-size:10px;font-weight:800;color:#0f172a;">${escHtml(i.name)}</div>
          <div style="font-size:8.5px;margin-top:2px;"><strong>Qty:</strong> ${i.qty} (OK: ${i.workingQty}${Number(i.damagedQty)>0?`, Dmg: ${i.damagedQty}`:''})</div>
          <div style="font-size:8px;color:#334155;">📍 ${escHtml(i.lab)} • ${escHtml(i.godrej)} (${escHtml(i.partition)})</div>
        </div>
      </div>`).join('') + `</div>`;
  } else {
    const showPhotoCol = cfg.layoutFormat === 'PHOTO_TABLE';
    const rowsHtml = items.map(i => {
      const dispStatus = normalizeLabStatus(i.transferStatus, i.classGroup);
      return `
        <tr>
          <td class="font-mono font-bold" style="width:28px;text-align:${cfg.alignSr};">${i.sr}${cfg.showClassTag ? ` <span class="font-normal text-[7.5px]">(${i.classGroup})</span>` : ''}${cfg.showBillNo ? `<div class="font-normal text-[7px] opacity-75">${i.invoice}</div>` : ''}</td>
          ${showPhotoCol ? `<td style="width:46px;text-align:center;">${i.photo ? `<img src="${i.photo}" style="width:38px;height:38px;object-fit:cover;border-radius:4px;margin:0 auto;display:block;">` : '—'}</td>` : ''}
          ${cfg.showVer ? `<td class="font-semibold" style="width:44px;text-align:${cfg.alignVer};">${i.verified ? '✅ Yes' : '⏳ No'}</td>` : ''}
          <td style="text-align:${cfg.alignName};"><div class="font-bold">${escHtml(i.name)}</div>${cfg.showSubText ? `<div class="text-[7.5px] opacity-75">${shortSubj(i.subject)} • ${i.category}</div>` : ''}</td>
          ${cfg.showTotalQty ? `<td class="font-bold" style="width:34px;text-align:${cfg.alignQty};">${i.qty}</td>` : ''}
          ${cfg.showWorkQty ? `<td class="p-badge-ok" style="width:34px;text-align:${cfg.alignQty};">${i.workingQty}</td>` : ''}
          ${cfg.showDmgQty ? `<td class="${Number(i.damagedQty)>0?'p-badge-dmg':''}" style="width:34px;text-align:${cfg.alignQty};">${i.damagedQty}</td>` : ''}
          ${cfg.showLoc ? `<td style="text-align:${cfg.alignLoc};"><span class="font-semibold">${escHtml(i.lab)} • ${escHtml(i.godrej)}</span> <span class="text-[8px] opacity-80">(${escHtml(i.partition)})</span></td>` : ''}
          ${cfg.showRem ? `<td style="text-align:${cfg.alignRem};"><span class="font-semibold">${dispStatus}</span>${i.issuedTo ? ` • <span class="font-bold text-[8px]">Issued: ${escHtml(i.issuedTo)}</span>` : ''}${i.remarks ? ` <span class="italic text-[8px]">(${escHtml(i.remarks)})</span>` : ''}</td>` : ''}
          ${cfg.showPrice ? `<td class="font-mono" style="width:54px;text-align:${cfg.alignPrice};"><strong>₹${Number(i.amt||0).toLocaleString('en-IN')}</strong></td>` : ''}
        </tr>`;
    }).join('');
    const colCount = 2 + (showPhotoCol?1:0) + (cfg.showVer?1:0) + (cfg.showTotalQty?1:0) + (cfg.showWorkQty?1:0) + (cfg.showDmgQty?1:0) + (cfg.showLoc?1:0) + (cfg.showRem?1:0) + (cfg.showPrice?1:0);
    const footerSignText = cfg.everyPageLabSign ? `Lab In-charge Sign: ________________${cfg.showSignName ? ' (' + secMeta.shortSignName + ')' : ''}` : '';
    const footerMeta = [cfg.showFooterSchool ? school.shortName : '', cfg.showWatermark ? 'LabTrack Pro' : ''].filter(Boolean).join(' • ');
    const tfootHtml = (footerSignText || footerMeta) ? `<tfoot><tr><td colspan="${colCount}" style="border:none !important;border-top:1px dashed #64748b !important;padding-top:4px;font-size:8px;background:#fff !important;color:#334155 !important;"><div style="display:flex;justify-content:space-between;"><span><strong>${footerSignText}</strong></span><span>${footerMeta}</span></div></td></tr></tfoot>` : '';
    bodyHtml = `
      <table class="print-doc-table">
        <thead><tr class="uppercase">
          <th style="width:28px;text-align:${cfg.alignSr};">Sr</th>
          ${showPhotoCol ? `<th style="width:46px;text-align:center;">Photo</th>` : ''}
          ${cfg.showVer ? `<th style="width:44px;text-align:${cfg.alignVer};">Verify</th>` : ''}
          <th style="text-align:${cfg.alignName};">Particulars / Item Name</th>
          ${cfg.showTotalQty ? `<th style="width:34px;text-align:${cfg.alignQty};">Qty</th>` : ''}
          ${cfg.showWorkQty ? `<th style="width:34px;text-align:${cfg.alignQty};">OK</th>` : ''}
          ${cfg.showDmgQty ? `<th style="width:34px;text-align:${cfg.alignQty};">Dmg</th>` : ''}
          ${cfg.showLoc ? `<th style="text-align:${cfg.alignLoc};">Location (Lab • Godrej • Partition)</th>` : ''}
          ${cfg.showRem ? `<th style="text-align:${cfg.alignRem};">Remarks</th>` : ''}
          ${cfg.showPrice ? `<th style="width:54px;text-align:${cfg.alignPrice};">Amt</th>` : ''}
        </tr></thead>
        <tbody>${rowsHtml}</tbody>${tfootHtml}
      </table>`;
  }

  let summaryHtml = '';
  if (cfg.showLastSummary) {
    const totItems = items.length, verItems = items.filter(x => x.verified).length;
    const totQty = items.reduce((s, x) => s + Number(x.qty || 0), 0), okQty = items.reduce((s, x) => s + Number(x.workingQty || 0), 0);
    const dmgQty = items.reduce((s, x) => s + Number(x.damagedQty || 0), 0), totAmt = items.reduce((s, x) => s + Number(x.amt || 0), 0);
    const qrImgSrc = `https://api.qrserver.com/v1/create-qr-code/?size=90x90&data=${encodeURIComponent(window.location.origin + window.location.pathname)}`;
    summaryHtml = `
      <div class="p-summary-box mt-2.5 rounded p-2 flex justify-between items-center gap-2" style="break-inside:avoid;">
        <div class="flex-1">
          <div class="text-[9.5px] font-bold underline uppercase mb-1">📊 INVENTORY SUMMARY (${sectionSubTitle || 'TOTAL STOCK'})</div>
          <div class="grid grid-cols-3 sm:grid-cols-6 gap-1 text-[8.5px]">
            <div><strong>Listed:</strong> ${totItems}</div><div><strong>Verified:</strong> ${verItems}/${totItems}</div>
            <div><strong>Total Qty:</strong> ${totQty}</div><div><strong>Working:</strong> ${okQty}</div>
            <div><strong>Damaged:</strong> ${dmgQty}</div>${cfg.showPrice ? `<div><strong>Value:</strong> ₹${totAmt.toLocaleString('en-IN')}</div>` : ''}
          </div>
        </div>
        ${cfg.showQr ? `<div class="text-center shrink-0 border border-slate-400 p-1 bg-white rounded"><img src="${qrImgSrc}" alt="QR" class="w-12 h-12 mx-auto"><div class="text-[6.5px] font-bold text-black mt-0.5">Authorized Portal</div></div>` : ''}
      </div>
      <div class="flex justify-between items-end pt-7 pb-1 px-3 text-[9px] font-bold" style="break-inside:avoid;">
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
        <div class="p-hdr-title font-bold underline uppercase" style="font-size:${cfg.subFont};margin-top:2px;">${secMeta.title}${sectionSubTitle ? ' — ' + sectionSubTitle : ''}</div>
      </div>
      <div class="p-meta-strip flex flex-wrap justify-between items-center gap-x-3 gap-y-0.5 mb-2" style="font-size:${cfg.subFont};line-height:1.15;">
        ${secMeta.inchargesHtml}${cfg.showDateTime ? `<div><strong>Printed:</strong> ${cfg.dateTimeStr}</div>` : ''}
      </div>
      ${bodyHtml}${summaryHtml}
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
  const baseTitle = document.getElementById('printTitleSelect').value.trim() || 'SCIENCE LAB INVENTORY REGISTER';
  const getSectionMeta = (secType) => {
    const hmHtml = document.getElementById('incHmHeader')?.checked ? `<div><strong>HM In-charge:</strong> Sri Manoj Kumar Mishra</div>` : '';
    if (secType === '9-10') {
      const inc910 = document.getElementById('inc910')?.checked !== false ? `<div><strong>9-10 ISM Lab:</strong> Sri Tej Narayan & Smt. Shyamli</div>` : '';
      return { title: baseTitle.replace(/^(PHYSICS|CHEMISTRY|BIOLOGY)\s+LAB/i, 'SCIENCE LAB'), inchargesHtml: [hmHtml, inc910].filter(Boolean).join(''), signName: 'Sri Tej Narayan & Smt. Shyamli', signRole: '9-10 ISM Science Lab In-charge', shortSignName: 'Tej Narayan / Shyamli' };
    }
    if (secType === '11-12') {
      let labPrefix = 'PHYSICS LAB', sName = 'Sri Sanjeet Kumar', sRole = 'Physics Lab In-charge (11-12)', shortN = 'Sanjeet Kumar';
      const incArr = [hmHtml];
      if (fSub === 'Chemistry') { labPrefix = 'CHEMISTRY LAB'; sName = 'Sri Mahendra Prasad'; sRole = 'Chemistry Lab In-charge (11-12)'; shortN = 'Mahendra Prasad'; incArr.push(`<div><strong>Chem (11-12):</strong> Sri Mahendra Prasad</div>`); }
      else if (fSub === 'Biology') { labPrefix = 'BIOLOGY LAB'; sName = 'Sri Javed Iqbal'; sRole = 'Biology Lab In-charge (11-12)'; shortN = 'Javed Iqbal'; incArr.push(`<div><strong>Bio (11-12):</strong> Sri Javed Iqbal</div>`); }
      else {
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
  const makeSub = (c, inv) => [showClassInTitle && c ? c : '', showInvInTitle && inv ? `(${inv})` : ''].filter(Boolean).join(' ');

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

  let html = '';
  if (cfg.classMode === 'SPLIT_BOTH') {
    html = buildContinuousSectionHtml(items.filter(x => x.classGroup === '11-12'), makeSub('Class 11-12', 'JMD/997/2026'), cfg, getSectionMeta('11-12'), false)
      + buildContinuousSectionHtml(items.filter(x => x.classGroup === '9-10'), makeSub('Class 9-10', 'JMD/696/2026'), cfg, getSectionMeta('9-10'), true);
  } else if (cfg.classMode === 'ONLY_11_12') html = buildContinuousSectionHtml(items, makeSub('Class 11-12', 'JMD/997/2026'), cfg, getSectionMeta('11-12'), false);
  else if (cfg.classMode === 'ONLY_9_10') html = buildContinuousSectionHtml(items, makeSub('Class 9-10', 'JMD/696/2026'), cfg, getSectionMeta('9-10'), false);
  else {
    const curCls = document.getElementById('fltClass')?.value;
    html = buildContinuousSectionHtml(items, curCls === '11-12' ? makeSub('Class 11-12', 'JMD/997/2026') : curCls === '9-10' ? makeSub('Class 9-10', 'JMD/696/2026') : '', cfg, getSectionMeta(curCls === '9-10' ? '9-10' : curCls === '11-12' ? '11-12' : 'ALL'), false);
  }
  document.getElementById('livePrintPreviewContainer').innerHTML = html;
  document.getElementById('dedicatedPrintMount').innerHTML = html;
  applyPreviewScale();
}

function triggerPrintNow() { updateLivePrintPreview(); closeModal('printModal'); setTimeout(() => window.print(), 250); }

// ================= ITEM FORM, MULTI-SELECT, BIN, BACKUP & DISPLAY CONFIG =================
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
  const wrap = document.getElementById('mainTableZoomWrapper'); if (wrap) wrap.style.zoom = val;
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
  applyDisplayConfigToDOM(); renderActiveView();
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
  const item = inventory.find(x => x.id === id); if (!item) return;
  item.verified = !item.verified;
  item.verifiedAt = item.verified ? getCompactTimestamp() : '';
  if (item.verified && item.godrej === 'Unpacked / In Carton Box') {
    item.godrej = item.classGroup === '11-12' ? 'Godrej No. 1' : '9-10 Transfer Box';
    item.partition = 'Partition A - Top Shelf';
  }
  logActivity(item.verified ? `✅ Verified: #${item.sr} "${item.name}" (${item.verifiedAt})` : `⏳ Unverified: #${item.sr} "${item.name}"`);
  saveAll(); renderActiveView();
}

function toggleRowSelection(id, checked) {
  if (checked) selectedIdsSet.add(Number(id)); else selectedIdsSet.delete(Number(id));
  updateMultiSelectBar();
  document.getElementById('row_' + id)?.classList.toggle('row-selected', checked);
}
function getCheckedIds() { return Array.from(selectedIdsSet); }
function updateMultiSelectBar() {
  const ids = getCheckedIds();
  document.getElementById('selCountBadge').innerText = ids.length;
  document.getElementById('multiSelectBar').classList.toggle('hidden', ids.length === 0);
  const mainEl = document.getElementById('mainTableScroll');
  if (mainEl) { mainEl.classList.toggle('pb-40', ids.length > 0); mainEl.classList.toggle('pb-24', ids.length === 0); }
  if (ids.length === 0 && onlySelectedMode) { onlySelectedMode = false; renderActiveView(); }
  const names = ids.slice(0, 2).map(id => { const it = inventory.find(x => x.id === id); return it ? `#${it.sr} ${it.name}` : ''; }).filter(Boolean).join(', ');
  document.getElementById('selPreviewNames').innerText = ids.length > 2 ? `${names} +${ids.length - 2}` : names;
  document.getElementById('selFilterToggleBtn').className = onlySelectedMode
    ? 'bg-amber-400 text-slate-950 px-2.5 py-1 rounded-full font-extrabold text-[11px] flex items-center gap-1 shadow'
    : 'bg-cyan-500 text-slate-950 px-2.5 py-1 rounded-full font-extrabold text-[11px] flex items-center gap-1 shadow';
}
function toggleShowSelectedOnly() { onlySelectedMode = !onlySelectedMode; updateMultiSelectBar(); renderActiveView(); }
function toggleSelectAll(masterCb) {
  getFilteredItems().filtered.forEach(i => masterCb.checked ? selectedIdsSet.add(i.id) : selectedIdsSet.delete(i.id));
  renderActiveView(); updateMultiSelectBar();
}
function clearSelection() {
  selectedIdsSet.clear(); onlySelectedMode = false;
  const sa = document.getElementById('selectAllCb'); if (sa) sa.checked = false;
  updateMultiSelectBar(); renderActiveView();
}
function bulkVerifyItems(status) {
  const ids = getCheckedIds(); if (!ids.length) return;
  const ts = getCompactTimestamp();
  inventory.forEach(i => { if (ids.includes(i.id)) { i.verified = status; i.verifiedAt = status ? ts : ''; if (status && i.godrej === 'Unpacked / In Carton Box') i.godrej = i.classGroup === '11-12' ? 'Godrej No. 1' : '9-10 Transfer Box'; } });
  logActivity(`${status ? '✅ Bulk Verified' : '⏳ Bulk Unverified'} ${ids.length} items`);
  clearSelection(); saveAll(); renderActiveView();
}
function bulkTogglePrivate() {
  if (currentUserRole !== 'admin') return;
  const ids = getCheckedIds(); if (!ids.length) return;
  inventory.forEach(i => { if (ids.includes(i.id)) i.isPrivate = !i.isPrivate; });
  logActivity(`🔒 Toggled Private on ${ids.length} items`);
  clearSelection(); saveAll(); renderActiveView();
}
function bulkDeleteSelected() {
  if (currentUserRole !== 'admin') return alert('Admin only.');
  const ids = getCheckedIds(); if (!ids.length || !confirm(`Selected ${ids.length} items Recycle Bin me bhejein?`)) return;
  const now = getCompactTimestamp(), rem = [];
  inventory.forEach(i => { if (ids.includes(i.id)) { i.deletedAt = now; recycleBin.unshift(i); } else rem.push(i); });
  inventory = rem; logActivity(`🗑️ Moved ${ids.length} items to Recycle Bin`);
  clearSelection(); saveAll(); renderActiveView();
}

function markFormDirty() { isItemFormDirty = true; document.getElementById('unsavedIndicator')?.classList.remove('hidden'); }
function attemptCloseItemModal() {
  if (isItemFormDirty && !confirm('⚠️ Form me unsaved changes hain! Bina save kiye bahar nikalein?')) return false;
  isItemFormDirty = false; document.getElementById('unsavedIndicator')?.classList.add('hidden');
  closeModal('itemModal'); return true;
}
function syncFormQty() {
  document.getElementById('fWork').value = Math.max(0, Number(document.getElementById('fQty').value || 0) - Number(document.getElementById('fDmg').value || 0));
}

function openItemModal(id = null) {
  if (currentUserRole === 'viewer') return;
  document.getElementById('itemForm').reset();
  isItemFormDirty = false; document.getElementById('unsavedIndicator')?.classList.add('hidden');
  currentPhotoUrl = ''; document.getElementById('photoPreviewBox').innerHTML = '<i class="fa-solid fa-camera text-2xl text-slate-400"></i>';
  document.getElementById('photoSizeBadge').innerText = '';
  if (id) {
    const i = inventory.find(x => x.id === id); if (!i) return;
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
    id: id ? Number(id) : Date.now(), sr: Number(document.getElementById('fSr').value || 1),
    name: document.getElementById('fName').value.trim(), classGroup: document.getElementById('fClass').value,
    subject: document.getElementById('fSubject').value, category: document.getElementById('fCategory').value,
    experimentKit: document.getElementById('fExperiment').value, invoice: document.getElementById('fInvoice').value.trim(),
    lab: document.getElementById('fLab').value, godrej: document.getElementById('fGodrej').value, partition: document.getElementById('fPartition').value,
    qty, workingQty: Number(document.getElementById('fWork').value || 0), damagedQty: Number(document.getElementById('fDmg').value || 0),
    unit: document.getElementById('fUnit').value.trim(), rate, amt: qty * rate,
    transferStatus: document.getElementById('fTransferStatus').value, verified: isVer, verifiedAt: isVer ? getCompactTimestamp() : '',
    remarks: document.getElementById('fRemarks').value.trim(), isPrivate: currentUserRole === 'admin' ? document.getElementById('fPrivate').checked : false,
    photo: currentPhotoUrl, issuedTo: '', issuedType: '', issuedMeta: '', issuedQty: 0, issuedAt: '', returnDate: ''
  };
  if (id) {
    const idx = inventory.findIndex(x => x.id === Number(id));
    if (idx > -1) {
      ['issuedTo', 'issuedType', 'issuedMeta', 'issuedQty', 'issuedAt', 'returnDate'].forEach(k => { obj[k] = inventory[idx][k] || ''; });
      if (isVer && inventory[idx].verified && inventory[idx].verifiedAt) obj.verifiedAt = inventory[idx].verifiedAt;
      inventory[idx] = obj; logActivity(`✏️ Edited: #${obj.sr} "${obj.name}"`);
    }
  } else { inventory.unshift(obj); logActivity(`➕ Added: #${obj.sr} "${obj.name}"`); }
  isItemFormDirty = false; document.getElementById('unsavedIndicator')?.classList.add('hidden');
  saveAll(); closeModal('itemModal'); renderActiveView();
}

function openRecycleModal() {
  const box = document.getElementById('recycleBinContainer');
  box.innerHTML = !recycleBin.length ? '<p class="text-center text-slate-400 py-6">Recycle Bin khali hai।</p>' : recycleBin.map(i => `
    <div class="flex justify-between items-center bg-slate-100 dark:bg-slate-800 p-2 rounded-lg border">
      <div><div class="font-bold">#${i.sr} ${escHtml(i.name)}</div><div class="text-[10px] text-slate-400">${i.deletedAt || ''}</div></div>
      <div class="flex gap-1"><button onclick="restoreFromBin(${i.id})" class="bg-emerald-600 text-white px-2.5 py-1 rounded font-bold">Restore</button><button onclick="deletePermanently(${i.id})" class="bg-rose-600 text-white px-2.5 py-1 rounded font-bold">Delete</button></div>
    </div>`).join('');
  openModal('recycleModal');
}
function restoreFromBin(id) { const idx = recycleBin.findIndex(x => x.id === id); if (idx > -1) { inventory.unshift(recycleBin.splice(idx, 1)[0]); saveAll(); openRecycleModal(); renderActiveView(); } }
function deletePermanently(id) { recycleBin = recycleBin.filter(x => x.id !== id); saveAll(); openRecycleModal(); }
function emptyRecycleBin() { if (confirm('Empty Bin permanently?')) { recycleBin = []; saveAll(); openRecycleModal(); } }
function updateBinBadge() { const b = document.getElementById('binBadge'); if (!b) return; if (recycleBin.length > 0) { b.innerText = recycleBin.length; b.classList.remove('hidden'); } else b.classList.add('hidden'); }

function populateAllDropdowns() {
  const opts = arr => arr.map(x => `<option value="${escHtml(x)}">${escHtml(x)}</option>`).join('');
  document.getElementById('fCategory').innerHTML = opts(masterLists.categories);
  document.getElementById('fExperiment').innerHTML = opts(masterLists.experiments);
  document.getElementById('fLab').innerHTML = opts(masterLists.labs);
  document.getElementById('fGodrej').innerHTML = opts(masterLists.godrejs);
  document.getElementById('fPartition').innerHTML = opts(masterLists.partitions);
  document.getElementById('trLab').innerHTML = opts(masterLists.labs);
  document.getElementById('trGodrej').innerHTML = opts(masterLists.godrejs);
  document.getElementById('trSourceGodrej').innerHTML = opts(masterLists.godrejs);
  document.getElementById('trPartition').innerHTML = opts(masterLists.partitions);
  document.getElementById('fltCategory').innerHTML = '<option value="ALL">🗂️ Categories</option>' + opts(masterLists.categories);
  document.getElementById('fltExperiment').innerHTML = '<option value="ALL">🧪 Experiments</option>' + opts(masterLists.experiments);
  document.getElementById('fltLab').innerHTML = '<option value="ALL">🚪 Labs</option>' + opts(masterLists.labs);
  document.getElementById('fltGodrej').innerHTML = '<option value="ALL">🗄️ Godrej/Tables</option>' + opts(masterLists.godrejs);
}

function clearActivityLogs() {
  if (currentUserRole !== 'admin') return;
  if (prompt('Admin PIN dalein:') !== SECRET_PIN) return;
  if (!confirm('Saare Activity Logs delete karein?')) return;
  activityLogs = []; saveAll(); openSettingsModal();
}

function printActivityLogs() {
  if (!activityLogs.length) return alert('Koi Activity Log nahi hai।');
  const rows = activityLogs.map((l, idx) => `<tr><td style="width:36px;text-align:center;font-weight:bold;">${idx + 1}</td><td style="width:125px;font-family:monospace;font-size:9px;">${l.time}</td><td>${escHtml(l.msg)}</td></tr>`).join('');
  document.getElementById('dynamicPageRule').innerHTML = '@page { size: A4 portrait; margin: 8mm 8mm 8mm 15mm; }';
  document.getElementById('dedicatedPrintMount').innerHTML = `
    <div class="print-sheet ${isColorPrint ? 'theme-color' : 'theme-bw'} density-compact" style="padding:12px 14px 12px 15mm;">
      <div class="p-hdr-banner text-center mb-2"><div class="font-extrabold uppercase text-sm">Mano Baijnath +2 High School, Kulharia</div><div class="p-hdr-sub text-[9.5px] font-semibold">Dist: Bhojpur (Bihar) | UDISE Code: 10290404007</div><div class="p-hdr-title text-xs font-bold underline uppercase mt-0.5">SCIENCE LAB ACTIVITY & AUDIT LOG REGISTER</div></div>
      <div class="p-meta-strip flex justify-between text-[9px] mb-2"><div><strong>Lab In-charge:</strong> Sri Sanjeet Kumar</div><div><strong>Printed:</strong> ${getCompactTimestamp()}</div></div>
      <table class="print-doc-table"><thead><tr class="uppercase"><th>#</th><th>Date & Time</th><th>Activity Details</th></tr></thead><tbody>${rows}</tbody></table>
    </div>`;
  closeModal('settingsModal'); setTimeout(() => window.print(), 250);
}

function resetToDefault382() {
  if (currentUserRole !== 'admin' || prompt('Admin PIN dalein:') !== SECRET_PIN) return;
  if (!confirm('Sabhi 382 items default Catalog par reset karein?')) return;
  inventory = buildDefaultFrom382(); logActivity('⚠️ Catalog reset to 382 items');
  saveAll(); closeModal('settingsModal'); renderActiveView();
}

function toggleSafeMode() {
  if (currentUserRole !== 'admin') return alert('Admin only.');
  if (isSafeMode) {
    if (prompt('Admin PIN dalein:') !== SECRET_PIN) return alert('❌ Galat PIN!');
    isSafeMode = false; document.getElementById('safeModeLabel').innerText = 'OPEN'; document.getElementById('privQuickBtn').classList.remove('hidden');
  } else {
    isSafeMode = true; if (activeQuickView === 'PRIVATE') activeQuickView = 'ALL';
    document.getElementById('safeModeLabel').innerText = 'ON'; document.getElementById('privQuickBtn').classList.add('hidden');
  }
  renderActiveView();
}

function updateLastBackupUI() { const el = document.getElementById('lastBackupLabel'); if (el) el.innerText = 'Last: ' + (localStorage.getItem(LS_LAST_BACKUP) || 'Never'); }

async function shareOrDownloadJSON() {
  const pool = inventory.filter(i => !(isSafeMode && i.isPrivate));
  const ts = getCompactTimestamp(); localStorage.setItem(LS_LAST_BACKUP, ts); updateLastBackupUI();
  const payload = { app: 'LabTrack Pro v8.0', exportedAt: ts, inventory: pool, masterLists, activityLogs, sharedStudents, sharedTeachers };
  const fileName = `LabTrack_v8_Backup_${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const file = new File([blob], fileName, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ title: 'LabTrack Backup', files: [file] }); return; } catch (e) {} }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fileName; a.click();
}

function restoreFromJSONFile(e) {
  const file = e.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const parsed = JSON.parse(ev.target.result);
      const restored = Array.isArray(parsed) ? parsed : parsed.inventory;
      if (!Array.isArray(restored) || !restored.length) throw new Error('Invalid JSON');
      if (!confirm(`${restored.length} items restore karein?`)) return;
      inventory = restored;
      if (parsed.masterLists) masterLists = { ...masterLists, ...parsed.masterLists };
      if (Array.isArray(parsed.activityLogs)) activityLogs = parsed.activityLogs;
      if (Array.isArray(parsed.sharedStudents)) sharedStudents = parsed.sharedStudents;
      if (Array.isArray(parsed.sharedTeachers)) sharedTeachers = parsed.sharedTeachers;
      logActivity(`📥 Restored ${inventory.length} items from Backup`);
      saveAll(true); saveSharedDirectory(true); populateAllDropdowns(); renderActiveView(); closeModal('settingsModal');
      alert(`✅ ${inventory.length} items restore aur Cloud sync ho gaye!`);
    } catch (err) { alert('❌ Invalid JSON file!'); }
  };
  reader.readAsText(file); e.target.value = '';
}

function exportCSVFile() {
  const hdr = ['SrNo', 'Verified', 'VerifiedAt', 'Invoice', 'Class', 'Subject', 'Category', 'ExperimentKit', 'ItemName', 'TotalQty', 'WorkingQty', 'DamagedQty', 'Unit', 'Rate', 'Amount', 'LabRoom', 'Godrej', 'Partition', 'Status', 'IssuedTo', 'BorrowerType', 'IssuedQty', 'PhotoURL'];
  const rows = getFilteredItems().filtered.map(i => [
    i.sr, i.verified ? 'VERIFIED' : 'UNVERIFIED', `"${i.verifiedAt || ''}"`, `"${i.invoice}"`, `"${i.classGroup}"`, `"${shortSubj(i.subject)}"`, `"${i.category}"`, `"${i.experimentKit || ''}"`, `"${i.name.replace(/"/g, '""')}"`,
    i.qty, i.workingQty, i.damagedQty, `"${i.unit}"`, i.rate, i.amt, `"${i.lab}"`, `"${i.godrej}"`, `"${i.partition}"`, `"${normalizeLabStatus(i.transferStatus, i.classGroup)}"`, `"${i.issuedTo || ''}"`, `"${i.issuedType || ''}"`, i.issuedTo ? (i.issuedQty || 1) : '', `"${(i.photo && i.photo.startsWith('http')) ? i.photo : ''}"`
  ]);
  const blob = new Blob(['\uFEFF' + [hdr.join(','), ...rows.map(r => r.join(','))].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `LabTrack_v8_${new Date().toISOString().slice(0, 10)}.csv`; a.click();
}

// ================= MODALS & ANDROID/BRAVE BACK BUTTON =================
function openModal(id) { document.getElementById(id).classList.remove('hidden'); history.pushState({ modalOpen: id }, ''); }
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }
window.addEventListener('popstate', () => {
  const dr = document.getElementById('sideDrawer');
  if (dr && !dr.classList.contains('hidden')) { closeSideDrawer(); return; }
  const modals = ['photoStudioModal', 'lightboxModal', 'cloudModal', 'rolesModal', 'appLockModal', 'directoryModal', 'printModal', 'returnModal', 'issueModal', 'itemModal', 'quickArrangeModal', 'galleryModal', 'settingsModal', 'transferModal', 'recycleModal'];
  for (const id of modals) {
    const el = document.getElementById(id);
    if (el && !el.classList.contains('hidden')) {
      if (id === 'itemModal') { if (!attemptCloseItemModal()) history.pushState({ modalOpen: 'itemModal' }, ''); return; }
      if (id === 'settingsModal') { if (!attemptCloseSettingsModal()) history.pushState({ modalOpen: 'settingsModal' }, ''); return; }
      el.classList.add('hidden');
      return;
    }
  }
});
