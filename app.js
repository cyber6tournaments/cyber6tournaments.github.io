// ============================================================================
// CYBER 6 TOURNAMENT — ORGANIZER, VERIFICATION & PLATFORM ADMIN ENGINE (V9)
// ============================================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-app.js";
import {
  getFirestore, doc, getDoc, collection, onSnapshot, setDoc, deleteDoc,
  writeBatch, serverTimestamp, query, where, orderBy, limit
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  sendPasswordResetEmail, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyA9-Q2DGT3oRR4D4MaCt9zzfpk9wWBjBKA",
  authDomain: "cyber-6-tournaments.firebaseapp.com",
  projectId: "cyber-6-tournaments",
  storageBucket: "cyber-6-tournaments.firebasestorage.app",
  messagingSenderId: "1068153338223",
  appId: "1:1068153338223:web:e60287b8802a4ab28d909a",
  measurementId: "G-DZ7MMRD6WL"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const FOUNDER_ADMIN_EMAIL = "nikdjoraev0303@gmail.com";
const PLATFORM_DOMAIN = "https://cyber6tournaments.github.io";
const OFFICIAL_SPONSOR_NAME = "CYBER 6 Organization";
const OFFICIAL_SPONSOR_TG = "https://t.me/cyber6esports";

// ============================================================================
// ФОРМУЛЫ CYBER POINTS (CP)
// ============================================================================
export function calculatePlayerMatchCP(kdValue) {
  const kd = Math.max(0, Number(kdValue) || 0);
  if (kd < 0.80) return 25;
  if (kd <= 1.20) return Math.round(40 + ((kd - 0.80) / 0.40) * 60);
  if (kd < 1.25) return Math.round(100 + ((kd - 1.20) / 0.05) * 20);
  return Math.min(250, Math.round(120 + ((kd - 1.25) / 1.25) * 130));
}

export function calculateTeamMatchCP(roundDiff = 0, isTechWin = false) {
  if (isTechWin) return 25;
  return Math.min(120, 50 + Math.max(0, parseInt(roundDiff, 10) || 0) * 5);
}

// ============================================================================
// КАСТОМНЫЕ ЭМБЛЕМЫ (CP, SO2, VERIFIED, СОЦСЕТИ, 5 СТАТИСТИК)
// ============================================================================
function getCPEmblemSVG(size = 15) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"><polygon points="12,1.5 21,6.8 21,17.2 12,22.5 3,17.2 3,6.8" fill="rgba(200,24,37,0.22)" stroke="#e11d2e" stroke-width="1.8"/><polygon points="12,6 16.5,12 12,18 7.5,12" fill="#ffffff"/></svg>`;
}

function getSO2EmblemSVG(size = 16) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"><path d="M12 2L4 5.5v6.5c0 4.8 3.4 9.1 8 10.5 4.6-1.4 8-5.7 8-10.5V5.5L12 2z" fill="rgba(200,24,37,0.26)" stroke="#ffffff" stroke-width="1.6"/><path d="M9 9.5h6l-4.5 5H15" stroke="#e11d2e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}


function getDevBadgeHTML() {
  return `<a href="https://t.me/kascheff" target="_blank" rel="noopener" class="c6e-dev-link-pill" onclick="event.stopPropagation()" title="Разработчик Cyber 6 (@kascheff)"><svg width="13" height="13" viewBox="0 0 24 24" fill="none"><polygon points="12,1.5 21,6.5 21,17.5 12,22.5 3,17.5 3,6.5" fill="#c81825" stroke="#ffffff" stroke-width="1.8"/><path d="M8.2 12.2l2.5 2.5 5.1-5.4" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>[DEV]</a>`;
}

function getAdminCheckSVG() {
  return `<span class="c6e-admin-check" title="Администратор площадки"><svg width="12" height="12" viewBox="0 0 24 24" fill="none"><polygon points="12,1.5 20.5,6.5 20.5,17.5 12,22.5 3.5,17.5 3.5,6.5" fill="#0ea5e9" stroke="#e0f2fe" stroke-width="1.7"/><path d="M8.2 12.2l2.5 2.5 5.1-5.4" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>ADMIN</span>`;
}

function getOfficialCheckSVG(size = 14, title = "Подтверждённый статус") {
  return `<span class="c6e-badge-inline" title="${title}"><svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"><polygon points="12,1.5 20.5,6.5 20.5,17.5 12,22.5 3.5,17.5 3.5,6.5" fill="#0ea5e9" stroke="#bae6fd" stroke-width="1.7"/><path d="M8.2 12.2l2.5 2.5 5.1-5.4" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
}

function renderUserBadgesHTML(u) {
  if (!u) return "";
  let out = "";
  const isDev = Boolean(u.hasDevBadge || String(u.email || "").toLowerCase() === FOUNDER_ADMIN_EMAIL);
  if (isDev) out += getDevBadgeHTML();
  else if (u.isAdmin) out += getAdminCheckSVG();
  if (u.verifiedBadge && !isDev && !u.isAdmin) out += getOfficialCheckSVG(14, "Верифицированный игрок");
  return out;
}

function renderClanBadgeHTML(c) {
  if (!c || !c.verifiedBadge) return "";
  return getOfficialCheckSVG(15, "Официально верифицированная команда");
}

function normalizeSafeUserObj(raw, fbUser = null) {
  const email = String(raw?.email || fbUser?.email || "").toLowerCase();
  const isFounder = email === FOUNDER_ADMIN_EMAIL;
  const fallbackNick = isFounder ? "Kas" : ((email.split("@")[0] || "Player").replace(/[^A-Za-z0-9_]/g, "").slice(0, 14) || "Player");
  const nick = (raw && raw.nick && raw.nick !== "undefined") ? raw.nick : fallbackNick;
  const regLoc = detectUserRegionData();
  return {
    uid: raw?.uid || fbUser?.uid || "",
    username: raw?.username || nick.toLowerCase(),
    email: raw?.email || fbUser?.email || "",
    nick,
    accountType: raw?.accountType || "player",
    isAdmin: Boolean(isFounder || raw?.isAdmin),
    hasDevBadge: Boolean(isFounder || raw?.hasDevBadge),
    verifiedBadge: Boolean(raw?.verifiedBadge),
    isVerifiedOrganizer: Boolean(isFounder || raw?.isVerifiedOrganizer || raw?.organizerStatus === "verified"),
    organizerStatus: raw?.organizerStatus || (isFounder ? "verified" : null),
    orgName: raw?.orgName || "",
    orgSocials: raw?.orgSocials || {},
    orgStaff: Array.isArray(raw?.orgStaff) ? raw.orgStaff : [],
    subscribers: Array.isArray(raw?.subscribers) ? raw.subscribers : [],
    so2Id: raw?.so2Id || (isFounder ? "C6E-000001" : ""),
    so2IdUpdatedAt: raw?.so2IdUpdatedAt || 0,
    so2IdChangeRequested: Boolean(raw?.so2IdChangeRequested),
    so2ProfileLink: raw?.so2ProfileLink || "",
    age: raw?.age || "",
    region: raw?.region || regLoc.label,
    regionFlag: raw?.regionFlag || regLoc.flag,
    playRole: raw?.playRole || (isFounder ? "Капитан (IGL)" : "Рифлер / Энтри"),
    bio: raw?.bio || "",
    privacy: {
      allowDm: raw?.privacy?.allowDm || "all",
      showAge: raw?.privacy?.showAge !== false,
      showStats: raw?.privacy?.showStats !== false,
      showHistory: raw?.privacy?.showHistory !== false
    },
    avatar: raw?.avatar || `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${encodeURIComponent(nick)}&backgroundColor=8f0d17`,
    banner: raw?.banner || "",
    provider: raw?.provider || "Firebase Auth",
    clanId: raw?.clanId || null,
    cp: Number(raw?.cp || 0),
    kills: Number(raw?.kills ?? raw?.stats?.kills ?? 0),
    deaths: Number(raw?.deaths ?? raw?.stats?.deaths ?? 0),
    wins: Number(raw?.wins ?? raw?.stats?.wins ?? 0),
    losses: Number(raw?.losses ?? raw?.stats?.losses ?? 0),
    matchesPlayed: Number(raw?.matchesPlayed ?? raw?.stats?.matchesPlayed ?? 0),
    banned: Boolean(raw?.banned),
    profileCompleted: Boolean(raw?.profileCompleted || isFounder),
    stats: {
      kd: raw?.stats?.kd || "0.00",
      kills: Number(raw?.stats?.kills ?? raw?.kills ?? 0),
      deaths: Number(raw?.stats?.deaths ?? raw?.deaths ?? 0),
      impact: Number(raw?.stats?.impact ?? 0),
      matchesPlayed: Number(raw?.stats?.matchesPlayed ?? raw?.matchesPlayed ?? 0),
      wins: Number(raw?.stats?.wins ?? raw?.wins ?? 0),
      losses: Number(raw?.stats?.losses ?? raw?.losses ?? 0)
    },
    matchHistory: Array.isArray(raw?.matchHistory) ? raw.matchHistory : []
  };
}

function getVerifiedOrgCheckSVG(size = 13) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"><polygon points="12,1.5 20.5,6.5 20.5,17.5 12,22.5 3.5,17.5 3.5,6.5" fill="#15803d" stroke="#86efac" stroke-width="1.6"/><path d="M8.5 12.2l2.4 2.4 4.8-5.2" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function getSocialPlatformMeta(key) {
  const map = {
    vk: { name: "VK", icon: "fab fa-vk", color: "#3b82f6" },
    tg: { name: "Telegram", icon: "fab fa-telegram-plane", color: "#38bdf8" },
    yt: { name: "YouTube", icon: "fab fa-youtube", color: "#ef4444" },
    tt: { name: "TikTok", icon: "fab fa-tiktok", color: "#f8fafc" }
  };
  return map[key] || { name: key.toUpperCase(), icon: "fas fa-globe", color: "#ffffff" };
}

function getStatCustomEmblemSVG(type) {
  if (type === "live") return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="3" fill="var(--accent-bright)" stroke="var(--accent-bright)"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4"/><path d="M7.8 16.2a6 6 0 0 1 0-8.4"/><path d="M19.1 4.9a10 10 0 0 1 0 14.2" opacity="0.5"/><path d="M4.9 19.1a10 10 0 0 1 0-14.2" opacity="0.5"/></svg>`;
  if (type === "players") return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 20 6.5 20 17.5 12 22 4 17.5 4 6.5" stroke="rgba(255,255,255,0.4)"/><circle cx="12" cy="9.5" r="2.6" stroke="var(--accent-soft)"/><path d="M7.5 16.5c1.1-1.9 2.7-2.6 4.5-2.6s3.4.7 4.5 2.6"/></svg>`;
  if (type === "clans") return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L4 5.5v6c0 5.1 3.4 9.7 8 10.9 4.6-1.2 8-5.8 8-10.9v-6L12 2z"/><path d="M12 7v9" stroke="var(--accent-soft)"/><path d="M8.5 11.5L12 8.5l3.5 3"/></svg>`;
  if (type === "matches") return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><line x1="12" y1="2" x2="12" y2="6" stroke="var(--accent-soft)"/><line x1="12" y1="18" x2="12" y2="22" stroke="var(--accent-soft)"/><line x1="2" y1="12" x2="6" y2="12" stroke="var(--accent-soft)"/><line x1="18" y1="12" x2="22" y2="12" stroke="var(--accent-soft)"/><circle cx="12" cy="12" r="2" fill="#ffffff"/></svg>`;
  return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent-soft)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 20 8 17 20 7 20 4 8" fill="var(--accent-glow)"/><path d="M9 12h6M12 9v6" stroke="#ffffff"/></svg>`;
}

function formatAgeRu(ageRaw) {
  const n = parseInt(ageRaw, 10);
  if (isNaN(n) || n <= 0) return "";
  const mod100 = n % 100;
  const mod10 = n % 10;
  let word = "лет";
  if (mod100 < 11 || mod100 > 14) {
    if (mod10 === 1) word = "год";
    else if (mod10 >= 2 && mod10 <= 4) word = "года";
  }
  return `${n} ${word}`;
}

function buildDynamicCircularGauge({ id, size, strokeWidth, pct, centerValue, centerSub, label, elevated = false }) {
  const r = (size / 2) - strokeWidth - 2;
  const circ = 2 * Math.PI * r;
  const clampedPct = Math.max(0, Math.min(100, Number(pct) || 0));
  const offset = (circ - (circ * clampedPct) / 100).toFixed(1);
  const numFontSize = Math.round(size * 0.19);

  // Левая сторона заполняется белым, правая (остаток) — красным!
  return `
    <div class="gauge-item ${elevated ? 'center-elevated' : ''}">
      <div class="gauge-ring-wrap" style="width:${size}px; height:${size}px;">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform: rotate(-90deg) scaleY(-1);">
          <circle class="gauge-track-red" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${strokeWidth}"></circle>
          <circle class="gauge-arc-white" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${strokeWidth}" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset}"></circle>
        </svg>
        <div class="gauge-center-readout">
          <span class="gauge-val-num" style="font-size:${numFontSize}px;">${escapeHTML(centerValue)}</span>
          ${centerSub ? `<span class="gauge-val-sub">${escapeHTML(centerSub)}</span>` : ''}
        </div>
      </div>
      <div class="gauge-title-lbl">${escapeHTML(label)}</div>
    </div>
  `;
}

// ============================================================================
// ВАЛИДАЦИЯ РЕГИСТРАЦИИ
// ============================================================================
const FORBIDDEN_PROFANITY = [
  "fuck", "shit", "bitch", "dick", "cock", "pussy", "cunt", "whore", "slut", "bastard",
  "asshole", "nigger", "nigga", "faggot", "retard", "nazi", "hitler", "porn", "sex",
  "blya", "blyat", "blyad", "suka", "cyka", "nahui", "nahuy", "naxui", "pizd", "pizda",
  "ebat", "ebal", "eban", "yebat", "huy", "hui", "xuy", "xui", "pidor", "pidar",
  "gandon", "gondon", "mudak", "zalupa", "shlyuha", "shluha", "dolboeb", "dalbaeb",
  "mraz", "tvar", "uebok", "uyebok", "chmo", "loh", "lox", "sosat", "sosi", "mamku", "admin"
];

function containsProfanity(rawText = "") {
  const normalized = String(rawText).toLowerCase()
    .replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s").replace(/7/g, "t")
    .replace(/[^a-z]/g, "");
  return FORBIDDEN_PROFANITY.some(bad => normalized.includes(bad));
}

function validateNicknameLive(nick, excludeUid = null) {
  const val = String(nick || "").trim();
  const latinOnly = /^[A-Za-z]+$/.test(val);
  const lengthOk = val.length >= 3 && val.length <= 16;
  const cleanWords = val.length > 0 ? !containsProfanity(val) : true;
  const isUnique = val.length > 0
    ? !cloudUsers.some(u => u.uid !== excludeUid && String(u.nick || "").toLowerCase() === val.toLowerCase())
    : true;
  return { val, latinOnly, lengthOk, cleanWords, isUnique, ok: latinOnly && lengthOk && cleanWords && isUnique };
}

function validatePasswordLive(pass) {
  const val = String(pass || "");
  const allowedChars = /^[A-Za-z0-9]+$/.test(val);
  const minLen = val.length >= 6;
  const hasUpper = /[A-Z]/.test(val);
  const hasLower = /[a-z]/.test(val);
  const hasDigit = /[0-9]/.test(val);
  return { val, allowedChars, minLen, hasUpper, hasLower, hasDigit, ok: allowedChars && minLen && hasUpper && hasLower && hasDigit };
}

function detectUserRegionData() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (tz.includes("Bishkek") || tz.includes("Osh")) return { code: "KG", flag: "🇰🇬", label: "Кыргызстан" };
    if (tz.includes("Almaty") || tz.includes("Aqtobe") || tz.includes("Qyzylorda") || tz.includes("Oral")) return { code: "KZ", flag: "🇰🇿", label: "Казахстан" };
    if (tz.includes("Tashkent") || tz.includes("Samarkand")) return { code: "UZ", flag: "🇺🇿", label: "Узбекистан" };
    if (tz.includes("Minsk")) return { code: "BY", flag: "🇧🇾", label: "Беларусь" };
    if (tz.includes("Kiev") || tz.includes("Kyiv")) return { code: "UA", flag: "🇺🇦", label: "Украина" };
    if (tz.includes("Moscow") || tz.includes("Samara") || tz.includes("Yekaterinburg") || tz.includes("Novosibirsk")) return { code: "RU", flag: "🇷🇺", label: "Россия" };
    if (tz.includes("Europe")) return { code: "EU", flag: "🇪🇺", label: "Европа" };
    return { code: "CIS", flag: "🌐", label: "CIS / Global" };
  } catch (e) { return { code: "CIS", flag: "🌐", label: "CIS / Global" }; }
}

function getFlagByRegionString(regionStr = "") {
  const s = String(regionStr).toLowerCase();
  if (s.includes("кыргыз") || s.includes("bishkek") || s.includes("kg")) return "🇰🇬";
  if (s.includes("казах") || s.includes("almaty") || s.includes("kz")) return "🇰🇿";
  if (s.includes("узбек") || s.includes("tashkent") || s.includes("uz")) return "🇺🇿";
  if (s.includes("белар") || s.includes("minsk") || s.includes("by")) return "🇧🇾";
  if (s.includes("украин") || s.includes("kyiv") || s.includes("ua")) return "🇺🇦";
  if (s.includes("росси") || s.includes("moscow") || s.includes("ru")) return "🇷🇺";
  if (s.includes("европ") || s.includes("eu")) return "🇪🇺";
  return "🌐";
}

// ============================================================================
// ХРАНИЛИЩЕ ДАННЫХ ПЛАТФОРМЫ
// ============================================================================
let cloudUsers = [];

let cloudClans = [];
let cloudTournaments = [];
let cloudMatches = [];
let cloudTickets = [];
let cloudGlobalChat = [];
let cloudDirectMessages = [];
let cloudNotifications = [];
let teamsFilterMode = "all"; // "all" | "open" | "invites"
let activeChatMode = "global"; // "global" | "dm"
let activeDmPeerUid = null;

let currentUser = null;
let viewedProfileUid = null;
let viewedClanId = null;
let authTabMode = "login";
let registerAccountType = "player"; // "player" | "organizer"
let isPasswordVisible = false;
let currentRoute = "/feed";
let isEditingPlayerProfile = false;
let orgSelectedSocials = { vk: false, tg: true, yt: false, tt: false };

let teamSearchQuery = "";
let tournamentFilterFormat = "ALL";
let activeTournamentId = null;
let matchTabFilter = "live";
let leaderboardTab = "players";
let organizerPanelTab = "tournaments"; // "tournaments" | "create" | "staff"
let adminPanelTab = "verify"; // "verify" | "official" | "requests" | "users"

// Проверка прав доступа к Панели Организатора
function canUserAccessOrganizerPanel(userObj) {
  if (!userObj) return false;
  if (userObj.isAdmin) return true;
  if (userObj.accountType === "organizer" && userObj.organizerStatus === "verified") return true;
  // Простой игрок, назначенный администратором или судьёй хотя бы одного турнира/организации
  const isAppointedStaff = cloudUsers.some(org =>
    org.accountType === "organizer" &&
    Array.isArray(org.orgStaff) &&
    org.orgStaff.some(s => s.uid === userObj.uid)
  );
  return isAppointedStaff;
}

function getManageableOrganizations(userObj) {
  if (!userObj) return [];
  if (userObj.accountType === "organizer" && userObj.organizerStatus === "verified") return [userObj];
  return cloudUsers.filter(org =>
    org.accountType === "organizer" &&
    Array.isArray(org.orgStaff) &&
    org.orgStaff.some(s => s.uid === userObj.uid)
  );
}

const escapeHTML = (str) => String(str || "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#039;");

function compressPhoneImageToDataUrl(file, maxSize = 260, quality = 0.84) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let w = img.width, h = img.height;
        if (w > h && w > maxSize) { h = Math.round((h * maxSize) / w); w = maxSize; }
        else if (h >= w && h > maxSize) { w = Math.round((w * maxSize) / h); h = maxSize; }
        canvas.width = w; canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = ev.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

let profileEditDraft = null;

function captureProfileFormDraft() {
  const nickEl = document.getElementById("prof-edit-nick");
  if (!nickEl) return;
  profileEditDraft = {
    nick: nickEl.value,
    so2Id: document.getElementById("prof-edit-so2id")?.value ?? "",
    so2ProfileLink: document.getElementById("prof-edit-so2link")?.value ?? "",
    age: document.getElementById("prof-edit-age")?.value ?? "",
    playRole: document.getElementById("prof-edit-role")?.value ?? "",
    bio: document.getElementById("prof-edit-bio")?.value ?? "",
    allowDm: document.getElementById("prof-priv-dm")?.value ?? "all",
    showAge: Boolean(document.getElementById("prof-priv-age")?.checked ?? true),
    showStats: Boolean(document.getElementById("prof-priv-stats")?.checked ?? true),
    showHistory: Boolean(document.getElementById("prof-priv-history")?.checked ?? true)
  };
}

document.getElementById("phonePlayerAvatarInput")?.addEventListener("change", async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file || !currentUser) return;
  captureProfileFormDraft();
  try {
    currentUser.avatar = await compressPhoneImageToDataUrl(file, 260, 0.85);
    saveCurrentUserEverywhere();
    window.showMirrorToast(currentUser.accountType === "organizer" ? "Логотип организации обновлён!" : "Аватарка профиля обновлена!");
  } catch (err) { window.showMirrorToast("Не удалось обработать фото", true); }
  e.target.value = "";
});

document.getElementById("phoneProfileBannerInput")?.addEventListener("change", async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file || !currentUser) return;
  captureProfileFormDraft();
  try {
    currentUser.banner = await compressPhoneImageToDataUrl(file, 960, 0.84);
    saveCurrentUserEverywhere();
    window.showMirrorToast("Баннер профиля установлен!");
  } catch (err) { window.showMirrorToast("Не удалось загрузить баннер", true); }
  e.target.value = "";
});

document.getElementById("phoneClanAvatarInput")?.addEventListener("change", async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file || !currentUser) return;
  try {
    const dataUrl = await compressPhoneImageToDataUrl(file, 260, 0.85);
    const myClan = getPlayerClan(currentUser);
    if (myClan) { myClan.logo = dataUrl; await syncArenaDataToCloud(); renderAllStageSections(); window.showMirrorToast("Логотип клана обновлён!"); }
    else { window._pendingClanLogoDataUrl = dataUrl; const el = document.getElementById("clan-logo-form-preview"); if (el) el.src = dataUrl; }
  } catch (err) { window.showMirrorToast("Ошибка чтения изображения", true); }
});

document.getElementById("phoneClanBannerInput")?.addEventListener("change", async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file || !currentUser) return;
  try {
    const dataUrl = await compressPhoneImageToDataUrl(file, 920, 0.82);
    const myClan = getPlayerClan(currentUser);
    if (myClan) { myClan.banner = dataUrl; await syncArenaDataToCloud(); renderAllStageSections(); window.showMirrorToast("Баннер клана установлен!"); }
  } catch (err) { window.showMirrorToast("Не удалось загрузить баннер клана", true); }
});

window.triggerPhonePlayerAvatarUpload = () => document.getElementById("phonePlayerAvatarInput")?.click();
window.triggerPhoneProfileBannerUpload = () => document.getElementById("phoneProfileBannerInput")?.click();
window.triggerPhoneClanAvatarUpload = () => document.getElementById("phoneClanAvatarInput")?.click();
window.triggerPhoneClanBannerUpload = () => document.getElementById("phoneClanBannerInput")?.click();

const OFFICIAL_SO2_MAPS = ["Sandstone", "Rust", "Pravincia", "Hanami", "Dune", "Breeze", "Prison"];
const getMapBannerUrl = (mapName) => `${encodeURIComponent(mapName || "Sandstone")}.png`;

window.openTabLightbox = (imgSrc) => {
  const bd = document.getElementById("tab-lightbox-backdrop");
  const im = document.getElementById("tab-lightbox-img");
  if (!bd || !im || !imgSrc) return;
  im.src = imgSrc;
  bd.classList.add("open");
};

window.closeTabLightbox = () => {
  const bd = document.getElementById("tab-lightbox-backdrop");
  if (bd) bd.classList.remove("open");
};

window.showMirrorToast = (msg, isError = false) => {
  const cont = document.getElementById("mirror-toast-container");
  if (!cont) return;
  const el = document.createElement("div");
  el.className = "mirror-toast";
  if (isError) el.style.borderLeftColor = "#e11d48";
  el.innerHTML = `<i class="fas ${isError ? 'fa-exclamation-triangle' : 'fa-check-circle'}" style="color:${isError ? '#fb7185' : 'var(--accent-soft)'}; margin-right:7px;"></i> ${escapeHTML(msg)}`;
  cont.appendChild(el);
  setTimeout(() => el.remove(), 3600);
};

function getPlayerClan(userObj) {
  if (!userObj) return null;
  return cloudClans.find(c => c.leaderUid === userObj.uid || (userObj.clanId && c.id === userObj.clanId) || (Array.isArray(c.members) && c.members.some(m => m && m.uid === userObj.uid))) || null;
}

function loadSavedUserSession() {
  try {
    [
      "c6e_stage3_users", "c6e_stage3_clans", "c6e_stage3_tournaments",
      "c6e_stage3_matches", "c6e_stage3_tickets", "c6e_stage3_gchat",
      "c6e_stage3_dms", "c6e_stage3_notifs", "c6e_stage3_current_user"
    ].forEach(k => {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    });
    const cached = localStorage.getItem("c6e_active_user_v29") || sessionStorage.getItem("c6e_active_user_v29");
    if (cached) currentUser = JSON.parse(cached);
  } catch (e) {}
}

function ensureFounderAdminExists() {
  // Founder rights are strictly verified by Firebase Auth UID in Firestore Security Rules.
  const fbUser = auth.currentUser;
  if (!fbUser) return null;
  const emailLower = String(fbUser.email || "").toLowerCase();
  if (emailLower !== FOUNDER_ADMIN_EMAIL) return null;
  let founder = cloudUsers.find(u => u.uid === fbUser.uid);
  if (!founder) {
    founder = {
      uid: fbUser.uid,
      username: "kas",
      email: FOUNDER_ADMIN_EMAIL,
      nick: "Kas",
      accountType: "player",
      isAdmin: true,
      isVerifiedOrganizer: true,
      organizerStatus: "verified",
      so2Id: "C6E-000001",
      so2IdUpdatedAt: 0,
      so2IdChangeRequested: false,
      so2ProfileLink: "https://standoff2.com/profile/C6E-000001",
      age: "18",
      region: detectUserRegionData().label,
      regionFlag: detectUserRegionData().flag,
      playRole: "Капитан (IGL)",
      avatar: "https://api.dicebear.com/7.x/bottts-neutral/svg?seed=KasFounder&backgroundColor=8f0d17",
      banner: "",
      provider: "Firebase Auth",
      clanId: null,
      cp: 0,
      kills: 0,
      deaths: 0,
      wins: 0,
      losses: 0,
      matchesPlayed: 0,
      profileCompleted: true,
      stats: { kd: "0.00", kills: 0, deaths: 0, impact: 0, matchesPlayed: 0, wins: 0, losses: 0 },
      matchHistory: []
    };
    cloudUsers.unshift(founder);
  } else {
    founder.isAdmin = true;
    founder.isVerifiedOrganizer = true;
  }
  return founder;
}

loadSavedUserSession();

// Track last synced JSON snapshots per doc so we only write changed docs and respect Security Rules
const _syncedDocHashes = new Map();
const _privateUnsubs = [];
let _lastGlobalChatAtMs = 0;
let _lastDmAtMs = 0;

function _cleanForFirestore(obj) {
  const copy = JSON.parse(JSON.stringify(obj));
  delete copy.pass; // NEVER store plaintext passwords in Firestore
  return copy;
}

function _stripProtectedUserFields(obj) {
  const copy = _cleanForFirestore(obj);
  ["isAdmin", "isVerifiedOrganizer", "cp", "kills", "deaths", "wins", "losses", "matchesPlayed", "banned"].forEach(k => delete copy[k]);
  return copy;
}

function _stripProtectedClanFields(obj) {
  const copy = _cleanForFirestore(obj);
  ["cp", "wins", "losses", "kills", "deaths", "matchesPlayed"].forEach(k => delete copy[k]);
  return copy;
}

function _isCurrentVerifiedOrg() {
  return Boolean(currentUser && (currentUser.isAdmin || currentUser.isVerifiedOrganizer || currentUser.organizerStatus === "verified"));
}

async function _syncCollectionDiff(colName, items, idField, transformFn, allowFilterFn) {
  if (!auth.currentUser) return;
  for (const item of items) {
    const id = item && item[idField];
    if (!id) continue;
    if (allowFilterFn && !allowFilterFn(item)) continue;
    const payload = transformFn ? transformFn(item) : _cleanForFirestore(item);
    const key = `${colName}/${id}`;
    const serialized = JSON.stringify(payload);
    if (_syncedDocHashes.get(key) === serialized) continue;
    try {
      await setDoc(doc(db, colName, String(id)), payload, { merge: true });
      _syncedDocHashes.set(key, serialized);
    } catch (err) {
      // Blocked by Firestore Security Rules — ignore silently for non-owned items
    }
  }
}

async function syncArenaDataToCloud() {

  const fbUser = auth.currentUser;
  if (!fbUser) return;
  const uid = fbUser.uid;
  const isAdm = Boolean(currentUser && currentUser.isAdmin);
  const isOrg = _isCurrentVerifiedOrg();

  await _syncCollectionDiff(
    "users",
    cloudUsers,
    "uid",
    (u) => (isAdm ? _cleanForFirestore(u) : (u.uid === uid ? _stripProtectedUserFields(u) : _cleanForFirestore(u))),
    (u) => isAdm || isOrg || u.uid === uid
  );
  await _syncCollectionDiff(
    "clans",
    cloudClans,
    "id",
    (c) => (isAdm || isOrg ? _cleanForFirestore(c) : _stripProtectedClanFields(c)),
    (c) => isAdm || isOrg || c.leaderUid === uid
  );
  if (isAdm || isOrg) {
    await _syncCollectionDiff("tournaments", cloudTournaments, "id", _cleanForFirestore);
    await _syncCollectionDiff("matches", cloudMatches, "id", _cleanForFirestore);
  }
  await _syncCollectionDiff(
    "tickets",
    cloudTickets,
    "id",
    (t) => ({ ..._cleanForFirestore(t), uid: t.uid || uid }),
    (t) => isAdm || t.uid === uid
  );
}

function saveCurrentUserEverywhere() {
  if (!currentUser) return;
  const cleanUser = _cleanForFirestore(currentUser);
  currentUser = cleanUser;
  const idx = cloudUsers.findIndex(u => u.uid === currentUser.uid);
  if (idx >= 0) cloudUsers[idx] = currentUser;
  else cloudUsers.push(currentUser);
  try { localStorage.setItem("c6e_active_user_v29", JSON.stringify(currentUser)); } catch (e) {}
  syncArenaDataToCloud();
  updateTopRightPlayerUI();
  renderAllStageSections();
}

function _recordSnapshotHashes(colName, arr, idField) {
  arr.forEach(item => {
    if (item && item[idField]) _syncedDocHashes.set(`${colName}/${item[idField]}`, JSON.stringify(_cleanForFirestore(item)));
  });
}

// Public realtime Firestore listeners
onSnapshot(collection(db, "users"), (snap) => {
  const list = [];
  snap.forEach(d => list.push(normalizeSafeUserObj({ uid: d.id, ...d.data() })));
  cloudUsers = list;
  _recordSnapshotHashes("users", cloudUsers, "uid");
  if (currentUser) {
    const fresh = cloudUsers.find(u => u.uid === currentUser.uid);
    if (fresh) {
      currentUser = normalizeSafeUserObj({ ...currentUser, ...fresh, nick: fresh.nick || currentUser.nick }, auth.currentUser);
      try { localStorage.setItem("c6e_active_user_v29", JSON.stringify(currentUser)); } catch (e) {}
      updateTopRightPlayerUI();
    }
  }
  renderAllStageSections();
}, () => {});

onSnapshot(collection(db, "clans"), (snap) => {
  const list = [];
  snap.forEach(d => list.push({ id: d.id, ...d.data() }));
  cloudClans = list;
  _recordSnapshotHashes("clans", cloudClans, "id");
  _mergeClanAppsAndInvites();
  renderAllStageSections();
}, () => {});

onSnapshot(collection(db, "tournaments"), (snap) => {
  const list = [];
  snap.forEach(d => list.push({ id: d.id, ...d.data() }));
  cloudTournaments = list;
  _recordSnapshotHashes("tournaments", cloudTournaments, "id");
  renderAllStageSections();
}, () => {});

onSnapshot(collection(db, "matches"), (snap) => {
  const list = [];
  snap.forEach(d => list.push({ id: d.id, ...d.data() }));
  cloudMatches = list;
  _recordSnapshotHashes("matches", cloudMatches, "id");
  renderAllStageSections();
}, () => {});

onSnapshot(query(collection(db, "chat_global"), orderBy("createdAt", "asc"), limit(80)), (snap) => {
  const list = [];
  snap.forEach(d => list.push({ id: d.id, ...d.data() }));
  cloudGlobalChat = list;
  if (typeof renderChatSection === "function") renderChatSection();
}, () => {});

function _stopPrivateListeners() {
  while (_privateUnsubs.length) {
    const unsub = _privateUnsubs.pop();
    try { unsub(); } catch (e) {}
  }
}

let cloudClanApplications = [];
let cloudClanInvites = [];

function _mergeClanAppsAndInvites() {
  cloudClans.forEach(c => {
    const liveApps = cloudClanApplications.filter(a => a.clanId === c.id && a.status === "pending");
    const liveInvs = cloudClanInvites.filter(i => i.clanId === c.id && i.status === "pending");
    // Merge live Firestore collection apps with any local fallback without duplicates
    const appMap = new Map();
    liveApps.forEach(a => appMap.set(a.uid, a));
    c.applications = [...appMap.values()];
    const invMap = new Map();
    liveInvs.forEach(i => invMap.set(i.toUid || i.uid, { ...i, uid: i.toUid || i.uid }));
    c.invites = [...invMap.values()];
  });
}

function _startPrivateListeners(uid, isAdm) {
  _stopPrivateListeners();
  let dmSent = [], dmRecv = [];
  const mergeDms = () => {
    const map = new Map();
    [...dmSent, ...dmRecv].forEach(m => map.set(m.id, m));
    cloudDirectMessages = [...map.values()].sort((a, b) => (a.ts || 0) - (b.ts || 0));
    if (typeof updateNotificationsBadgeUI === "function") updateNotificationsBadgeUI();
    if (typeof renderChatSection === "function") renderChatSection();
  };
  _privateUnsubs.push(onSnapshot(query(collection(db, "direct_messages"), where("fromUid", "==", uid)), (snap) => {
    dmSent = [];
    snap.forEach(d => dmSent.push({ id: d.id, ...d.data() }));
    mergeDms();
  }, () => {}));
  _privateUnsubs.push(onSnapshot(query(collection(db, "direct_messages"), where("toUid", "==", uid)), (snap) => {
    dmRecv = [];
    snap.forEach(d => dmRecv.push({ id: d.id, ...d.data() }));
    mergeDms();
  }, () => {}));
  _privateUnsubs.push(onSnapshot(query(collection(db, "notifications"), where("toUid", "==", uid)), (snap) => {
    const list = [];
    snap.forEach(d => list.push({ id: d.id, ...d.data() }));
    cloudNotifications = list.sort((a, b) => (b.ts || 0) - (a.ts || 0));
    if (typeof updateNotificationsBadgeUI === "function") updateNotificationsBadgeUI();
    if (typeof renderNotificationsListModal === "function") renderNotificationsListModal();
  }, () => {}));
  _privateUnsubs.push(onSnapshot(collection(db, "clan_applications"), (snap) => {
    const list = [];
    snap.forEach(d => list.push({ id: d.id, ...d.data() }));
    cloudClanApplications = list;
    _mergeClanAppsAndInvites();
    renderAllStageSections();
  }, () => {}));
  _privateUnsubs.push(onSnapshot(query(collection(db, "clan_invites"), where("toUid", "==", uid)), (snap) => {
    const mine = [];
    snap.forEach(d => mine.push({ id: d.id, ...d.data() }));
    cloudClanInvites = [...cloudClanInvites.filter(x => x.toUid !== uid), ...mine];
    _mergeClanAppsAndInvites();
    renderAllStageSections();
  }, () => {}));
  _privateUnsubs.push(onSnapshot(query(collection(db, "clan_invites"), where("leaderUid", "==", uid)), async (snap) => {
    const led = [];
    snap.forEach(d => led.push({ id: d.id, ...d.data() }));
    cloudClanInvites = [...cloudClanInvites.filter(x => x.leaderUid !== uid), ...led];
    // Auto-finalize accepted invites when captain is online
    for (const inv of led) {
      if (inv.status === "accepted") {
        const cl = cloudClans.find(c => c.id === inv.clanId);
        if (cl && !(cl.members || []).some(m => m.uid === inv.toUid) && (cl.members || []).length < 7) {
          cl.members.push({ uid: inv.toUid, nick: inv.toNick || "Player", so2Id: inv.toSo2Id || "—", role: "Игрок основы" });
          try {
            await setDoc(doc(db, "clans", cl.id), _stripProtectedClanFields(cl), { merge: true });
            await deleteDoc(doc(db, "clan_invites", inv.id));
          } catch (e) {}
        }
      }
    }
    _mergeClanAppsAndInvites();
    renderAllStageSections();
  }, () => {}));
  const ticketRef = isAdm ? collection(db, "tickets") : query(collection(db, "tickets"), where("uid", "==", uid));
  _privateUnsubs.push(onSnapshot(ticketRef, (snap) => {
    const list = [];
    snap.forEach(d => list.push({ id: d.id, ...d.data() }));
    cloudTickets = list;
    _recordSnapshotHashes("tickets", cloudTickets, "id");
    renderAllStageSections();
  }, () => {}));
}

onAuthStateChanged(auth, async (fbUser) => {
  if (!fbUser) {
    _stopPrivateListeners();
    if (currentUser) {
      currentUser = null;
      try {
        localStorage.removeItem("c6e_active_user_v29");
        sessionStorage.removeItem("c6e_active_user_v29");
      } catch (e) {}
      updateTopRightPlayerUI();
      renderAllStageSections();
    }
    return;
  }

  const emailLower = String(fbUser.email || "").toLowerCase();
  const isFounderEmail = emailLower === FOUNDER_ADMIN_EMAIL;
  let existing = null;
  try {
    const snap = await getDoc(doc(db, "users", fbUser.uid));
    if (snap.exists()) existing = { uid: fbUser.uid, ...snap.data() };
  } catch (e) {}
  if (!existing) existing = cloudUsers.find(u => u.uid === fbUser.uid) || null;

  if (!existing && isFounderEmail) {
    existing = ensureFounderAdminExists();
    if (existing) {
      try { await setDoc(doc(db, "users", fbUser.uid), _cleanForFirestore(existing), { merge: true }); } catch (e) {}
    }
  }
  if (existing) {
    const needsHeal = !existing.nick || existing.nick === "undefined" || !existing.stats;
    existing = normalizeSafeUserObj(existing, fbUser);
    if (isFounderEmail) {
      existing.isAdmin = true;
      existing.hasDevBadge = true;
      existing.isVerifiedOrganizer = true;
    }
    if (needsHeal) {
      try { await setDoc(doc(db, "users", fbUser.uid), _cleanForFirestore(existing), { merge: true }); } catch (e) {}
    }
    const idx = cloudUsers.findIndex(u => u.uid === fbUser.uid);
    if (idx >= 0) cloudUsers[idx] = existing;
    else cloudUsers.push(existing);
    currentUser = existing;
    try { localStorage.setItem("c6e_active_user_v29", JSON.stringify(currentUser)); } catch (e) {}
    updateTopRightPlayerUI();
    if (window.location.pathname === "/authorization" || document.body.classList.contains("on-login-route")) {
      activateRouteView("/feed", false);
    }
  }
  _startPrivateListeners(fbUser.uid, Boolean(isFounderEmail || (existing && existing.isAdmin)));
  renderAllStageSections();
});

window.toggleGlassDropdown = (id, ev) => {
  if (ev) ev.stopPropagation();
  document.querySelectorAll(".glass-select-wrap.open").forEach(el => { if (el.id !== id) el.classList.remove("open"); });
  const wrap = document.getElementById(id);
  if (wrap) wrap.classList.toggle("open");
};

window.selectGlassDropdownOption = (wrapId, inputId, labelId, value, callbackName = null) => {
  const inp = document.getElementById(inputId);
  const lbl = document.getElementById(labelId);
  const wrap = document.getElementById(wrapId);
  if (inp) inp.value = value;
  if (lbl) lbl.innerText = value;
  if (wrap) wrap.classList.remove("open");
  if (callbackName && typeof window[callbackName] === "function") window[callbackName](value);
};

document.addEventListener("click", () => {
  document.querySelectorAll(".glass-select-wrap.open").forEach(el => el.classList.remove("open"));
});

// ============================================================================
// 1. ШАПКА САЙТА (ПРАВЫЙ ВЕРХНИЙ УГОЛ)
// ============================================================================
function updateTopRightPlayerUI() {
  const avEl = document.getElementById("top-player-avatar");
  const dotEl = document.getElementById("top-player-dot");
  const nickEl = document.getElementById("top-player-nick");
  const subEl = document.getElementById("top-player-sub");
  if (!avEl || !nickEl || !subEl || !dotEl) return;

  if (currentUser) {
    avEl.src = currentUser.avatar || `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${encodeURIComponent(currentUser.nick)}`;
    nickEl.innerText = currentUser.nick;
    if (currentUser.accountType === "organizer") {
      subEl.innerText = currentUser.orgName ? currentUser.orgName : "Организатор";
    } else {
      const clan = getPlayerClan(currentUser);
      subEl.innerText = clan ? `[${clan.tag}] ${clan.name}` : "";
    }
    dotEl.classList.remove("guest");
  } else {
    avEl.src = "https://api.dicebear.com/7.x/bottts-neutral/svg?seed=GuestC6E";
    nickEl.innerText = "Гость";
    subEl.innerText = "";
    dotEl.classList.add("guest");
  }
}

window.handleTopProfileClick = () => {
  if (!currentUser) window.goRoute("/authorization");
  else { viewedProfileUid = null; window.goRoute("/profile"); }
};

// ============================================================================
// 2. ОКНО «ЕЩЕ» (9 ТОЧЕК) + ПАРАМЕТРЫ ТЕМ И ПАНЕЛИ ОРГАНИЗАТОРА/АДМИНА
// ============================================================================
function getExtraSectionsForUser() {
  const list = [
    { key: "profile", route: "/profile", title: currentUser?.accountType === "organizer" ? "Профиль организации" : "Профиль игрока", sub: "Личный кабинет", icon: "fa-id-badge" }
  ];
  if (!currentUser || currentUser.accountType !== "organizer") {
    list.push({ key: "clan", route: "/clan", title: "Профиль клана", sub: "Управление и состав", icon: "fa-shield-alt" });
  }
  if (canUserAccessOrganizerPanel(currentUser)) {
    list.push({ key: "organizer", route: "/organizer", title: "Панель организатора", sub: "Турниры, сетки и судьи", icon: "fa-trophy" });
  }
  list.push(
    { key: "messages", route: "/chat", title: "Сообщения", sub: "Личные переписки", icon: "fa-envelope" },
    { key: "rules", route: "/rules", title: "Регламент арены", sub: "Правила Standoff 2", icon: "fa-book-open" },
    { key: "support", route: "/support", title: "Тех. поддержка", sub: "Тикеты и помощь 24/7", icon: "fa-headset" }
  );
  if (currentUser && currentUser.isAdmin) {
    list.push({ key: "admin", route: "/admin", title: "Админ-панель платформы", sub: "Верификация и Official", icon: "fa-user-shield" });
  }
  return list;
}

function renderGlassMorePopupTiles() {
  const box = document.getElementById("glass-more-tiles-container");
  if (box) {
    box.innerHTML = getExtraSectionsForUser().map(item => `
      <button type="button" class="glass-more-tile" onclick="window.openExtraGlassSection('${item.key}')">
        <div class="glass-tile-icon"><i class="fas ${item.icon}"></i></div>
        <div>
          <div style="font-family:var(--font-display); font-size:11px; font-weight:800; color:#fff;">${escapeHTML(item.title)}</div>
          <div style="font-size:10px; color:var(--white-dim); margin-top:2px;">${escapeHTML(item.sub)}</div>
        </div>
      </button>
    `).join("");
  }

}

window.toggleGlassMoreModal = (ev = null) => {
  if (ev && typeof ev.stopPropagation === "function") ev.stopPropagation();
  const bd = document.getElementById("glass-more-backdrop");
  if (!bd) return;
  renderGlassMorePopupTiles();
  bd.classList.toggle("open");
};
window.closeGlassMoreModal = () => { const bd = document.getElementById("glass-more-backdrop"); if (bd) bd.classList.remove("open"); };

let mobileDockExpanded = false;

window.collapseMobileDock = () => {
  mobileDockExpanded = false;
  const dock = document.getElementById("mirror-bottom-nav");
  if (dock) dock.classList.remove("is-expanded");
};

window.handleMobileCenterHubTap = (ev) => {
  if (ev) ev.stopPropagation();
  const dock = document.getElementById("mirror-bottom-nav");
  if (!mobileDockExpanded) {
    mobileDockExpanded = true;
    if (dock) dock.classList.add("is-expanded");
    return;
  }
  window.toggleGlassMoreModal(ev);
};

document.addEventListener("click", (ev) => {
  if (!mobileDockExpanded) return;
  const dock = document.getElementById("mirror-bottom-nav");
  if (dock && !dock.contains(ev.target)) {
    window.collapseMobileDock();
  }
});

window.openGlobalChatOnly = () => {
  if (!currentUser) return window.goRoute("/authorization");
  window.closeGlassMoreModal();
  window.collapseMobileDock();
  activeChatMode = "global";
  window.goRoute("/chat");
};

window.openDirectMessagesOnly = () => {
  if (!currentUser) return window.goRoute("/authorization");
  window.closeGlassMoreModal();
  window.collapseMobileDock();
  activeChatMode = "dm";
  window.goRoute("/chat");
};

window.openExtraGlassSection = (secKey) => {
  window.closeGlassMoreModal();
  if (secKey === "profile") { viewedProfileUid = null; return window.goRoute("/profile"); }
  if (secKey === "clan") { viewedClanId = null; return window.goRoute("/clan"); }
  if (secKey === "organizer") return window.goRoute("/organizer");
  if (secKey === "messages" || secKey === "chat") return window.openDirectMessagesOnly();
  selectedExtraSectionKey = secKey;
  if (!currentUser) {
    window.showMirrorToast("Войдите или зарегистрируйтесь!", true);
    return activateRouteView("/authorization", true);
  }
  activateRouteView(`/${secKey}`, true);
};

// ============================================================================
// 3. МАРШРУТИЗАЦИЯ ЧИСТЫХ URL
// ============================================================================
const ALL_ROUTES = [
  "/feed", "/profile", "/teams", "/leaderboard", "/clan", "/tournaments",
  "/organizer", "/matches", "/schedule", "/authorization", "/login",
  "/chat", "/rules", "/support", "/admin"
];

let selectedExtraSectionKey = "rules";

function normalizeRouteAlias(rawRoute) {
  if (!rawRoute || rawRoute === "/" || rawRoute === "/index.html" || rawRoute === "/home") return "/feed";
  if (rawRoute === "/login" || rawRoute === "/auth" || rawRoute === "/register") return "/authorization";
  return ALL_ROUTES.includes(rawRoute) ? rawRoute : "/feed";
}

function getRepoBasePrefix() {
  let p = window.location.pathname || "/";
  if (p.endsWith("/index.html")) p = p.slice(0, p.length - 11);
  for (const r of ALL_ROUTES) { if (p.endsWith(r)) return p.slice(0, p.length - r.length); }
  return p.replace(/\/+$/, "");
}

function detectInitialRoute() {
  const p = (window.location.pathname || "/").replace(/\/+$/, "");
  if (p.endsWith("/index.html") || p === "" || p === "/") return "/feed";
  for (const r of ALL_ROUTES) {
    if (p === r || p.endsWith(r)) {
      if (["/rules", "/support", "/admin"].includes(r)) selectedExtraSectionKey = r.slice(1);
      return normalizeRouteAlias(r);
    }
  }
  return "/feed";
}

window.goRoute = (route, ev = null) => {
  if (ev && typeof ev.preventDefault === "function") ev.preventDefault();
  window.closeGlassMoreModal();
  if (window.collapseMobileDock) window.collapseMobileDock();
  const target = normalizeRouteAlias(route);
  if (!currentUser && target !== "/feed" && target !== "/authorization") {
    window.showMirrorToast("Войдите или зарегистрируйтесь, чтобы продолжить!", true);
    return activateRouteView("/authorization", true);
  }
  activateRouteView(target, true);
};

function activateRouteView(route, pushHistory = true) {
  const cleanRoute = normalizeRouteAlias(route);
  currentRoute = cleanRoute;
  document.body.classList.toggle("on-login-route", cleanRoute === "/authorization");
  if (["/rules", "/support", "/admin"].includes(cleanRoute)) selectedExtraSectionKey = cleanRoute.slice(1);

  try {
    const base = getRepoBasePrefix();
    const nextUrl = `${base}${cleanRoute}`;
    if (pushHistory && window.location.pathname !== nextUrl) window.history.pushState({ route: cleanRoute }, "", nextUrl);
    else window.history.replaceState({ route: cleanRoute }, "", nextUrl);
  } catch (e) {}

  const mapSec = {
    "/feed": "sec-home", "/profile": "sec-profile", "/teams": "sec-teams",
    "/leaderboard": "sec-leaderboard", "/clan": "sec-clan", "/tournaments": "sec-tournaments",
    "/organizer": "sec-organizer", "/matches": "sec-matches", "/schedule": "sec-schedule",
    "/authorization": "sec-login", "/chat": "sec-chat", "/rules": "sec-more", "/support": "sec-more", "/admin": "sec-more"
  };

  document.querySelectorAll(".stage-section").forEach(s => s.classList.remove("active"));
  const secEl = document.getElementById(mapSec[cleanRoute] || "sec-home");
  if (secEl) secEl.classList.add("active");

  document.querySelectorAll("#mirror-bottom-nav [data-route], #desktop-top-nav [data-route]").forEach(btn => {
    btn.classList.toggle("active", btn.getAttribute("data-route") === cleanRoute);
  });

  renderAllStageSections(true);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

window.addEventListener("popstate", () => {
  const r = detectInitialRoute();
  if (!currentUser && r !== "/feed" && r !== "/authorization") activateRouteView("/authorization", false);
  else activateRouteView(r, false);
});

let _renderRafId = null;
function _renderActiveRouteNow() {
  _renderRafId = null;
  updateTopRightPlayerUI();
  updateNotificationsBadgeUI();
  switch (currentRoute) {
    case "/feed": renderMainShowcaseSection(); break;
    case "/authorization": renderLoginSection(); break;
    case "/profile": renderPlayerProfileSection(); break;
    case "/teams": renderTeamsSearchSection(); break;
    case "/leaderboard": renderLeaderboardSection(); break;
    case "/clan": renderClanProfileSection(); break;
    case "/tournaments": renderTournamentsSection(); break;
    case "/organizer": renderOrganizerPanelSection(); break;
    case "/matches": renderMatchesSection(); break;
    case "/schedule": renderScheduleSection(); break;
    case "/chat": renderChatSection(); break;
    case "/rules":
    case "/support":
    case "/admin": renderExtraSections(); break;
    default: renderMainShowcaseSection(); break;
  }
}
function renderAllStageSections(immediate = false) {
  if (immediate) {
    if (_renderRafId) { cancelAnimationFrame(_renderRafId); _renderRafId = null; }
    return _renderActiveRouteNow();
  }
  if (_renderRafId) return;
  _renderRafId = requestAnimationFrame(_renderActiveRouteNow);
}

// ============================================================================
// 4. ГЛАВНЫЙ РАЗДЕЛ (/feed) С РЕКЛАМНЫМ ЩИТКОМ
// ============================================================================

// ============================================================================
// V22: НАСТРОЙКИ РАЗРАБОТЧИКА (CMS) И КЛИКАБЕЛЬНЫЙ LIVE-БАННЕР НА ГЛАВНОЙ
// ============================================================================
function getDevSiteConfig() {
  const defaults = {
    adEnabled: true,
    adTitle: "Здесь могла бы быть ваша реклама",
    adSub: "Рекламный щит • Cyber 6 Tournament",
    adUrl: "https://t.me/kascheff",
    newsBadge: "ОБТ • 1 ДЕКАБРЯ",
    newsTitle: "СТАРТ CYBER 6 TOURNAMENT",
    newsText: "Открытие платформы, верификация организаторов и первые кубки на Gold.",
    maintenanceBanner: ""
  };
  try {
    const saved = JSON.parse(localStorage.getItem("c6e_dev_site_config") || "null");
    return saved ? { ...defaults, ...saved } : defaults;
  } catch (e) {
    return defaults;
  }
}

function getMatchSideName(side) {
  if (!side) return "TBD";
  if (typeof side === "string") return side;
  return side.name || side.nick || "TBD";
}

function getMatchSideAvatar(side, fallbackSeed = "Team") {
  if (side && typeof side === "object" && side.avatar) return side.avatar;
  const label = getMatchSideName(side);
  const clan = cloudClans.find(c => label.includes(c.name) || (c.tag && label.includes(`[${c.tag}]`)));
  if (clan && (clan.logo || clan.avatar)) return clan.logo || clan.avatar;
  return `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${encodeURIComponent(label || fallbackSeed)}&backgroundColor=8f0d17`;
}

window.openLiveMatchFromBanner = (tournamentId, matchId) => {
  if (tournamentId) {
    activeTournamentId = tournamentId;
    tournamentDetailTab = "bracket";
    if (matchId) activeControlMatchId = matchId;
    window.goRoute("/tournaments");
    if (matchId && typeof window.openMatchControlRoom === "function") {
      setTimeout(() => window.openMatchControlRoom(matchId), 40);
    }
    return;
  }
  window.goRoute("/tournaments");
};

function getAdBillboardHTML() {
  const cfg = getDevSiteConfig();
  const maint = cfg.maintenanceBanner
    ? `<div class="mirror-card" style="padding:12px 16px; margin-bottom:12px; border-color:rgba(225,29,72,0.45); display:flex; align-items:center; gap:10px;"><i class="fas fa-tools" style="color:#fb7185;"></i><span style="font-size:12px; color:#ffffff; font-weight:700;">${escapeHTML(cfg.maintenanceBanner)}</span></div>`
    : "";
  if (!cfg.adEnabled) return maint;
  return `${maint}
    <div class="ad-billboard-strip">
      <div class="ad-billboard-left">
        <div class="ad-emblem-badge" aria-hidden="true">
          <i class="fas fa-bullhorn" style="color:var(--accent-soft); font-size:14px;"></i>
        </div>
        <div>
          <div class="ad-billboard-title">${escapeHTML(cfg.adTitle)}</div>
          <div class="ad-billboard-sub">${escapeHTML(cfg.adSub)}</div>
        </div>
      </div>
      <a class="ad-order-btn" href="${escapeHTML(cfg.adUrl || '#')}" ${cfg.adUrl && cfg.adUrl.startsWith('http') ? 'target="_blank" rel="noopener"' : 'onclick="event.preventDefault()"'}>Заказать</a>
    </div>
  `;
}

function renderMainShowcaseSection() {
  const root = document.getElementById("home-showcase-root");
  if (!root) return;

  const playersCount = cloudUsers.filter(u => u.accountType !== "organizer").length;
  const clansCount = cloudClans.length;
  const liveMatchesCount = cloudMatches.filter(m => m.status === "live").length;
  const finishedMatchesCount = cloudMatches.filter(m => m.status === "finished").length;
  const totalGoldPayout = cloudTournaments.reduce((sum, t) => sum + ((t.payoutPaid || t.status === "finished") ? (parseInt(t.prizeGold, 10) || 0) : 0), 0);

  const statGridHTML = `
    <div class="feed-stat-grid-2row">
      <div class="feed-stat-box"><div><div class="feed-stat-lbl">LIVE МАТЧЕЙ</div><div class="feed-stat-num">${liveMatchesCount}</div><div class="feed-stat-sub">Идут прямо сейчас</div></div><div class="stat-custom-emblem">${getStatCustomEmblemSVG("live")}</div></div>
      <div class="feed-stat-box"><div><div class="feed-stat-lbl">ИГРОКОВ</div><div class="feed-stat-num">${playersCount}</div><div class="feed-stat-sub">Участники платформы</div></div><div class="stat-custom-emblem">${getStatCustomEmblemSVG("players")}</div></div>
      <div class="feed-stat-box"><div><div class="feed-stat-lbl">КЛАНОВ</div><div class="feed-stat-num">${clansCount}</div><div class="feed-stat-sub">Команды Standoff 2</div></div><div class="stat-custom-emblem">${getStatCustomEmblemSVG("clans")}</div></div>
      <div class="feed-stat-box"><div><div class="feed-stat-lbl">СЫГРАНО МАТЧЕЙ</div><div class="feed-stat-num">${finishedMatchesCount}</div><div class="feed-stat-sub">Официальные протоколы</div></div><div class="stat-custom-emblem">${getStatCustomEmblemSVG("matches")}</div></div>
      <div class="feed-stat-box"><div><div class="feed-stat-lbl">ВЫПЛАТЫ</div><div class="feed-stat-num" style="color:var(--accent-soft);">${totalGoldPayout} Gold</div><div class="feed-stat-sub">Призовые фонды турниров</div></div><div class="stat-custom-emblem">${getStatCustomEmblemSVG("gold")}</div></div>
    </div>
  `;

  const devCfg = getDevSiteConfig();

  root.innerHTML = `
    ${getAdBillboardHTML()}
    <div class="mirror-card" style="padding:32px 26px; text-align:left; margin-bottom:16px;">
      <div style="margin-bottom:14px;">
        <span class="crimson-live-badge"><span class="crimson-dot-pulse"></span> STANDOFF 2 • CYBER 6</span>
      </div>
      <h1 style="font-family:var(--font-display); font-size:clamp(22px, 3.6vw, 34px); font-weight:700; line-height:1.18; letter-spacing:0.4px; color:#ffffff; max-width:780px; margin-bottom:12px;">
        Cyber 6 Tournament — киберспортивная площадка по <span style="color:var(--accent-soft);">Standoff 2</span>
      </h1>
      <p style="font-size:14px; color:var(--white-soft); max-width:620px; line-height:1.65; margin-bottom:22px;">
        Командные профили, рейтинг Cyber Points, поиск составов и новая турнирная экосистема CYBER 6 Organization.
      </p>
      <div style="display:flex; gap:10px; flex-wrap:wrap;">
        ${!currentUser
          ? `<button type="button" class="auth-submit-btn" style="width:auto; min-width:180px; padding:13px 30px;" onclick="window.goRoute('/authorization')">Начать</button>`
          : `<button type="button" class="auth-submit-btn" style="width:auto; padding:12px 24px;" onclick="window.goRoute('/tournaments')">Турниры</button>`}
        <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:12px 22px;" onclick="window.goRoute('/teams')">Команды</button>
        <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:12px 22px;" onclick="window.goRoute('/leaderboard')">Таблица лидеров</button>
      </div>
    </div>

    <div style="margin-bottom:16px;">${statGridHTML}</div>

    <div class="mirror-card" style="padding:22px 24px;">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:6px;">
        <span style="font-family:var(--font-display); font-size:14px; font-weight:700; letter-spacing:0.6px;">Новости и анонсы</span>
        <span class="glass-pill-badge">CYBER 6</span>
      </div>
      <div class="news-banners-grid">
        <div class="news-banner-card">
          <span class="glass-pill-badge" style="align-self:flex-start;">${escapeHTML(devCfg.newsBadge)}</span>
          <div>
            <div style="font-family:var(--font-display); font-size:15px; font-weight:700; margin-bottom:5px;">${escapeHTML(devCfg.newsTitle)}</div>
            <div style="font-size:12.5px; color:var(--white-soft); line-height:1.5;">${escapeHTML(devCfg.newsText)}</div>
          </div>
        </div>
        <div class="news-banner-card">
          <span class="glass-pill-badge" style="align-self:flex-start;">CYBER POINTS</span>
          <div>
            <div style="font-family:var(--font-display); font-size:15px; font-weight:700; margin-bottom:5px;">Рейтинг игроков и кланов</div>
            <div style="font-size:12.5px; color:var(--white-soft); line-height:1.5;">Создавайте кланы, набирайте состав и поднимайтесь в рейтинге CYBER 6.</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// 5. ПРОФИЛЬ ИГРОКА И ПРОФИЛЬ ОРГАНИЗАТОРА (/profile)
// ============================================================================
window.viewPlayerProfile = (uid) => {
  viewedProfileUid = (currentUser && uid === currentUser.uid) ? null : uid;
  isEditingPlayerProfile = false;
  window.goRoute("/profile");
};

window.toggleOrgSocialChoice = (key) => {
  orgSelectedSocials[key] = !orgSelectedSocials[key];
  renderPlayerProfileSection();
};

window.toggleSubscribeToOrg = (orgUid) => {
  if (!currentUser) return window.goRoute("/authorization");
  const org = cloudUsers.find(u => u.uid === orgUid);
  if (!org) return;
  org.subscribers = Array.isArray(org.subscribers) ? org.subscribers : [];
  const idx = org.subscribers.indexOf(currentUser.uid);
  if (idx >= 0) {
    org.subscribers.splice(idx, 1);
    window.showMirrorToast(`Вы отписались от организации ${org.orgName || org.nick}.`);
  } else {
    org.subscribers.push(currentUser.uid);
    window.showMirrorToast(`Вы подписались на организацию ${org.orgName || org.nick}!`);
  }
  syncArenaDataToCloud();
  renderAllStageSections();
};

window.submitOrganizerVerificationForm = (e) => {
  e.preventDefault();
  if (!currentUser) return;
  const orgName = (document.getElementById("org-ver-name")?.value || "").trim();
  const honestAgree = Boolean(document.getElementById("org-ver-honest")?.checked);
  if (!orgName) return window.showMirrorToast("Укажите полное название организации!", true);
  if (!honestAgree) return window.showMirrorToast("Необходимо принять обязательство честных турниров и выдачи призовых!", true);

  const socials = {};
  ["vk", "tg", "yt", "tt"].forEach(k => {
    if (orgSelectedSocials[k]) {
      const val = (document.getElementById(`org-soc-${k}`)?.value || "").trim();
      if (val) socials[k] = val.startsWith("http") ? val : `https://${val}`;
    }
  });
  if (Object.keys(socials).length === 0) {
    return window.showMirrorToast("Выберите и укажите ссылку хотя бы на одну соцсеть (VK, TG, YouTube или TikTok)!", true);
  }

  currentUser.orgName = orgName;
  currentUser.orgSocials = socials;
  currentUser.organizerStatus = "pending";
  currentUser.profileCompleted = true;
  currentUser.subscribers = currentUser.subscribers || [];
  currentUser.orgStaff = currentUser.orgStaff || [];
  isEditingPlayerProfile = false;

  saveCurrentUserEverywhere();
  window.showMirrorToast("Заявка на верификацию организации отправлена Администрации!");
};

function renderOrganizerProfileView(targetOrg, isOwnProfile) {
  const root = document.getElementById("profile-stage-root");
  const isVerified = targetOrg.organizerStatus === "verified";
  const isPending = targetOrg.organizerStatus === "pending";
  const needVerificationForm = isOwnProfile && (!targetOrg.orgName || targetOrg.organizerStatus === "unverified" || isEditingPlayerProfile);
  const bannerInlineStyle = targetOrg.banner ? `background-image: url('${escapeHTML(targetOrg.banner)}');` : "";
  const orgTournaments = cloudTournaments.filter(t => t.organizerUid === targetOrg.uid);
  const subs = Array.isArray(targetOrg.subscribers) ? targetOrg.subscribers : [];
  const isSubbed = currentUser && subs.includes(currentUser.uid);
  const socialsObj = targetOrg.orgSocials || {};
  const socialKeys = Object.keys(socialsObj).filter(k => Boolean(socialsObj[k]));

  root.innerHTML = `
    ${!isOwnProfile ? `
      <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:8px 16px; font-size:10.5px; margin-bottom:14px;" onclick="window.viewPlayerProfile('${currentUser.uid}')">
        ← Вернуться в мой профиль
      </button>
    ` : ''}

    ${needVerificationForm ? `
      <div class="mirror-card" style="margin-bottom:18px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
          <div style="font-family:var(--font-display); font-size:13px; font-weight:900; color:#ffffff;">ЗАЯВКА НА ВЕРИФИКАЦИЮ ОРГАНИЗАТОРА</div>
          <span class="glass-pill-badge">CYBER 6 VERIFICATION</span>
        </div>

        <form onsubmit="window.submitOrganizerVerificationForm(event)">
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:12px; margin-bottom:12px;">
            <div class="auth-form-group" style="margin:0;">
              <label class="auth-label">Ник Организатора</label>
              <input type="text" class="auth-input" style="padding-left:14px;" value="${escapeHTML(targetOrg.nick)}" readonly disabled>
            </div>
            <div class="auth-form-group" style="margin:0;">
              <label class="auth-label">Полное название организации</label>
              <input type="text" id="org-ver-name" class="auth-input" style="padding-left:14px;" value="${escapeHTML(targetOrg.orgName || '')}" placeholder="Например: APEX Esports League" required>
            </div>
          </div>

          <div class="auth-label" style="margin-bottom:6px;">Выберите соцсети организации (минимум 1, можно все 4):</div>
          <div class="social-toggle-grid">
            ${["vk", "tg", "yt", "tt"].map(k => {
              const m = getSocialPlatformMeta(k);
              return `<button type="button" class="social-toggle-chip ${orgSelectedSocials[k] ? 'active' : ''}" onclick="window.toggleOrgSocialChoice('${k}')"><i class="${m.icon}" style="color:${m.color};"></i> ${m.name}</button>`;
            }).join("")}
          </div>

          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:10px; margin-bottom:12px;">
            ${["vk", "tg", "yt", "tt"].filter(k => orgSelectedSocials[k]).map(k => {
              const m = getSocialPlatformMeta(k);
              return `
                <div class="auth-form-group" style="margin:0;">
                  <label class="auth-label">Ссылка на ${m.name}</label>
                  <input type="text" id="org-soc-${k}" class="auth-input" style="padding-left:14px;" value="${escapeHTML(socialsObj[k] || '')}" placeholder="https://..." required>
                </div>
              `;
            }).join("")}
          </div>

          <label class="auth-remember-lbl" style="display:flex; align-items:flex-start; gap:9px; padding:12px; border-radius:12px; background:rgba(255,255,255,0.03); border:1px solid var(--edge-light); margin-bottom:14px; font-size:11.5px; line-height:1.45;">
            <input type="checkbox" id="org-ver-honest" checked style="margin-top:3px;">
            <span>Подтверждаю, что наша организация проводит честные турниры и гарантирует своевременную выдачу призовых в соответствии с регламентом <b>${OFFICIAL_SPONSOR_NAME}</b>.</span>
          </label>

          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:11px 16px;" onclick="window.triggerPhonePlayerAvatarUpload()"><i class="fas fa-camera" style="color:var(--accent-soft);"></i> Логотип</button>
            <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:11px 16px;" onclick="window.triggerPhoneProfileBannerUpload()"><i class="fas fa-image" style="color:var(--accent-soft);"></i> Баннер</button>
            <button type="submit" class="auth-submit-btn" style="flex:1; min-width:210px;">ПОДАТЬ ЗАЯВКУ НА ВЕРИФИКАЦИЮ</button>
          </div>
        </form>
      </div>
    ` : ''}

    <!-- ПРОФИЛЬ ОРГАНИЗАТОРА -->
    <div class="mirror-card" style="margin-bottom:16px;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:14px;">
        <span class="crimson-live-badge"><span class="crimson-dot-pulse"></span> ОРГАНИЗАТОР ТУРНИРОВ</span>
        <div style="display:flex; gap:7px; flex-wrap:wrap;">
          ${isOwnProfile && isVerified ? `
            <button type="button" class="auth-submit-btn" style="width:auto; padding:7px 14px; font-size:10px;" onclick="window.goRoute('/organizer')">
              <i class="fas fa-trophy"></i> Панель организатора
            </button>
          ` : ''}
          ${isOwnProfile ? `
            <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:7px 13px; font-size:10px;" onclick="window.toggleEditPlayerProfile(${!isEditingPlayerProfile})">
              <i class="fas fa-cog"></i> Настройки
            </button>
            <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:7px 11px; font-size:10px; color:#fb7185;" onclick="window.logoutCurrentUser()"><i class="fas fa-sign-out-alt"></i></button>
          ` : ''}
        </div>
      </div>

      <div class="profile-hero-banner" style="${bannerInlineStyle}; margin-bottom:16px;">
        ${isOwnProfile ? `
          <button type="button" class="banner-upload-chip" onclick="window.triggerPhoneProfileBannerUpload()">
            <i class="fas fa-image" style="color:var(--accent-soft);"></i> Баннер организации
          </button>
        ` : ''}

        <div class="profile-top-row" style="margin-top:8px;">
          <div class="so2-avatar-stage esports-avatar-frame" ${isOwnProfile ? 'onclick="window.triggerPhonePlayerAvatarUpload()"' : ''}>
            <img src="${escapeHTML(targetOrg.avatar)}" alt="Org Logo">
            ${isOwnProfile ? `<div class="so2-avatar-upload-badge"><i class="fas fa-camera"></i></div>` : ''}
          </div>

          <div style="flex:1; min-width:200px;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
              ${isVerified
                ? `<span class="verified-org-check">${getVerifiedOrgCheckSVG(13)} ВЕРИФИЦИРОВАННЫЙ ОРГАНИЗАТОР</span>`
                : `<span class="glass-pill-badge" style="color:var(--accent-soft);">${isPending ? 'НА ПРОВЕРКЕ ВЕРИФИКАЦИИ' : 'ТРЕБУЕТСЯ ВЕРИФИКАЦИЯ'}</span>`}
              <span class="glass-pill-badge">ПОДПИСЧИКОВ: ${subs.length}</span>
            </div>

            <h2 style="font-family:var(--font-display); font-size:23px; font-weight:900; color:#ffffff; line-height:1.15;">
              ${escapeHTML(targetOrg.orgName || "Название организации не указано")}
            </h2>
            <div style="font-size:12px; color:var(--white-soft); margin-top:4px;">
              Организатор: <b>${escapeHTML(targetOrg.nick)}</b> • Проведено турниров: <b>${orgTournaments.length}</b>
            </div>

            ${socialKeys.length > 0 ? `
              <div class="org-socials-row">
                ${socialKeys.map(k => {
                  const m = getSocialPlatformMeta(k);
                  return `<a href="${escapeHTML(socialsObj[k])}" target="_blank" rel="noopener" class="org-social-emblem-btn"><i class="${m.icon}" style="color:${m.color}; font-size:13px;"></i> ${m.name}</a>`;
                }).join("")}
              </div>
            ` : ''}

            ${!isOwnProfile ? `
              <div style="margin-top:12px;">
                <button type="button" class="${isSubbed ? 'social-auth-btn' : 'auth-submit-btn'}" style="width:auto; padding:9px 20px; font-size:10.5px;" onclick="window.toggleSubscribeToOrg('${targetOrg.uid}')">
                  ${isSubbed ? '✓ Вы подписаны на организацию' : '+ Подписаться на организацию'}
                </button>
              </div>
            ` : ''}
          </div>
        </div>
      </div>

      <!-- ИСТОРИЯ ПРОВЕДЁННЫХ ТУРНИРОВ ОРГАНИЗАЦИИ -->
      <div>
        <div style="font-family:var(--font-display); font-size:12px; font-weight:900; color:#ffffff; letter-spacing:1px; margin-bottom:10px;">
          ИСТОРИЯ ТУРНИРОВ ОРГАНИЗАЦИИ (${orgTournaments.length})
        </div>
        ${orgTournaments.length === 0 ? `
          <div class="glass-subcard" style="text-align:center; padding:22px; font-size:12px; color:var(--white-dim);">
            Организация пока не провела ни одного турнира. ${isOwnProfile && isVerified ? 'Создайте первый турнир в Панели организатора.' : ''}
          </div>
        ` : `
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(250px, 1fr)); gap:10px;">
            ${orgTournaments.map(t => `
              <div class="glass-subcard" style="cursor:pointer;" onclick="window.openTournamentDetails('${t.id}')">
                <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
                  <span class="glass-pill-badge">${escapeHTML(t.format)}</span>
                  <span style="font-family:var(--font-display); font-size:11px; color:var(--accent-soft); font-weight:800;">${escapeHTML(t.prizeGold)} Gold</span>
                </div>
                <div style="font-family:var(--font-display); font-size:13.5px; font-weight:900;">${escapeHTML(t.name)}</div>
                <div style="font-size:11px; color:var(--white-dim); margin-top:4px;">Статус: ${t.status === 'finished' ? 'Завершён' : 'Открыт'} • ${escapeHTML(t.startDate)}</div>
              </div>
            `).join("")}
          </div>
        `}
      </div>
    </div>
  `;
}

function canCurrentUserDmTarget(targetUser) {
  if (!currentUser || !targetUser || targetUser.uid === currentUser.uid) return false;
  if (currentUser.isAdmin) return true;
  const mode = targetUser.privacy?.allowDm || "all";
  if (mode === "none") return false;
  if (mode === "clan") {
    const myC = getPlayerClan(currentUser);
    const tgC = getPlayerClan(targetUser);
    return Boolean(myC && tgC && myC.id === tgC.id);
  }
  return true;
}

function renderPlayerProfileSection() {
  const root = document.getElementById("profile-stage-root");
  if (!root || !currentUser) return;

  const targetUser = viewedProfileUid ? (cloudUsers.find(u => u.uid === viewedProfileUid) || currentUser) : currentUser;
  const isOwnProfile = targetUser.uid === currentUser.uid;

  if (targetUser.accountType === "organizer") {
    return renderOrganizerProfileView(targetUser, isOwnProfile);
  }

  const clan = getPlayerClan(targetUser);
  const st = targetUser.stats || { kd: "0.00", kills: 0, deaths: 0, impact: 0, matchesPlayed: 0, wins: 0, losses: 0 };
  const history = Array.isArray(targetUser.matchHistory) ? targetUser.matchHistory : [];
  const needOnboarding = isOwnProfile && (!currentUser.profileCompleted || isEditingPlayerProfile);

  const priv = targetUser.privacy || { allowDm: "all", showAge: true, showStats: true, showHistory: true };
  const canSeeAge = isOwnProfile || priv.showAge !== false;
  const canSeeStats = isOwnProfile || priv.showStats !== false;
  const canSeeHistory = isOwnProfile || priv.showHistory !== false;
  const canDm = canCurrentUserDmTarget(targetUser);

  const kdNum = parseFloat(st.kd || "0") || 0;
  const kdFormatted = kdNum.toFixed(2);
  const wrPct = (st.matchesPlayed || 0) > 0 ? Math.round(((st.wins || 0) / st.matchesPlayed) * 100) : 0;
  const cpVal = targetUser.cp || 0;

  // Динамическое заполнение: K/D (0.00..2.50 -> 0..100%), W/R (0..100%)
  const kdPct = kdNum <= 0 ? 0 : Math.min(100, Math.round((kdNum / 2.5) * 100));
  const wrGaugePct = Math.max(0, Math.min(100, wrPct));

  // Берём значения из черновика, если пользователь загружал фото во время редактирования
  const d = (isOwnProfile && profileEditDraft) ? profileEditDraft : null;
  const formNick = d ? d.nick : (currentUser.nick || "");
  const formSo2Id = d ? d.so2Id : (currentUser.so2Id || "");
  const formSo2Link = d ? d.so2ProfileLink : (currentUser.so2ProfileLink || "");
  const formAge = d ? d.age : (currentUser.age || "17");
  const formRole = d ? d.playRole : (currentUser.playRole || "Рифлер / Энтри");
  const formBio = d ? d.bio : (currentUser.bio || "");
  const formPrivDm = d ? d.allowDm : (currentUser.privacy?.allowDm || "all");
  const formPrivAge = d ? d.showAge : (currentUser.privacy?.showAge !== false);
  const formPrivStats = d ? d.showStats : (currentUser.privacy?.showStats !== false);
  const formPrivHistory = d ? d.showHistory : (currentUser.privacy?.showHistory !== false);

  const rolesList = ["Рифлер / Энтри", "Снайпер (AWM)", "Капитан (IGL)", "Люркер / Клатчер", "Саппорт"];
  const userFlag = targetUser.regionFlag || getFlagByRegionString(targetUser.region);

  const hasLockedSo2Id = Boolean(currentUser.so2Id && currentUser.so2IdUpdatedAt);
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const msPassed = Date.now() - (currentUser.so2IdUpdatedAt || 0);
  const daysLeft = Math.max(0, Math.ceil((sevenDaysMs - msPassed) / (24 * 60 * 60 * 1000)));
  const idLockedBy7Days = hasLockedSo2Id && msPassed < sevenDaysMs;

  const bannerInlineStyle = targetUser.banner ? `background-image: url('${escapeHTML(targetUser.banner)}');` : "";
  const ageFormatted = canSeeAge ? formatAgeRu(targetUser.age) : "";

  root.innerHTML = `
    ${!isOwnProfile ? `
      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">
        <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:8px 16px; font-size:11px;" onclick="window.viewPlayerProfile('${currentUser.uid}')">← Мой профиль</button>
      </div>
    ` : ''}

    ${needOnboarding ? `
      <div class="mirror-card" style="margin-bottom:18px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:16px;">
          <div style="font-family:var(--font-display); font-size:15px; font-weight:700; color:#ffffff;">Настройки профиля</div>
          <span class="glass-pill-badge">STANDOFF 2</span>
        </div>
        <form onsubmit="window.saveCompletedPlayerProfile(event)">
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:12px;">
            <div class="auth-form-group" style="margin:0;"><label class="auth-label">Никнейм (латиница)</label><input type="text" id="prof-edit-nick" class="auth-input" style="padding-left:14px;" value="${escapeHTML(formNick)}" oninput="window.onProfileFormInput()" required></div>
            <div class="auth-form-group" style="margin:0;"><label class="auth-label">ID в Standoff 2 ${idLockedBy7Days ? `(смена через ${daysLeft} дн.)` : ''}</label><input type="text" id="prof-edit-so2id" class="auth-input" style="padding-left:14px;" value="${escapeHTML(formSo2Id)}" oninput="window.onProfileFormInput()" ${hasLockedSo2Id ? 'readonly' : 'required'}></div>
            <div class="auth-form-group" style="margin:0;"><label class="auth-label">Ссылка на профиль SO2</label><input type="text" id="prof-edit-so2link" class="auth-input" style="padding-left:14px;" value="${escapeHTML(formSo2Link)}" oninput="window.onProfileFormInput()" required></div>
            <div class="auth-form-group" style="margin:0;"><label class="auth-label">Возраст</label><input type="number" id="prof-edit-age" class="auth-input" style="padding-left:14px;" min="10" max="60" value="${escapeHTML(formAge)}" oninput="window.onProfileFormInput()" required></div>
            <div class="auth-form-group" style="margin:0;">
              <label class="auth-label">Боевая роль</label>
              <input type="hidden" id="prof-edit-role" value="${escapeHTML(formRole)}">
              <div class="glass-select-wrap" id="custom-role-dropdown">
                <button type="button" class="glass-select-trigger" onclick="window.toggleGlassDropdown('custom-role-dropdown', event)">
                  <span id="custom-role-label">${escapeHTML(formRole)}</span><i class="fas fa-chevron-down" style="font-size:11px; color:var(--accent-soft);"></i>
                </button>
                <div class="glass-select-menu">
                  ${rolesList.map(r => `<button type="button" class="glass-select-option ${r === formRole ? 'selected' : ''}" onclick="window.selectGlassDropdownOption('custom-role-dropdown', 'prof-edit-role', 'custom-role-label', '${escapeHTML(r)}'); window.onProfileFormInput();">${escapeHTML(r)}</button>`).join("")}
                </div>
              </div>
            </div>
            <div class="auth-form-group" style="margin:0; grid-column: 1 / -1;">
              <label class="auth-label">Короткая подпись / статус под ником (до 80 символов)</label>
              <input type="text" id="prof-edit-bio" class="auth-input" style="padding-left:14px;" maxlength="80" value="${escapeHTML(formBio)}" oninput="window.onProfileFormInput()" placeholder="Например: Минута терпения — 10 лет комфорта">
            </div>
          </div>

          <!-- НАСТРОЙКИ ПРИВАТНОСТИ -->
          <div style="margin-top:16px; padding-top:14px; border-top:1px solid var(--edge-light);">
            <div style="font-family:var(--font-display); font-size:13px; font-weight:700; color:#ffffff; margin-bottom:10px;">
              <i class="fas fa-lock" style="color:var(--accent-soft); margin-right:6px;"></i> Настройки приватности
            </div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:9px;">
              <div class="privacy-toggle-row" style="flex-direction:column; align-items:stretch; gap:6px;">
                <span style="font-size:11.5px; color:var(--white-dim);">Кто может писать в ЛС</span>
                <select id="prof-priv-dm" class="auth-input" style="padding:7px 10px; font-size:12px;" onchange="window.onProfileFormInput()">
                  <option value="all" ${formPrivDm === 'all' ? 'selected' : ''}>Все игроки</option>
                  <option value="clan" ${formPrivDm === 'clan' ? 'selected' : ''}>Только соклановцы</option>
                  <option value="none" ${formPrivDm === 'none' ? 'selected' : ''}>Никто</option>
                </select>
              </div>
              <label class="privacy-toggle-row">
                <span>Показывать возраст</span>
                <input type="checkbox" id="prof-priv-age" ${formPrivAge ? 'checked' : ''} onchange="window.onProfileFormInput()">
              </label>
              <label class="privacy-toggle-row">
                <span>Показывать статистику</span>
                <input type="checkbox" id="prof-priv-stats" ${formPrivStats ? 'checked' : ''} onchange="window.onProfileFormInput()">
              </label>
              <label class="privacy-toggle-row">
                <span>Показывать историю матчей</span>
                <input type="checkbox" id="prof-priv-history" ${formPrivHistory ? 'checked' : ''} onchange="window.onProfileFormInput()">
              </label>
            </div>
          </div>

          ${hasLockedSo2Id ? `<div class="glass-subcard" style="margin-top:12px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; padding:12px 14px;"><div style="font-size:12px; color:var(--white-soft);">Смена SO2 ID доступна через <b>7 дней</b> по запросу Администрации.</div><button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:8px 14px; font-size:11px;" onclick="window.requestSo2IdChangeToAdmin()">${currentUser.so2IdChangeRequested ? 'Запрос отправлен' : 'Запросить смену ID'}</button></div>` : ''}

          <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:16px;">
            <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:11px 16px;" onclick="window.triggerPhonePlayerAvatarUpload()"><i class="fas fa-camera" style="color:var(--accent-soft);"></i> Аватар</button>
            <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:11px 16px;" onclick="window.triggerPhoneProfileBannerUpload()"><i class="fas fa-image" style="color:var(--accent-soft);"></i> Баннер</button>
            <button type="submit" class="auth-submit-btn" style="flex:1; min-width:200px;">Сохранить настройки</button>
          </div>
        </form>
      </div>
    ` : ''}

    <div class="mirror-card" style="margin-bottom:16px; padding:18px;">
      <!-- БОЛЬШОЙ ЧИСТЫЙ БАННЕР ПРОФИЛЯ БЕЗ ТЕКСТОВ И КНОПОК ПОВЕРХ КАРТИНКИ -->
      <div class="profile-clean-banner" style="${bannerInlineStyle}"></div>

      <!-- БЛОК ИДЕНТИЧНОСТИ ПОД БАННЕРОМ -->
      <div class="profile-identity-block">
        <div class="profile-identity-top">
          <div class="profile-identity-avatar">
            <img src="${escapeHTML(targetUser.avatar)}" alt="Avatar">
          </div>
          <div class="profile-identity-actions">
            ${!isOwnProfile ? (canDm
              ? `<button type="button" class="auth-submit-btn" style="width:auto; padding:8px 16px; font-size:11.5px;" onclick="window.openDirectChatWith('${targetUser.uid}')"><i class="fas fa-paper-plane" style="margin-right:5px;"></i> Написать</button>`
              : `<span class="glass-pill-badge">ЛС закрыты</span>`) : ''}
            ${isOwnProfile ? `
              ${currentUser.isAdmin ? `<button type="button" class="auth-submit-btn" style="width:auto; padding:8px 13px; font-size:11px;" onclick="window.goRoute('/admin')"><i class="fas fa-user-shield"></i> Админ</button>` : ''}
              <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:8px 13px; font-size:11px;" onclick="window.toggleEditPlayerProfile(${!isEditingPlayerProfile})"><i class="fas fa-cog"></i> Настройки</button>
              <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:8px 11px; font-size:11px; color:#fb7185;" onclick="window.logoutCurrentUser()" title="Выйти"><i class="fas fa-sign-out-alt"></i></button>
            ` : ''}
          </div>
        </div>

        <div class="profile-name-row">
          <h2 class="profile-name-h2">${escapeHTML(targetUser.nick)}</h2>
          <span class="profile-flag-emoji" title="Регион">${escapeHTML(userFlag)}</span>
          ${renderUserBadgesHTML(targetUser)}
        </div>

        <!-- КОМПАКТНАЯ СТРОКА ID И ВОЗРАСТА (БЕЗ ЛИШНИХ ОКОШЕК) -->
        <div class="profile-inline-meta">
          <button type="button" class="profile-inline-id-btn" onclick="event.preventDefault(); event.stopPropagation(); window.copyPlayerSo2Id('${escapeHTML(targetUser.so2Id || '')}')">
            <span>ID ${escapeHTML(targetUser.so2Id || '—')}</span>
            <i class="far fa-copy" style="font-size:10px; color:var(--accent-soft);"></i>
          </button>
          ${ageFormatted ? `<span>•</span><span>${escapeHTML(ageFormatted)}</span>` : ''}
          ${targetUser.playRole ? `<span>•</span><span>${escapeHTML(targetUser.playRole)}</span>` : ''}
        </div>

        ${targetUser.bio ? `<div class="profile-bio-quote">${escapeHTML(targetUser.bio)}</div>` : ''}

        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-top:2px;">
          ${clan ? `<span class="glass-pill-badge" style="cursor:pointer;" onclick="window.viewClanProfile('${clan.id}')">[${escapeHTML(clan.tag)}] ${escapeHTML(clan.name)}</span>` : ''}
          <span class="cp-badge-pill">${getCPEmblemSVG(14)} ${cpVal} CP</span>
          ${targetUser.so2ProfileLink
            ? `<a href="${escapeHTML(targetUser.so2ProfileLink)}" target="_blank" rel="noopener" class="so2-compact-emblem-btn" onclick="event.stopPropagation()">${getSO2EmblemSVG(15)} <span>STANDOFF 2</span></a>`
            : `<button type="button" class="so2-compact-emblem-btn" onclick="event.preventDefault(); event.stopPropagation(); ${isOwnProfile ? 'window.toggleEditPlayerProfile(true)' : ''}">${getSO2EmblemSVG(15)} <span>STANDOFF 2</span></button>`}
        </div>
      </div>

      <!-- БЛОК СТАТИСТИКИ: КИЛЛЫ БЕЗ КРУГА + ДИНАМИЧЕСКИЕ БЕЛО-КРАСНЫЕ ШКАЛЫ K/D И W/R -->
      ${canSeeStats ? `
        <div class="profile-stats-trio">
          <div class="kills-plain-stat">
            <i class="fas fa-crosshairs kills-plain-icon"></i>
            <div class="kills-plain-num">${st.kills || 0}</div>
            <div class="kills-plain-lbl">Киллы</div>
          </div>
          ${buildDynamicCircularGauge({
            id: "pl_kd_main", size: 122, strokeWidth: 8, pct: kdPct,
            centerValue: kdFormatted, centerSub: "K/D", label: "K/D", elevated: true
          })}
          ${buildDynamicCircularGauge({
            id: "pl_wr", size: 102, strokeWidth: 7, pct: wrGaugePct,
            centerValue: `${wrPct}%`, centerSub: `${st.wins || 0}W / ${st.losses || 0}L`,
            label: "Win Rate", elevated: false
          })}
        </div>
      ` : `
        <div class="glass-subcard" style="text-align:center; padding:18px; font-size:12.5px; color:var(--white-dim);">
          <i class="fas fa-lock" style="margin-right:6px;"></i> Игрок скрыл статистику в настройках приватности.
        </div>
      `}
    </div>

    ${canSeeHistory ? `
      <div class="mirror-card" style="padding:20px 22px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <span style="font-family:var(--font-display); font-size:13.5px; font-weight:700; color:#ffffff;">История матчей (${history.length})</span>
          <span class="glass-pill-badge">Игр: ${history.length}</span>
        </div>
        ${history.length === 0 ? `<div class="glass-subcard" style="text-align:center; padding:20px; font-size:12.5px; color:var(--white-dim);">История матчей пока пуста.</div>` : `
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${history.slice(0, 12).map(h => `
              <div class="glass-subcard" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding:11px 14px; border-left:3px solid ${h.result === 'WIN' ? '#22c55e' : '#c81825'};">
                <div>
                  <div style="font-family:var(--font-display); font-size:12.5px; font-weight:700; color:#fff;">${escapeHTML(h.tournamentName)} • vs ${escapeHTML(h.opponent)}</div>
                  <div style="font-size:11.5px; color:var(--white-dim); margin-top:2px;">Карта: ${escapeHTML(h.map)} • Счёт: <b>${escapeHTML(h.score)}</b> • ${escapeHTML(h.date || '')}</div>
                </div>
                <div style="display:flex; align-items:center; gap:8px;">
                  <span class="glass-pill-badge" style="color:${h.result === 'WIN' ? '#86efac' : '#f04856'};">${escapeHTML(h.result)}</span>
                  ${h.cpGained ? `<span class="cp-badge-pill">+${h.cpGained} CP</span>` : ''}
                </div>
              </div>
            `).join("")}
          </div>
        `}
      </div>
    ` : ''}
  `;
}

window.onProfileFormInput = () => { captureProfileFormDraft(); };

window.copyPlayerSo2Id = (idText) => {
  if (!idText) { window.toggleEditPlayerProfile(true); return window.showMirrorToast("Сначала укажите игровой ID Standoff 2!"); }
  try { navigator.clipboard.writeText(idText); window.showMirrorToast(`Игровой ID ${idText} скопирован!`); }
  catch (e) { window.showMirrorToast(`Ваш SO2 ID: ${idText}`); }
};
window.toggleEditPlayerProfile = (state) => { isEditingPlayerProfile = Boolean(state); if (!isEditingPlayerProfile) profileEditDraft = null; renderPlayerProfileSection(); };
window.requestSo2IdChangeToAdmin = () => { if (!currentUser) return; currentUser.so2IdChangeRequested = true; saveCurrentUserEverywhere(); window.showMirrorToast("Запрос отправлен Администрации!"); };

window.saveCompletedPlayerProfile = (e) => {
  e.preventDefault();
  if (!currentUser) return;
  const rawNick = (document.getElementById("prof-edit-nick")?.value || "").trim();
  const so2Id = (document.getElementById("prof-edit-so2id")?.value || "").trim();
  let so2Link = (document.getElementById("prof-edit-so2link")?.value || "").trim();
  const age = (document.getElementById("prof-edit-age")?.value || "17").trim();
  const playRole = (document.getElementById("prof-edit-role")?.value || "Рифлер / Энтри").trim();

  const nickCheck = validateNicknameLive(rawNick, currentUser.uid);
  if (!nickCheck.ok) return window.showMirrorToast("Проверьте ник (только латиница, без матов и не занят)!", true);
  if (!so2Id) return window.showMirrorToast("Укажите Standoff 2 ID!", true);
  if (cloudUsers.some(u => u.uid !== currentUser.uid && String(u.so2Id || "").toLowerCase() === so2Id.toLowerCase())) return window.showMirrorToast("Этот Standoff 2 ID уже занят!", true);
  const hadPreviousId = Boolean(currentUser.so2Id && currentUser.so2IdUpdatedAt);
  if (hadPreviousId && so2Id !== currentUser.so2Id) return window.showMirrorToast("Сменить ID можно через 7 дней и по запросу Администрации!", true);
  if (so2Link && !so2Link.startsWith("http") && !so2Link.startsWith("standoff2://")) so2Link = `https://standoff2.com/profile/${encodeURIComponent(so2Link)}`;

  currentUser.nick = rawNick;
  if (!hadPreviousId) { currentUser.so2Id = so2Id; currentUser.so2IdUpdatedAt = Date.now(); }
  const bioVal = (document.getElementById("prof-edit-bio")?.value || "").trim().slice(0, 80);
  const privAllowDm = document.getElementById("prof-priv-dm")?.value || "all";
  const privShowAge = Boolean(document.getElementById("prof-priv-age")?.checked ?? true);
  const privShowStats = Boolean(document.getElementById("prof-priv-stats")?.checked ?? true);
  const privShowHistory = Boolean(document.getElementById("prof-priv-history")?.checked ?? true);

  currentUser.so2ProfileLink = so2Link;
  currentUser.age = age;
  currentUser.playRole = playRole;
  currentUser.bio = bioVal;
  currentUser.privacy = {
    allowDm: privAllowDm,
    showAge: privShowAge,
    showStats: privShowStats,
    showHistory: privShowHistory
  };
  currentUser.profileCompleted = true;
  isEditingPlayerProfile = false;
  profileEditDraft = null;
  saveCurrentUserEverywhere();
  window.showMirrorToast("Настройки профиля сохранены!");
};

window.logoutCurrentUser = async () => {
  _stopPrivateListeners();
  try { await signOut(auth); } catch (e) {}
  currentUser = null; viewedProfileUid = null; viewedClanId = null;
  localStorage.removeItem("c6e_active_user_v29"); sessionStorage.removeItem("c6e_active_user_v29");
  updateTopRightPlayerUI(); window.showMirrorToast("Вы вышли из аккаунта."); window.goRoute("/feed");
};

// ============================================================================
// 6. ПАНЕЛЬ ОРГАНИЗАТОРА (/organizer) — ПЕРСОНАЛ И СТАТУС
// ============================================================================
window.appointTournamentStaff = (e) => {
  e.preventDefault();
  if (!currentUser || (!currentUser.isAdmin && !(currentUser.accountType === "organizer" && currentUser.organizerStatus === "verified"))) {
    return window.showMirrorToast("Назначать сотрудников может только верифицированный организатор.", true);
  }
  const nickQuery = (document.getElementById("staff-player-nick")?.value || "").trim().toLowerCase();
  const roleLabel = (document.getElementById("staff-role-val")?.value || "Модератор").trim();
  const targetPlayer = cloudUsers.find(u => u.uid !== currentUser.uid && String(u.nick || "").toLowerCase() === nickQuery);
  if (!targetPlayer) return window.showMirrorToast("Игрок с таким ником не найден!", true);

  currentUser.orgStaff = Array.isArray(currentUser.orgStaff) ? currentUser.orgStaff : [];
  if (currentUser.orgStaff.some(s => s.uid === targetPlayer.uid)) {
    return window.showMirrorToast(`${targetPlayer.nick} уже в составе персонала.`);
  }
  currentUser.orgStaff.push({ uid: targetPlayer.uid, nick: targetPlayer.nick, role: roleLabel });
  saveCurrentUserEverywhere();
  window.showMirrorToast(`Игроку ${targetPlayer.nick} выдана роль «${roleLabel}».`);
};

window.removeTournamentStaff = (staffUid) => {
  if (!currentUser || !Array.isArray(currentUser.orgStaff)) return;
  currentUser.orgStaff = currentUser.orgStaff.filter(s => s.uid !== staffUid);
  saveCurrentUserEverywhere();
  window.showMirrorToast("Права сотрудника сняты.");
};

function renderOrganizerPanelSection() {
  const root = document.getElementById("organizer-stage-root");
  if (!root || !currentUser) return;

  if (!canUserAccessOrganizerPanel(currentUser)) {
    root.innerHTML = `<div class="mirror-card" style="text-align:center; padding:36px 24px;"><h2 style="font-family:var(--font-display); font-size:20px; font-weight:700; margin-bottom:10px;">Доступ ограничен</h2><p style="font-size:13.5px; color:var(--white-soft); max-width:480px; margin:0 auto;">Раздел доступен верифицированным организаторам и назначенным судьям.</p></div>`;
    return;
  }

  const isOrgOwner = currentUser.isAdmin || (currentUser.accountType === "organizer" && currentUser.organizerStatus === "verified");
  const staffList = isOrgOwner ? (currentUser.orgStaff || []) : [];

  root.innerHTML = `
    <div class="mirror-card">
      <div style="margin-bottom:16px;">
        <span class="rbac-badge-chief"><i class="fas fa-shield-alt"></i> ОРГАНИЗАТОР</span>
        <h2 style="font-family:var(--font-display); font-size:22px; font-weight:700; color:#ffffff; margin-top:8px;">Панель организатора</h2>
      </div>

      <div class="glass-subcard" style="margin-bottom:16px; text-align:center; padding:24px;">
        <div style="font-family:var(--font-display); font-size:14px; font-weight:700; color:#ffffff; margin-bottom:6px;">Турнирный модуль обновляется</div>
        <div style="font-size:12.5px; color:var(--white-dim);">Создание и управление турнирами откроется сразу после запуска новой турнирной системы.</div>
      </div>

      ${isOrgOwner ? `
        <form onsubmit="window.appointTournamentStaff(event)" class="glass-subcard" style="margin-bottom:14px;">
          <div style="font-family:var(--font-display); font-size:13px; font-weight:700; margin-bottom:10px;">Персонал организации (${staffList.length})</div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px;">
            <div class="auth-form-group" style="margin:0;"><label class="auth-label">Ник игрока</label><input type="text" id="staff-player-nick" class="auth-input" style="padding-left:14px;" placeholder="Например: Shadow" required></div>
            <div class="auth-form-group" style="margin:0;">
              <label class="auth-label">Роль</label>
              <input type="hidden" id="staff-role-val" value="Модератор">
              <div class="glass-select-wrap" id="staff-role-dd">
                <button type="button" class="glass-select-trigger" onclick="window.toggleGlassDropdown('staff-role-dd', event)">
                  <span id="staff-role-lbl">Модератор</span><i class="fas fa-chevron-down" style="font-size:11px; color:var(--accent-soft);"></i>
                </button>
                <div class="glass-select-menu">
                  ${["Модератор", "Главный судья"].map(r => `<button type="button" class="glass-select-option" onclick="window.selectGlassDropdownOption('staff-role-dd','staff-role-val','staff-role-lbl','${r}')">${r}</button>`).join("")}
                </div>
              </div>
            </div>
          </div>
          <button type="submit" class="auth-submit-btn" style="margin-top:12px;">Назначить сотрудника</button>
        </form>

        <div style="display:flex; flex-direction:column; gap:8px;">
          ${staffList.length === 0 ? `<div class="glass-subcard" style="text-align:center; padding:18px; font-size:12px; color:var(--white-dim);">Назначенных сотрудников пока нет.</div>` : staffList.map(s => `
            <div class="glass-subcard" style="display:flex; justify-content:space-between; align-items:center; padding:12px 15px;">
              <div><b>${escapeHTML(s.nick)}</b> <span class="glass-pill-badge" style="margin-left:8px;">${escapeHTML(s.role)}</span></div>
              <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:5px 11px; font-size:11px; color:#fb7185;" onclick="window.removeTournamentStaff('${s.uid}')">Снять</button>
            </div>
          `).join("")}
        </div>
      ` : ''}
    </div>
  `;
}

// ============================================================================
// 7. РАЗДЕЛ «ТУРНИРЫ» (/tournaments) — ЧИСТАЯ ПУСТАЯ ЗАГОТОВКА ПОД НОВУЮ СИСТЕМУ
// ============================================================================
function renderTournamentsSection() {
  const root = document.getElementById("tournaments-stage-root");
  if (!root) return;
  root.innerHTML = `
    <div class="mirror-card tournaments-empty-stage">
      <img src="Logotip.png" alt="Cyber 6 Tournament" class="tournaments-empty-logo">
      <span class="crimson-live-badge"><span class="crimson-dot-pulse"></span> CYBER 6 TOURNAMENT</span>
      <h2 class="tournaments-empty-title">Раздел турниров</h2>
      <p class="tournaments-empty-sub">
        Турнирная система готовится к обновлению. Скоро здесь появится новый формат проведения соревнований.
      </p>
    </div>
  `;
}

// ============================================================================
// 8. ПРОФИЛЬ КЛАНА (/clan), КОМАНДЫ (/teams), ТАБЛИЦА ЛИДЕРОВ (/leaderboard)
// ============================================================================
window.viewClanProfile = (clanId) => { viewedClanId = clanId || null; window.goRoute("/clan"); };
window.toggleFlipMemberCard = (cardEl) => { if (cardEl) cardEl.classList.toggle("is-flipped"); };


// ============================================================================
// V20: СИСТЕМА УВЕДОМЛЕНИЙ, ОБЩИЙ/ЛИЧНЫЙ ЧАТ И ЗАЯВКИ В КЛАНЫ
// ============================================================================
function pushUserNotification(targetUid, title, text, type = "info", meta = {}) {
  if (!targetUid) return;
  const nObj = {
    id: "NTF_" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5),
    toUid: targetUid,
    targetUid,
    fromUid: auth.currentUser ? auth.currentUser.uid : (currentUser ? currentUser.uid : "system"),
    title: String(title || "").slice(0, 120),
    text: String(text || "").slice(0, 260),
    type, // "info" | "dm" | "clan_app" | "clan_invite"
    meta: meta || {},
    read: false,
    ts: Date.now(),
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  };
  cloudNotifications.unshift(nObj);
  if (cloudNotifications.length > 120) cloudNotifications.length = 120;
  if (auth.currentUser) {
    setDoc(doc(db, "notifications", nObj.id), nObj).catch(() => {});
  }
}

function updateNotificationsBadgeUI() {
  const badge = document.getElementById("top-notif-badge");
  const bellBtn = document.getElementById("top-notif-btn");
  const floatChat = document.getElementById("floating-global-chat-btn");
  if (bellBtn) bellBtn.style.display = currentUser ? "inline-flex" : "none";
  if (floatChat) floatChat.style.display = currentUser ? "inline-flex" : "none";
  if (!badge || !currentUser) return;
  const unreadNotifs = cloudNotifications.filter(n => (n.toUid === currentUser.uid || n.targetUid === currentUser.uid) && !n.read).length;
  const unreadDms = cloudDirectMessages.filter(m => m.toUid === currentUser.uid && m.read === false).length;
  const totalUnread = unreadNotifs + unreadDms;
  badge.innerText = totalUnread > 9 ? "9+" : String(totalUnread);
  badge.classList.toggle("has-unread", totalUnread > 0);
}

function renderNotificationsListModal() {
  const box = document.getElementById("glass-notif-list");
  if (!box || !currentUser) return;
  const mine = cloudNotifications.filter(n => n.toUid === currentUser.uid || n.targetUid === currentUser.uid);
  if (mine.length === 0) {
    box.innerHTML = `<div class="glass-subcard" style="text-align:center; padding:22px; font-size:12px; color:var(--white-dim);">Уведомлений пока нет.</div>`;
    return;
  }
  box.innerHTML = mine.slice(0, 30).map(n => `
    <div class="notif-item-card ${n.read ? '' : 'unread'}">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
        <b style="color:var(--accent-soft); font-family:var(--font-display); font-size:10.5px;">${escapeHTML(n.title)}</b>
        <span style="font-size:10px; color:var(--white-dim);">${escapeHTML(n.time)}</span>
      </div>
      <div style="color:#ffffff;">${escapeHTML(n.text)}</div>
      ${n.type === "clan_invite" && n.meta?.clanId && !currentUser.clanId ? `
        <div style="display:flex; gap:7px; margin-top:8px;">
          <button type="button" class="auth-submit-btn" style="width:auto; padding:6px 12px; font-size:9.5px;" onclick="window.respondClanInvite('${n.meta.clanId}', true, '${n.id}')">✓ Вступить в клан</button>
          <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:6px 11px; font-size:9.5px; color:#fb7185;" onclick="window.respondClanInvite('${n.meta.clanId}', false, '${n.id}')">Отклонить</button>
        </div>
      ` : ''}
      ${n.type === "dm" && n.meta?.fromUid ? `
        <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:5px 10px; font-size:9.5px; margin-top:7px;" onclick="window.openDirectChatWith('${n.meta.fromUid}')">Ответить в ЛС →</button>
      ` : ''}
      ${n.type === "clan_app" ? `
        <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:5px 10px; font-size:9.5px; margin-top:7px;" onclick="window.closeNotificationsModal(); window.viewClanProfile(null);">Открыть заявки клана →</button>
      ` : ''}
    </div>
  `).join("");
}

window.toggleNotificationsModal = (ev) => {
  if (ev) ev.stopPropagation();
  if (!currentUser) return window.goRoute("/authorization");
  const bd = document.getElementById("glass-notif-backdrop");
  if (!bd) return;
  renderNotificationsListModal();
  const willOpen = !bd.classList.contains("open");
  bd.classList.toggle("open");
  if (willOpen && currentUser && auth.currentUser) {
    // Automatically mark non-invite informational notifications as read in Firestore when viewed
    const toMark = cloudNotifications.filter(n => (n.targetUid === currentUser.uid || n.toUid === currentUser.uid) && !n.read && n.type !== "clan_invite");
    if (toMark.length > 0) {
      toMark.forEach(n => { n.read = true; });
      updateNotificationsBadgeUI();
      const batch = writeBatch(db);
      toMark.forEach(n => batch.set(doc(db, "notifications", n.id), { read: true }, { merge: true }));
      batch.commit().catch(() => {});
    }
  }
};

window.closeNotificationsModal = () => {
  const bd = document.getElementById("glass-notif-backdrop");
  if (bd) bd.classList.remove("open");
};

window.markAllNotificationsRead = async () => {
  if (!currentUser || !auth.currentUser) return;
  const unread = cloudNotifications.filter(n => (n.targetUid === currentUser.uid || n.toUid === currentUser.uid) && !n.read);
  unread.forEach(n => { n.read = true; });
  updateNotificationsBadgeUI();
  renderNotificationsListModal();
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    unread.forEach(n => {
      batch.set(doc(db, "notifications", n.id), { read: true }, { merge: true });
    });
    await batch.commit();
  } catch (e) {
    for (const n of unread) {
      setDoc(doc(db, "notifications", n.id), { read: true }, { merge: true }).catch(() => {});
    }
  }
};

// --- ЗАЯВКИ В КЛАНЫ И ПРИГЛАШЕНИЯ (ТОЛЬКО КАПИТАН КЛАНА) ---
window.toggleClanRecruitmentOpen = () => {
  const myClan = getPlayerClan(currentUser);
  if (!myClan || myClan.leaderUid !== currentUser.uid) return window.showMirrorToast("Открывать и закрывать заявки может только Капитан клана!", true);
  myClan.applicationsOpen = !myClan.applicationsOpen;
  syncArenaDataToCloud();
  renderAllStageSections();
  window.showMirrorToast(myClan.applicationsOpen ? "Набор в клан ОТКРЫТ! Клан виден в поиске открытых заявок." : "Набор в клан ЗАКРЫТ.");
};

window.saveClanRecruitmentCriteria = (e) => {
  e.preventDefault();
  const myClan = getPlayerClan(currentUser);
  if (!myClan || myClan.leaderUid !== currentUser.uid) return window.showMirrorToast("Менять критерии набора может только Капитан клана!", true);
  const txt = (document.getElementById("clan-criteria-input")?.value || "").trim();
  myClan.recruitmentCriteria = txt;
  syncArenaDataToCloud();
  renderAllStageSections();
  window.showMirrorToast("Описание и критерии набора сохранены!");
};

window.applyToJoinClan = (clanId) => {
  if (!currentUser || !auth.currentUser) return window.goRoute("/authorization");
  if (currentUser.accountType === "organizer") return window.showMirrorToast("Организаторы не вступают в кланы как игроки!", true);
  if (getPlayerClan(currentUser)) return window.showMirrorToast("Вы уже состоите в клане!", true);
  const clan = cloudClans.find(c => c.id === clanId);
  if (!clan || !clan.applicationsOpen) return window.showMirrorToast("Набор в этот клан закрыт!", true);
  if ((clan.members || []).length >= 7) return window.showMirrorToast("Состав клана уже заполнен (7/7)!", true);
  if ((clan.applications || []).some(a => a.uid === currentUser.uid)) return window.showMirrorToast("Вы уже подали заявку в этот клан!");

  openSiteGlassModal(
    `ЗАЯВКА В КЛАН [${escapeHTML(clan.tag)}] ${escapeHTML(clan.name)}`,
    `
      <form onsubmit="window.submitClanApplicationModal(event, '${clan.id}')" style="display:flex; flex-direction:column; gap:10px;">
        <div style="font-size:11.5px; color:var(--white-soft);">Напишите капитану пару слов о себе (роль, опыт, прайм-тайм):</div>
        <textarea id="clan-apply-msg-inp" class="auth-input" rows="3" style="padding:10px 12px;" required>${escapeHTML(currentUser.playRole || "Рифлер")}, готов к тренировкам и турнирам</textarea>
        <button type="submit" class="auth-submit-btn">ОТПРАВИТЬ ЗАЯВКУ КАПИТАНУ</button>
      </form>
    `
  );
};

window.decideClanApplication = async (clanId, appUid, accept) => {
  const clan = cloudClans.find(c => c.id === clanId);
  if (!clan || !currentUser || clan.leaderUid !== currentUser.uid) return window.showMirrorToast("Принимать и отклонять заявки может только Капитан!", true);
  const app = (clan.applications || []).find(a => a.uid === appUid);
  if (!app) return;

  const appDocId = app.id || `${clan.id}_${appUid}`;
  try { await deleteDoc(doc(db, "clan_applications", appDocId)); } catch (e) {}
  clan.applications = (clan.applications || []).filter(a => a.uid !== appUid);

  if (accept) {
    if ((clan.members || []).length >= 7) return window.showMirrorToast("Состав клана уже полон (7/7)!", true);
    if (!(clan.members || []).some(m => m.uid === app.uid)) {
      clan.members.push({ uid: app.uid, nick: app.nick, so2Id: app.so2Id || "—", role: app.role || "Игрок основы" });
    }
    const targetU = cloudUsers.find(u => u.uid === appUid);
    if (targetU) targetU.clanId = clan.id;
    pushUserNotification(appUid, `Заявка принята!`, `Капитан принял вас в клан [${clan.tag}] ${clan.name}. Добро пожаловать в состав!`, "info");
    window.showMirrorToast(`Игрок ${app.nick} принят в клан [${clan.tag}]!`);
  } else {
    pushUserNotification(appUid, `Заявка отклонена`, `Клан [${clan.tag}] ${clan.name} отклонил вашу заявку на вступление.`, "info");
    window.showMirrorToast(`Заявка игрока ${app.nick} отклонена.`);
  }
  syncArenaDataToCloud();
  renderAllStageSections();
};

window.sendClanInviteToPlayer = async (e) => {
  e.preventDefault();
  const myClan = getPlayerClan(currentUser);
  if (!myClan || myClan.leaderUid !== currentUser.uid) return window.showMirrorToast("Приглашать в клан может только Капитан!", true);
  if ((myClan.members || []).length >= 7) return window.showMirrorToast("Состав клана уже полон (7/7)!", true);

  const nickQ = (document.getElementById("clan-invite-nick-inp")?.value || "").trim().toLowerCase();
  const targetU = cloudUsers.find(u => u.uid !== currentUser.uid && u.accountType !== "organizer" && (String(u.nick || "").toLowerCase() === nickQ || String(u.so2Id || "").toLowerCase() === nickQ));
  if (!targetU) return window.showMirrorToast("Игрок с таким ником или SO2 ID не найден!", true);
  if (getPlayerClan(targetU)) return window.showMirrorToast("Этот игрок уже состоит в клане!", true);

  const invId = `${myClan.id}_${targetU.uid}`;
  const invDoc = {
    id: invId,
    clanId: myClan.id,
    leaderUid: currentUser.uid,
    toUid: targetU.uid,
    uid: targetU.uid,
    toNick: targetU.nick,
    toSo2Id: targetU.so2Id || "—",
    status: "pending",
    createdAt: new Date().toLocaleDateString()
  };
  try {
    await setDoc(doc(db, "clan_invites", invId), invDoc);
    pushUserNotification(targetU.uid, `Приглашение в клан [${myClan.tag}]`, `Капитан ${currentUser.nick} приглашает вас вступить в клан [${myClan.tag}] ${myClan.name}.`, "clan_invite", { clanId: myClan.id });
    if (document.getElementById("clan-invite-nick-inp")) document.getElementById("clan-invite-nick-inp").value = "";
    window.showMirrorToast(`Приглашение отправлено игроку ${targetU.nick}!`);
  } catch (err) {
    window.showMirrorToast("Ошибка отправки приглашения.", true);
  }
};

window.respondClanInvite = async (clanId, accept, notifId = null) => {
  if (!currentUser || !auth.currentUser) return;
  const clan = cloudClans.find(c => c.id === clanId);
  if (notifId) {
    const nf = cloudNotifications.find(n => n.id === notifId);
    if (nf) {
      nf.read = true;
      setDoc(doc(db, "notifications", notifId), { read: true }, { merge: true }).catch(() => {});
    }
  }
  if (!clan) return window.showMirrorToast("Клан больше не существует.", true);
  const invId = `${clan.id}_${auth.currentUser.uid}`;

  if (accept) {
    if (getPlayerClan(currentUser)) return window.showMirrorToast("Вы уже состоите в клане!", true);
    if ((clan.members || []).length >= 7) return window.showMirrorToast("Состав клана уже заполнен!", true);
    try { await setDoc(doc(db, "clan_invites", invId), { status: "accepted" }, { merge: true }); } catch (e) {}
    currentUser.clanId = clan.id;
    pushUserNotification(clan.leaderUid, `Игрок принял приглашение`, `${currentUser.nick} принял ваше приглашение в клан [${clan.tag}]!`, "info");
    window.showMirrorToast(`Вы вступили в клан [${clan.tag}] ${clan.name}!`);
    window.closeNotificationsModal();
  } else {
    try { await deleteDoc(doc(db, "clan_invites", invId)); } catch (e) {}
    pushUserNotification(clan.leaderUid, `Приглашение отклонено`, `${currentUser.nick} отклонил приглашение в [${clan.tag}].`, "info");
    window.showMirrorToast("Приглашение отклонено.");
  }
  saveCurrentUserEverywhere();
};

// --- ОБЩИЙ И ЛИЧНЫЙ ЧАТ (/chat) ---
window.setChatTabMode = (mode) => { activeChatMode = mode === "dm" ? "dm" : "global"; renderChatSection(); };

window.openDirectChatWith = (peerUid) => {
  if (!currentUser) return window.goRoute("/authorization");
  if (!peerUid || peerUid === currentUser.uid) return;
  const peerObj = cloudUsers.find(u => u.uid === peerUid);
  if (peerObj && !canCurrentUserDmTarget(peerObj)) {
    return window.showMirrorToast("Этот игрок ограничил входящие личные сообщения.", true);
  }
  window.closeNotificationsModal();
  window.closeGlassMoreModal();
  activeChatMode = "dm";
  activeDmPeerUid = peerUid;
  // Помечаем входящие сообщения от этого собеседника прочитанными
  const toRead = cloudDirectMessages.filter(m => m.fromUid === peerUid && m.toUid === currentUser.uid && m.read === false);
  toRead.forEach(m => {
    m.read = true;
    if (auth.currentUser) setDoc(doc(db, "direct_messages", m.id), { read: true }, { merge: true }).catch(() => {});
  });
  updateNotificationsBadgeUI();
  window.goRoute("/chat");
};

window.startNewDmByNick = () => {
  openSiteGlassModal(
    "НОВОЕ ЛИЧНОЕ СООБЩЕНИЕ",
    `
      <form onsubmit="window.submitStartDmModal(event)" style="display:flex; flex-direction:column; gap:10px;">
        <div style="font-size:11.5px; color:var(--white-soft);">Введите ник или Standoff 2 ID игрока / организатора:</div>
        <input type="text" id="dm-start-nick-inp" class="auth-input" style="padding:10px 12px;" placeholder="Например: Kas" required>
        <button type="submit" class="auth-submit-btn">ОТКРЫТЬ ДИАЛОГ</button>
      </form>
    `
  );
};

window.sendGlobalChatMessage = async (e) => {
  e.preventDefault();
  if (!currentUser || !auth.currentUser) return window.goRoute("/authorization");
  const inp = document.getElementById("global-chat-inp");
  const text = (inp?.value || "").trim().slice(0, 300);
  if (!text) return;
  const now = Date.now();
  if (now - _lastGlobalChatAtMs < 3200) {
    const left = Math.ceil((3200 - (now - _lastGlobalChatAtMs)) / 1000);
    return window.showMirrorToast(`Антиспам: подождите ${left} сек.`, true);
  }
  const lower = text.toLowerCase();
  if (FORBIDDEN_PROFANITY.some(w => w !== "admin" && lower.includes(w))) {
    return window.showMirrorToast("Сообщение заблокировано фильтром нецензурной лексики.", true);
  }
  _lastGlobalChatAtMs = now;
  const clan = getPlayerClan(currentUser);
  const msgId = "GC_" + now.toString(36) + Math.random().toString(36).slice(2, 5);
  const msgPayload = {
    id: msgId,
    uid: auth.currentUser.uid,
    nick: currentUser.nick,
    avatar: currentUser.avatar,
    tag: clan ? clan.tag : "",
    isOrg: currentUser.accountType === "organizer",
    isAdmin: Boolean(currentUser.isAdmin),
    text,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    createdAt: serverTimestamp()
  };
  if (inp) inp.value = "";
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, "chat_rate", auth.currentUser.uid), { lastAt: serverTimestamp() });
    batch.set(doc(db, "chat_global", msgId), msgPayload);
    await batch.commit();
  } catch (err) {
    window.showMirrorToast("Слишком частая отправка — серверный антиспам (1 сообщ. / 3 сек).", true);
  }
};

window.sendDirectMessageSubmit = async (e) => {
  e.preventDefault();
  if (!currentUser || !auth.currentUser || !activeDmPeerUid) return;
  const inp = document.getElementById("dm-chat-inp");
  const text = (inp?.value || "").trim().slice(0, 500);
  if (!text) return;
  const now = Date.now();
  if (now - _lastDmAtMs < 2000) {
    return window.showMirrorToast("Антиспам: подождите 2 сек. перед отправкой.", true);
  }
  _lastDmAtMs = now;
  const dmId = "DM_" + now.toString(36) + Math.random().toString(36).slice(2, 5);
  const dmPayload = {
    id: dmId,
    fromUid: auth.currentUser.uid,
    toUid: activeDmPeerUid,
    text,
    read: false,
    ts: now,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  };
  if (inp) inp.value = "";
  try {
    await setDoc(doc(db, "direct_messages", dmId), dmPayload);
    pushUserNotification(activeDmPeerUid, `Личное сообщение от ${currentUser.nick}`, text.slice(0, 90), "dm", { fromUid: auth.currentUser.uid });
  } catch (err) {
    window.showMirrorToast("Не удалось отправить сообщение. Проверьте вход в аккаунт.", true);
  }
};

function renderChatSection() {
  const root = document.getElementById("chat-stage-root");
  if (!root || !currentUser) return;

  // Список собеседников в ЛС
  const peerIds = new Set();
  if (activeDmPeerUid) peerIds.add(activeDmPeerUid);
  cloudDirectMessages.forEach(m => {
    if (m.fromUid === currentUser.uid) peerIds.add(m.toUid);
    if (m.toUid === currentUser.uid) peerIds.add(m.fromUid);
  });
  const dmPeers = [...peerIds].map(uid => cloudUsers.find(u => u.uid === uid)).filter(Boolean);
  const activePeer = dmPeers.find(u => u.uid === activeDmPeerUid) || dmPeers[0] || null;
  if (activePeer && !activeDmPeerUid) activeDmPeerUid = activePeer.uid;

  const dmThread = activePeer
    ? cloudDirectMessages.filter(m => (m.fromUid === currentUser.uid && m.toUid === activePeer.uid) || (m.fromUid === activePeer.uid && m.toUid === currentUser.uid))
    : [];

  root.innerHTML = `
    <div class="mirror-card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
        <div>
          <span class="crimson-live-badge"><span class="crimson-dot-pulse"></span> COMMUNICATION HUB</span>
          <h2 style="font-family:var(--font-display); font-size:22px; font-weight:700; margin-top:8px;">${activeChatMode === "dm" ? "Личные сообщения" : "Общий чат"}</h2>
        </div>
        <div class="filter-pills-row">
          <button type="button" class="filter-pill-btn ${activeChatMode === 'global' ? 'active' : ''}" onclick="window.setChatTabMode('global')">Общий чат</button>
          <button type="button" class="filter-pill-btn ${activeChatMode === 'dm' ? 'active' : ''}" onclick="window.setChatTabMode('dm')">Личные сообщения (${dmPeers.length})</button>
        </div>
      </div>

      ${activeChatMode === "global" ? `
        <div class="chat-feed-window">
          ${cloudGlobalChat.length === 0 ? `<div style="margin:auto; font-size:12px; color:var(--white-dim);">Общий чат пуст. Напишите первое сообщение!</div>` : cloudGlobalChat.map(m => {
            const mine = m.uid === currentUser.uid;
            return `
              <div class="chat-bubble ${mine ? 'is-mine' : ''}">
                <div style="display:flex; align-items:center; gap:7px; margin-bottom:3px; font-size:10.5px;">
                  <img src="${escapeHTML(m.avatar)}" style="width:18px; height:18px; border-radius:50%; object-fit:cover; cursor:pointer;" onclick="window.viewPlayerProfile('${m.uid}')">
                  <b style="color:${m.isAdmin ? '#fde047' : 'var(--accent-soft)'}; cursor:pointer;" onclick="window.viewPlayerProfile('${m.uid}')">${m.tag ? `[${escapeHTML(m.tag)}] ` : ''}${escapeHTML(m.nick)}${renderUserBadgesHTML(cloudUsers.find(x => x.uid === m.uid))}</b>
                  <span style="color:var(--white-dim); font-size:9.5px;">${escapeHTML(m.time)}</span>
                </div>
                <div style="color:#ffffff;">${escapeHTML(m.text)}</div>
              </div>
            `;
          }).join("")}
        </div>
        <form onsubmit="window.sendGlobalChatMessage(event)" class="mr-chat-form">
          <input type="text" id="global-chat-inp" class="auth-input" style="padding:10px 14px;" placeholder="Написать в общий чат..." required>
          <button type="submit" class="auth-submit-btn" style="width:auto; padding:10px 20px;">Отправить</button>
        </form>
      ` : `
        <div class="chat-shell-layout dm-mode">
          <div style="display:flex; flex-direction:column; gap:8px;">
            <button type="button" class="auth-submit-btn" style="padding:9px 14px; font-size:10px;" onclick="window.startNewDmByNick()">+ Новый диалог по нику</button>
            ${dmPeers.length === 0 ? `<div class="glass-subcard" style="font-size:11.5px; color:var(--white-dim); text-align:center;">Диалогов пока нет.</div>` : dmPeers.map(p => `
              <div class="chat-peer-item ${activePeer && p.uid === activePeer.uid ? 'active' : ''}" onclick="window.openDirectChatWith('${p.uid}')">
                <img src="${escapeHTML(p.avatar)}" style="width:34px; height:34px; border-radius:50%; object-fit:cover; border:1px solid var(--accent-bright);">
                <div style="min-width:0;">
                  <div style="font-size:12px; font-weight:800; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHTML(p.nick)}</div>
                  <div style="font-size:10px; color:var(--white-dim);">${p.accountType === 'organizer' ? 'Организатор' : 'Игрок'}</div>
                </div>
              </div>
            `).join("")}
          </div>

          <div>
            ${activePeer ? `
              <div style="display:flex; align-items:center; justify-content:space-between; padding:10px 14px; border-radius:12px; background:var(--glass-subcard); border:1px solid var(--edge-light); margin-bottom:10px;">
                <div style="display:flex; align-items:center; gap:10px; cursor:pointer;" onclick="window.viewPlayerProfile('${activePeer.uid}')">
                  <img src="${escapeHTML(activePeer.avatar)}" style="width:32px; height:32px; border-radius:50%; object-fit:cover;">
                  <b>${escapeHTML(activePeer.nick)}</b>
                </div>
                <span class="glass-pill-badge">ЛИЧНЫЙ ЧАТ</span>
              </div>
              <div class="chat-feed-window" style="height:320px;">
                ${dmThread.length === 0 ? `<div style="margin:auto; font-size:12px; color:var(--white-dim);">Начните переписку с ${escapeHTML(activePeer.nick)}.</div>` : dmThread.map(m => `
                  <div class="chat-bubble ${m.fromUid === currentUser.uid ? 'is-mine' : ''}">
                    <div style="color:#ffffff;">${escapeHTML(m.text)}</div>
                    <div style="font-size:9px; color:var(--white-dim); margin-top:3px; text-align:right;">${escapeHTML(m.time)}</div>
                  </div>
                `).join("")}
              </div>
              <form onsubmit="window.sendDirectMessageSubmit(event)" class="mr-chat-form">
                <input type="text" id="dm-chat-inp" class="auth-input" style="padding:10px 14px;" placeholder="Написать ${escapeHTML(activePeer.nick)}..." required>
                <button type="submit" class="auth-submit-btn" style="width:auto; padding:10px 20px;">Отправить</button>
              </form>
            ` : `<div class="glass-subcard" style="text-align:center; padding:34px; font-size:12.5px; color:var(--white-dim);">Выберите диалог слева или нажмите «+ Новый диалог по нику».</div>`}
          </div>
        </div>
      `}
    </div>
  `;
}

window.setTeamsFilterMode = (mode) => {
  teamsFilterMode = mode;
  renderTeamsSearchSection();
};

function renderClanProfileSection() {
  const root = document.getElementById("clan-stage-root");
  if (!root) return;
  const myClan = currentUser ? getPlayerClan(currentUser) : null;
  const targetClan = viewedClanId ? (cloudClans.find(c => c.id === viewedClanId) || myClan) : myClan;
  const isMyClan = Boolean(targetClan && myClan && targetClan.id === myClan.id);

  if (!targetClan) {
    root.innerHTML = `<div class="mirror-card"><span class="crimson-live-badge"><span class="crimson-dot-pulse"></span> STANDOFF 2 // КЛАН</span><h2 style="font-family:var(--font-display); font-size:22px; font-weight:900; margin:8px 0 16px 0;">СОЗДАНИЕ ПРОФИЛЯ КЛАНА</h2><form onsubmit="window.createNewClanProfile(event)" class="glass-subcard" style="padding:20px;"><div style="display:flex; align-items:center; gap:16px; flex-wrap:wrap; margin-bottom:16px; padding-bottom:14px; border-bottom:1px solid var(--edge-light);"><div class="so2-avatar-stage esports-avatar-frame" onclick="window.triggerPhoneClanAvatarUpload()" style="width:74px; height:74px;"><img id="clan-logo-form-preview" src="https://api.dicebear.com/7.x/shapes/svg?seed=C6EClan" alt="Preview"><div class="so2-avatar-upload-badge"><i class="fas fa-camera"></i></div></div><div><div style="font-family:var(--font-display); font-weight:800; font-size:13px;">ЛОГОТИП КЛАНА</div><div style="font-size:11.5px; color:var(--white-soft); margin:4px 0 8px 0;">Загрузите логотип команды с устройства</div><button type="button" class="social-auth-btn" style="padding:8px 14px; font-size:10px;" onclick="window.triggerPhoneClanAvatarUpload()"><i class="fas fa-upload" style="color:var(--accent-soft);"></i> Выбрать фото</button></div></div><div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:12px;"><div class="auth-form-group"><label class="auth-label">Название Клана</label><input type="text" id="new-clan-name" class="auth-input" style="padding-left:14px;" placeholder="CYBER 6 ESPORTS" required></div><div class="auth-form-group"><label class="auth-label">Тег Клана</label><input type="text" id="new-clan-tag" class="auth-input" style="padding-left:14px;" maxlength="5" placeholder="C6E" required></div></div><button type="submit" class="auth-submit-btn" style="margin-top:6px;">СОЗДАТЬ ПРОФИЛЬ КЛАНА</button></form></div>`;
    return;
  }

  const cKd = parseFloat(targetClan.kd || "0") || 0;
  const cWr = (targetClan.matches || 0) > 0 ? Math.round(((targetClan.wins || 0) / targetClan.matches) * 100) : 0;
  const cBannerStyle = targetClan.banner ? `background-image: url('${escapeHTML(targetClan.banner)}');` : "";

  root.innerHTML = `
    <div class="mirror-card">
      ${viewedClanId && (!myClan || viewedClanId !== myClan.id) ? `<button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:7px 14px; font-size:10px; margin-bottom:14px;" onclick="window.goRoute('/leaderboard')">← Назад к рейтингу</button>` : ''}
      <div class="so2-profile-banner" style="${cBannerStyle}; margin-bottom:18px;">
        ${isMyClan ? `<button type="button" class="banner-upload-chip" onclick="window.triggerPhoneClanBannerUpload()"><i class="fas fa-image" style="color:var(--accent-soft);"></i> Баннер клана</button>` : ''}
        <div style="display:flex; align-items:center; gap:18px; flex-wrap:wrap; margin-top:8px;">
          <div class="so2-avatar-stage esports-avatar-frame" ${isMyClan ? 'onclick="window.triggerPhoneClanAvatarUpload()"' : ''}><img src="${escapeHTML(targetClan.logo)}" alt="Clan Logo">${isMyClan ? `<div class="so2-avatar-upload-badge"><i class="fas fa-camera"></i></div>` : ''}</div>
          <div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;"><span class="cp-badge-pill">${getCPEmblemSVG(14)} ${targetClan.cp || 0} CP</span><span class="glass-pill-badge" style="color:var(--emerald-bright);">● ROSTER READY</span></div>
            <h2 style="font-family:var(--font-display); font-size:24px; font-weight:900; color:#ffffff;"><span style="color:var(--accent-soft);">[${escapeHTML(targetClan.tag)}]</span> ${escapeHTML(targetClan.name)}${renderClanBadgeHTML(targetClan)}</h2>
            <div style="font-size:12px; color:var(--white-soft); margin-top:4px;">Лидер: <b>${escapeHTML(targetClan.leaderNick)}</b> • Состав: <b>${(targetClan.members || []).length} / 7</b></div>
          </div>
        </div>
      </div>

      <div class="tri-gauges-stage clan-gauges" style="margin-bottom:18px; padding-top:26px;">
        ${buildDynamicCircularGauge({
          id: "cl_kd_ratio", size: 122, strokeWidth: 8,
          pct: (targetClan.kills || 0) + (targetClan.deaths || 0) > 0 ? Math.round(((targetClan.kills || 0) / ((targetClan.kills || 0) + (targetClan.deaths || 0))) * 100) : 8,
          centerValue: `${targetClan.kills || 0} / ${targetClan.deaths || 0}`, centerSub: "K / D",
          label: "Убийства / Смерти", isPositive: (targetClan.kills || 0) >= (targetClan.deaths || 0) && (targetClan.kills || 0) > 0, elevated: false
        })}
        ${buildDynamicCircularGauge({
          id: "cl_kd_main", size: 148, strokeWidth: 9.5, pct: Math.max(8, Math.min(100, Math.round((cKd / 2.2) * 100))),
          centerValue: cKd.toFixed(2), centerSub: "TEAM K/D", label: "Командный K/D", isPositive: cKd >= 1.0, elevated: true
        })}
        ${buildDynamicCircularGauge({
          id: "cl_wr", size: 122, strokeWidth: 8, pct: Math.max(8, Math.min(100, cWr)),
          centerValue: `${cWr}%`, centerSub: `${targetClan.matches || 0} ИГР`, label: "Матчи и W/R", isPositive: cWr >= 50, elevated: false
        })}
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:10px;">
        <div><div style="font-family:var(--font-display); font-size:12.5px; font-weight:900;">СОСТАВ КЛАНА [${escapeHTML(targetClan.tag)}] (${(targetClan.members || []).length} / 7)</div><div style="font-size:11px; color:var(--white-dim); margin-top:2px;">Листайте влево-вправо • Нажмите на карточку для статистики</div></div>
        ${isMyClan && targetClan.leaderUid === currentUser.uid ? `<span class="rbac-badge-chief"><i class="fas fa-crown"></i> ПРАВА КАПИТАНА</span>` : ''}
      </div>

      <div class="clan-roster-scroll">
        ${(targetClan.members || []).map(m => {
          const userMatch = cloudUsers.find(u => u.uid === m.uid || String(u.nick).toLowerCase() === String(m.nick).toLowerCase());
          const avatarUrl = (userMatch && userMatch.avatar) || `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${encodeURIComponent(m.nick)}&backgroundColor=8f0d17`;
          const mst = (userMatch && userMatch.stats) || { kd: "0.00", kills: 0, deaths: 0, matchesPlayed: 0, wins: 0 };
          const mWr = mst.matchesPlayed > 0 ? Math.round((mst.wins / mst.matchesPlayed) * 100) : 0;
          return `<div class="flip-member-scene" onclick="window.toggleFlipMemberCard(this.firstElementChild)"><div class="flip-member-card"><div class="flip-face flip-face-front" style="background-image:url('${escapeHTML(avatarUrl)}');"><span class="glass-pill-badge" style="position:absolute; top:10px; left:10px; font-size:8px; padding:3px 8px;">${escapeHTML(m.role || 'Игрок')}</span><div style="font-family:var(--font-display); font-size:15px; font-weight:900;"><span style="color:var(--accent-soft);">[${escapeHTML(targetClan.tag)}]</span> ${escapeHTML(m.nick)}</div><div style="font-size:10.5px; color:var(--white-dim); margin-top:3px;">Нажмите для статистики ↻</div></div><div class="flip-face flip-face-back"><div><div style="font-family:var(--font-display); font-size:12px; font-weight:900;">${escapeHTML(m.nick)}</div><div style="font-size:10px; color:var(--accent-soft);">${escapeHTML(m.role || 'Состав')}</div><div class="flip-mini-grid"><div class="flip-mini-cell"><div style="font-size:8.5px; color:var(--white-dim);">K/D</div><div style="font-size:15px; font-weight:900;">${escapeHTML(mst.kd || '0.00')}</div></div><div class="flip-mini-cell"><div style="font-size:8.5px; color:var(--white-dim);">WIN RATE</div><div style="font-size:15px; font-weight:900; color:var(--emerald-bright);">${mWr}%</div></div><div class="flip-mini-cell"><div style="font-size:8.5px; color:var(--white-dim);">УБИЙСТВА</div><div style="font-size:15px; font-weight:900;">${mst.kills || 0}</div></div><div class="flip-mini-cell"><div style="font-size:8.5px; color:var(--white-dim);">СМЕРТИ</div><div style="font-size:15px; font-weight:900; color:var(--accent-soft);">${mst.deaths || 0}</div></div></div></div><div style="font-size:10px; text-align:center; color:var(--white-dim);">Нажмите, чтобы вернуть ↺</div></div></div></div>`;
        }).join("")}
      </div>

      <!-- ЗАЯВКИ НА ВСТУПЛЕНИЕ, КРИТЕРИИ И ПРИГЛАШЕНИЯ (УПРАВЛЯЕТ ТОЛЬКО КАПИТАН) -->
      <div style="margin-top:18px; padding-top:16px; border-top:1px solid var(--edge-light);">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:10px;">
          <div style="font-family:var(--font-display); font-size:12px; font-weight:900; color:#ffffff;">
            НАБОР В КЛАН: <span style="color:${targetClan.applicationsOpen ? '#86efac' : '#fb7185'};">${targetClan.applicationsOpen ? 'ОТКРЫТ' : 'ЗАКРЫТ'}</span>
          </div>
          ${isMyClan && targetClan.leaderUid === currentUser.uid ? `
            <button type="button" class="${targetClan.applicationsOpen ? 'social-auth-btn' : 'auth-submit-btn'}" style="width:auto; flex:0 0 auto; padding:7px 14px; font-size:10px;" onclick="window.toggleClanRecruitmentOpen()">
              ${targetClan.applicationsOpen ? 'Закрыть заявки' : '✓ Открыть заявки в клан'}
            </button>
          ` : (!currentUser.clanId && targetClan.applicationsOpen && currentUser.accountType !== 'organizer' ? `
            <button type="button" class="auth-submit-btn" style="width:auto; padding:8px 18px; font-size:10.5px;" onclick="window.applyToJoinClan('${targetClan.id}')">
              Подать заявку на вступление
            </button>
          ` : '')}
        </div>

        ${targetClan.recruitmentCriteria ? `<div class="clan-criteria-box" style="margin-bottom:12px;"><b style="color:var(--accent-soft);">Критерии набора:</b> ${escapeHTML(targetClan.recruitmentCriteria)}</div>` : ''}

        ${isMyClan && targetClan.leaderUid === currentUser.uid ? `
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:12px; margin-top:10px;">
            <form onsubmit="window.saveClanRecruitmentCriteria(event)" class="glass-subcard">
              <div style="font-family:var(--font-display); font-size:10.5px; color:var(--accent-soft); font-weight:800; margin-bottom:6px;">ОПИСАНИЕ И КРИТЕРИИ НАБОРА</div>
              <textarea id="clan-criteria-input" class="auth-input" rows="2" style="padding:9px 11px; margin-bottom:8px;" placeholder="Например: от 1.20 K/D, от 15 лет, актив на турнирах...">${escapeHTML(targetClan.recruitmentCriteria || '')}</textarea>
              <button type="submit" class="social-auth-btn" style="width:100%; padding:8px;">Сохранить критерии</button>
            </form>

            <form onsubmit="window.sendClanInviteToPlayer(event)" class="glass-subcard">
              <div style="font-family:var(--font-display); font-size:10.5px; color:var(--accent-soft); font-weight:800; margin-bottom:6px;">ПРИГЛАСИТЬ ИГРОКА В КЛАН</div>
              <input type="text" id="clan-invite-nick-inp" class="auth-input" style="padding:9px 12px; margin-bottom:8px;" placeholder="Введите ник игрока..." required>
              <button type="submit" class="auth-submit-btn" style="padding:8px;">Отправить приглашение</button>
            </form>
          </div>

          <div class="glass-subcard" style="margin-top:12px;">
            <div style="font-family:var(--font-display); font-size:11px; color:var(--accent-soft); font-weight:800; margin-bottom:8px;">
              ВХОДЯЩИЕ ЗАЯВКИ В КЛАН (${(targetClan.applications || []).length})
            </div>
            ${(targetClan.applications || []).length === 0 ? `<div style="font-size:12px; color:var(--white-dim);">Новых заявок от игроков пока нет.</div>` : `
              <div style="display:flex; flex-direction:column; gap:8px;">
                ${(targetClan.applications || []).map(a => `
                  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding:9px 11px; border-radius:10px; background:rgba(255,255,255,0.03); border:1px solid var(--edge-light);">
                    <div style="display:flex; align-items:center; gap:9px; cursor:pointer;" onclick="window.viewPlayerProfile('${a.uid}')">
                      <img src="${escapeHTML(a.avatar)}" style="width:32px; height:32px; border-radius:50%; object-fit:cover;">
                      <div>
                        <div style="font-size:12px; font-weight:800; color:#fff;">${escapeHTML(a.nick)} <span style="color:var(--accent-soft); font-size:10.5px;">(K/D ${escapeHTML(a.kd)})</span></div>
                        <div style="font-size:11px; color:var(--white-dim);">${escapeHTML(a.message)}</div>
                      </div>
                    </div>
                    <div style="display:flex; gap:6px;">
                      <button type="button" class="auth-submit-btn" style="width:auto; padding:6px 12px; font-size:9.5px;" onclick="window.decideClanApplication('${targetClan.id}', '${a.uid}', true)">✓ Принять</button>
                      <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:6px 10px; font-size:9.5px; color:#fb7185;" onclick="window.decideClanApplication('${targetClan.id}', '${a.uid}', false)">✕ Отказать</button>
                    </div>
                  </div>
                `).join("")}
              </div>
            `}
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

window.addClanRosterMemberModal = () => {
  if (!currentUser) return window.goRoute("/authorization");
  const myClan = getPlayerClan(currentUser);
  if (!myClan || (myClan.members || []).length >= 7) return window.showMirrorToast("Состав клана укомплектован (7/7)!", true);
  const nick = prompt("Введите игровой ник бойца (латиницей):");
  if (!nick || !nick.trim()) return;
  const so2Id = prompt("Введите Standoff 2 ID бойца:", "73910482") || "—";
  const role = prompt("Роль в команде:", "Рифлер") || "Игрок основы";
  myClan.members.push({ uid: "MBR_" + Date.now().toString(36).toUpperCase(), nick: nick.trim(), so2Id: so2Id.trim(), role: role.trim() });
  saveCurrentUserEverywhere();
};

window.createNewClanProfile = async (e) => {
  e.preventDefault();
  if (!currentUser || !auth.currentUser) return window.goRoute("/authorization");
  if (getPlayerClan(currentUser)) return window.showMirrorToast("Вы уже состоите в клане!", true);
  const name = (document.getElementById("new-clan-name")?.value || "").trim();
  const tag = (document.getElementById("new-clan-tag")?.value || "").replace(/[\[\]]/g, "").trim().toUpperCase();
  if (!name || name.length < 2 || !tag || tag.length < 2 || tag.length > 8 || containsProfanity(name) || containsProfanity(tag)) {
    return window.showMirrorToast("Проверьте название (от 2 симв.) и тег клана (2–8 симв.)!", true);
  }
  if (cloudClans.some(c => String(c.tag || "").trim().toLowerCase() === tag.toLowerCase())) {
    return window.showMirrorToast(`Клан с тегом [${tag}] уже существует! Выберите другой тег.`, true);
  }
  if (cloudClans.some(c => String(c.name || "").trim().toLowerCase() === name.toLowerCase())) {
    return window.showMirrorToast(`Клан с названием «${name}» уже существует!`, true);
  }
  const newClan = {
    id: "CLAN_" + Date.now().toString(36).toUpperCase(), name, tag,
    logo: window._pendingClanLogoDataUrl || `https://api.dicebear.com/7.x/shapes/svg?seed=${encodeURIComponent(tag)}`,
    banner: "", leaderUid: auth.currentUser.uid, leaderNick: currentUser.nick,
    cp: 0, kd: "0.00", matches: 0, wins: 0, losses: 0, kills: 0, deaths: 0, impact: 0,
    applicationsOpen: false, recruitmentCriteria: "",
    members: [{ uid: auth.currentUser.uid, nick: currentUser.nick, so2Id: currentUser.so2Id || "—", role: "Капитан (IGL)" }],
    matchHistory: []
  };
  try {
    await setDoc(doc(db, "clans", newClan.id), newClan);
    currentUser = normalizeSafeUserObj({ ...currentUser, clanId: newClan.id }, auth.currentUser);
    const userPayload = currentUser.isAdmin ? _cleanForFirestore(currentUser) : _stripProtectedUserFields(currentUser);
    await setDoc(doc(db, "users", auth.currentUser.uid), userPayload, { merge: true });
    cloudClans.push(newClan);
    currentUser.clanId = newClan.id;
    viewedClanId = null;
    try { localStorage.setItem("c6e_active_user_v29", JSON.stringify(currentUser)); } catch (err) {}
    updateTopRightPlayerUI();
    renderAllStageSections();
    window.showMirrorToast(`Клан [${tag}] ${name} создан и сохранён!`);
  } catch (err) {
    window.showMirrorToast("Ошибка сохранения клана в базу. Проверьте подключение.", true);
  }
};

window.setLeaderboardTab = (tab) => { leaderboardTab = tab === "clans" ? "clans" : "players"; renderLeaderboardSection(); };

function renderLeaderboardSection() {
  const root = document.getElementById("leaderboard-stage-root");
  if (!root) return;
  const playersOnly = cloudUsers.filter(u => u.accountType !== "organizer");
  const sortedPlayers = [...playersOnly].sort((a, b) => (b.cp || 0) - (a.cp || 0) || (parseFloat(b.stats?.kd || 0) - parseFloat(a.stats?.kd || 0)));
  const sortedClans = [...cloudClans].sort((a, b) => (b.cp || 0) - (a.cp || 0) || (parseFloat(b.kd || 0) - parseFloat(a.kd || 0)));
  const buildRankBadge = (idx) => { const p = idx + 1; return `<div class="lb-rank-badge ${p <= 3 ? 'rank-' + p : ''}"><span>${p < 10 ? '0' + p : p}</span></div>`; };

  root.innerHTML = `
    <div class="mirror-card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
        <div><span class="crimson-live-badge"><span class="crimson-dot-pulse"></span> CYBER POINTS // RANKING</span><h2 style="font-family:var(--font-display); font-size:22px; font-weight:900; margin-top:8px;">ТАБЛИЦА ЛИДЕРОВ</h2></div>
        <div class="filter-pills-row">
          <button type="button" class="filter-pill-btn ${leaderboardTab === 'players' ? 'active' : ''}" onclick="window.setLeaderboardTab('players')">Рейтинг игроков (${sortedPlayers.length})</button>
          <button type="button" class="filter-pill-btn ${leaderboardTab === 'clans' ? 'active' : ''}" onclick="window.setLeaderboardTab('clans')">Рейтинг команд (${sortedClans.length})</button>
        </div>
      </div>

      <div class="glass-subcard" style="margin-bottom:16px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; padding:12px 15px;">
        <div style="font-size:11.5px; color:var(--white-soft); line-height:1.5;">
          <b style="color:var(--accent-soft);">Система Cyber Points (CP):</b>
          ${leaderboardTab === "players" ? `до <b>250 CP</b> за матч по табу (K/D &lt; 0.80 → 25 CP; 0.80–1.20 → 40–100 CP; от 1.25 и выше → 120–250 CP).` : `от <b>50+ CP</b> за победу по табу и <b>25 CP</b> за техническую победу.`}
        </div>
        <span class="cp-badge-pill">${getCPEmblemSVG(13)} LIVE CP RATING</span>
      </div>

      ${leaderboardTab === "players" ? `<div style="display:flex; flex-direction:column; gap:10px;">${sortedPlayers.map((u, idx) => { const c = getPlayerClan(u); const wr = u.stats?.matchesPlayed > 0 ? Math.round((u.stats.wins / u.stats.matchesPlayed) * 100) : 0; return `<div class="lb-row-card" onclick="window.viewPlayerProfile('${u.uid}')"><div style="display:flex; align-items:center; gap:14px;">${buildRankBadge(idx)}<img src="${escapeHTML(u.avatar)}" style="width:40px; height:40px; border-radius:50%; object-fit:cover; border:1.5px solid var(--accent-bright);"><div><div style="font-family:var(--font-display); font-size:13.5px; font-weight:900;">${escapeHTML(u.nick)}${renderUserBadgesHTML(u)}</div><div style="font-size:11px; color:var(--white-dim);">${c ? `[${escapeHTML(c.tag)}] ${escapeHTML(c.name)}` : 'Свободный агент'} • W/R ${wr}%</div></div></div><div style="display:flex; align-items:center; gap:8px;"><span class="glass-pill-badge">K/D ${escapeHTML(u.stats?.kd || '0.00')}</span><span class="cp-badge-pill">${getCPEmblemSVG(13)} ${u.cp || 0} CP</span></div></div>`; }).join("")}</div>` : (sortedClans.length === 0 ? `<div class="glass-subcard" style="text-align:center; padding:26px; font-size:12.5px; color:var(--white-dim);">Команды ещё не зарегистрированы (0).</div>` : `<div style="display:flex; flex-direction:column; gap:10px;">${sortedClans.map((c, idx) => { const wr = c.matches > 0 ? Math.round((c.wins / c.matches) * 100) : 0; return `<div class="lb-row-card" onclick="window.viewClanProfile('${c.id}')"><div style="display:flex; align-items:center; gap:14px;">${buildRankBadge(idx)}<img src="${escapeHTML(c.logo)}" style="width:40px; height:40px; border-radius:50%; object-fit:cover; border:1.5px solid var(--accent-bright);"><div><div style="font-family:var(--font-display); font-size:13.5px; font-weight:900;"><span style="color:var(--accent-soft);">[${escapeHTML(c.tag)}]</span> ${escapeHTML(c.name)}${renderClanBadgeHTML(c)}</div><div style="font-size:11px; color:var(--white-dim);">Бойцов: ${(c.members || []).length}/7 • W/R ${wr}%</div></div></div><div style="display:flex; align-items:center; gap:8px;"><span class="glass-pill-badge">K/D ${escapeHTML(c.kd || '0.00')}</span><span class="cp-badge-pill">${getCPEmblemSVG(13)} ${c.cp || 0} CP</span></div></div>`; }).join("")}</div>`)}
    </div>
  `;
}

window.onTeamSearchInput = (val) => { teamSearchQuery = val || ""; renderTeamsListOnly(); };
function renderTeamsListOnly() {
  const listRoot = document.getElementById("teams-search-results");
  if (!listRoot) return;
  const q = teamSearchQuery.trim().toLowerCase();
  const filtered = cloudClans.filter(c => {
    const matchText = !q || String(c.name || "").toLowerCase().includes(q) || String(c.tag || "").toLowerCase().includes(q);
    if (!matchText) return false;
    if (teamsFilterMode === "open") return Boolean(c.applicationsOpen);
    if (teamsFilterMode === "invites") return Boolean(currentUser && (c.invites || []).some(i => i.uid === currentUser.uid));
    return true;
  });

  if (filtered.length === 0) {
    listRoot.innerHTML = `<div class="glass-subcard" style="text-align:center; padding:26px; font-size:12.5px; color:var(--white-dim);">${teamsFilterMode === 'open' ? 'Кланов с открытыми заявками пока нет.' : (teamsFilterMode === 'invites' ? 'У вас нет активных приглашений в кланы.' : (q ? `По запросу «${escapeHTML(teamSearchQuery)}» кланы не найдены.` : 'Список кланов пока пуст.'))}</div>`;
    return;
  }

  listRoot.innerHTML = `
    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:12px;">
      ${filtered.map(c => {
        const hasInvite = currentUser && (c.invites || []).some(i => i.uid === currentUser.uid);
        return `
          <div class="glass-subcard" style="display:flex; flex-direction:column; justify-content:space-between; gap:10px;">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; cursor:pointer;" onclick="window.viewClanProfile('${c.id}')">
              <div style="display:flex; align-items:center; gap:11px;">
                <img src="${escapeHTML(c.logo)}" style="width:44px; height:44px; border-radius:50%; object-fit:cover; border:1.5px solid var(--accent-bright);">
                <div>
                  <div style="font-family:var(--font-display); font-size:13px; font-weight:900;"><span style="color:var(--accent-soft);">[${escapeHTML(c.tag)}]</span> ${escapeHTML(c.name)}${renderClanBadgeHTML(c)}</div>
                  <div style="font-size:11px; color:var(--white-dim);">Бойцов: ${(c.members || []).length}/7 • K/D ${escapeHTML(c.kd || '0.00')} • ${c.cp || 0} CP</div>
                </div>
              </div>
              <span class="glass-pill-badge" style="color:${c.applicationsOpen ? '#86efac' : 'var(--white-dim)'}; font-size:8px;">${c.applicationsOpen ? '● ОТКРЫТ' : 'ЗАКРЫТ'}</span>
            </div>
            ${c.recruitmentCriteria ? `<div class="clan-criteria-box" style="margin-top:0;">${escapeHTML(c.recruitmentCriteria)}</div>` : ''}
            <div style="display:flex; gap:7px; flex-wrap:wrap;">
              ${hasInvite && !currentUser?.clanId ? `
                <button type="button" class="auth-submit-btn" style="flex:1; padding:8px; font-size:10px;" onclick="window.respondClanInvite('${c.id}', true)">✓ Принять приглашение</button>
                <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:8px 11px; font-size:10px; color:#fb7185;" onclick="window.respondClanInvite('${c.id}', false)">Отклонить</button>
              ` : (c.applicationsOpen && currentUser && !currentUser.clanId && currentUser.accountType !== 'organizer' ? `
                <button type="button" class="auth-submit-btn" style="flex:1; padding:8px; font-size:10px;" onclick="window.applyToJoinClan('${c.id}')">Подать заявку</button>
              ` : '')}
              <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:8px 12px; font-size:10px;" onclick="window.viewClanProfile('${c.id}')">Профиль →</button>
            </div>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderTeamsSearchSection() {
  const root = document.getElementById("teams-stage-root");
  if (!root) return;
  const openCount = cloudClans.filter(c => c.applicationsOpen).length;
  const invCount = currentUser ? cloudClans.filter(c => (c.invites || []).some(i => i.uid === currentUser.uid)).length : 0;
  root.innerHTML = `
    <div class="mirror-card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:14px;">
        <div>
          <span class="crimson-live-badge"><span class="crimson-dot-pulse"></span> STANDOFF 2 // CLANS</span>
          <h2 style="font-family:var(--font-display); font-size:22px; font-weight:900; margin-top:8px;">КОМАНДЫ И ПОИСК КЛАНОВ</h2>
        </div>
        ${currentUser?.accountType !== "organizer" ? `<button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:9px 16px; font-size:10.5px;" onclick="window.viewClanProfile(null)"><i class="fas fa-shield-alt" style="color:var(--accent-soft);"></i> Мой клан</button>` : ''}
      </div>

      <div class="filter-pills-row" style="margin-bottom:12px;">
        <button type="button" class="filter-pill-btn ${teamsFilterMode === 'all' ? 'active' : ''}" onclick="window.setTeamsFilterMode('all')">Все кланы (${cloudClans.length})</button>
        <button type="button" class="filter-pill-btn ${teamsFilterMode === 'open' ? 'active' : ''}" onclick="window.setTeamsFilterMode('open')">Открытые заявки (${openCount})</button>
        <button type="button" class="filter-pill-btn ${teamsFilterMode === 'invites' ? 'active' : ''}" onclick="window.setTeamsFilterMode('invites')">Приглашения мне (${invCount})</button>
      </div>

      <div class="auth-input-box" style="margin-bottom:16px;">
        <i class="fas fa-search auth-input-icon-left" style="color:var(--accent-soft);"></i>
        <input type="text" id="teams-strict-search-inp" class="auth-input" value="${escapeHTML(teamSearchQuery)}" oninput="window.onTeamSearchInput(this.value)" placeholder="Поиск строго по названию или тегу клана...">
      </div>
      <div id="teams-search-results"></div>
    </div>
  `;
  renderTeamsListOnly();
}

function renderMatchesSection() {
  const root = document.getElementById("matches-stage-root");
  if (!root) return;
  root.innerHTML = `
    <div class="mirror-card">
      <div style="margin-bottom:16px;">
        <span class="crimson-live-badge"><span class="crimson-dot-pulse"></span> STANDOFF 2</span>
        <h2 style="font-family:var(--font-display); font-size:22px; font-weight:700; margin-top:8px;">Матчи и пул карт</h2>
      </div>
      <div class="glass-subcard" style="text-align:center; padding:26px; font-size:13px; color:var(--white-dim); margin-bottom:16px;">
        Активных матчей пока нет.
      </div>
      <div class="glass-subcard">
        <div style="font-family:var(--font-display); font-size:12px; font-weight:700; color:var(--accent-soft); margin-bottom:8px;">Официальный пул карт Standoff 2</div>
        <div class="so2-map-pool-grid">
          ${OFFICIAL_SO2_MAPS.map(mp => `
            <div class="so2-map-banner-card" style="background-image:url('${getMapBannerUrl(mp)}');">
              <span class="so2-map-banner-name">${mp}</span>
            </div>
          `).join("")}
        </div>
      </div>
    </div>
  `;
}

function renderScheduleSection() {
  const root = document.getElementById("schedule-stage-root");
  if (!root) return;
  root.innerHTML = `
    <div class="mirror-card">
      <div style="margin-bottom:16px;">
        <span class="crimson-live-badge"><span class="crimson-dot-pulse"></span> ГРАФИК</span>
        <h2 style="font-family:var(--font-display); font-size:22px; font-weight:700; margin-top:8px;">Расписание игр</h2>
      </div>
      <div class="glass-subcard" style="text-align:center; padding:30px; font-size:13px; color:var(--white-dim);">
        Запланированных игр пока нет.
      </div>
    </div>
  `;
}

// ============================================================================
// 9. АДМИНИСТРАЦИОННАЯ ПАНЕЛЬ ПЛАТФОРМЫ (/admin) + РЕГЛАМЕНТ + ПОДДЕРЖКА
// ============================================================================
window.setAdminPanelTab = (tab) => { adminPanelTab = tab; renderExtraSections(); };

let adminUserSearchQuery = "";

window.adminVerifyOrganizer = (uid, approve = true) => {
  if (!currentUser || !currentUser.isAdmin) return;
  const org = cloudUsers.find(u => u.uid === uid);
  if (!org) return;
  org.organizerStatus = approve ? "verified" : "unverified";
  org.isVerifiedOrganizer = Boolean(approve);
  pushUserNotification(org.uid, approve ? "Организация верифицирована" : "Верификация снята", approve ? "Вы получили статус верифицированного организатора и можете создавать турниры." : "Статус верифицированного организатора был изменён администрацией.", "info");
  syncArenaDataToCloud();
  renderAllStageSections();
  window.showMirrorToast(approve ? `Организация «${org.orgName || org.nick}» верифицирована!` : `Верификация «${org.orgName || org.nick}» снята.`);
};

window.adminApproveIdChange = (uid) => {
  if (!currentUser || !currentUser.isAdmin) return;
  const u = cloudUsers.find(x => x.uid === uid);
  if (!u) return;
  u.so2IdUpdatedAt = 0; u.so2IdChangeRequested = false;
  syncArenaDataToCloud(); renderAllStageSections();
  window.showMirrorToast(`Смена ID для ${u.nick} разблокирована!`);
};

window.submitAdminEditStatsModal = (e, uid) => {
  e.preventDefault();
  if (!currentUser || !currentUser.isAdmin) return;
  const u = cloudUsers.find(x => x.uid === uid);
  if (!u) return;
  const cpNum = Math.max(0, parseInt(document.getElementById("adm-ed-cp")?.value || "0", 10) || 0);
  const k = Math.max(0, parseInt(document.getElementById("adm-ed-k")?.value || "0", 10) || 0);
  const d = Math.max(0, parseInt(document.getElementById("adm-ed-d")?.value || "0", 10) || 0);
  const w = Math.max(0, parseInt(document.getElementById("adm-ed-w")?.value || "0", 10) || 0);
  const l = Math.max(0, parseInt(document.getElementById("adm-ed-l")?.value || "0", 10) || 0);
  u.cp = cpNum; u.kills = k; u.deaths = d; u.wins = w; u.losses = l; u.matchesPlayed = w + l;
  u.stats = { ...(u.stats || {}), kills: k, deaths: d, wins: w, losses: l, matchesPlayed: w + l, kd: d > 0 ? (k / d).toFixed(2) : k.toFixed(2) };
  window.closeSiteGlassModal();
  syncArenaDataToCloud();
  renderAllStageSections();
  window.showMirrorToast(`Статистика игрока ${u.nick} обновлена (${cpNum} CP).`);
};

window.adminEditPlayerStats = (uid) => {
  if (!currentUser || !currentUser.isAdmin) return;
  const u = cloudUsers.find(x => x.uid === uid);
  if (!u) return;
  openSiteGlassModal(
    `СТАТИСТИКА И CP: ${escapeHTML(u.nick)}`,
    `
      <form onsubmit="window.submitAdminEditStatsModal(event, '${u.uid}')" style="display:flex; flex-direction:column; gap:10px;">
        <div><label class="auth-label">Баланс CP</label><input type="number" id="adm-ed-cp" class="auth-input" style="padding:9px 12px;" min="0" value="${u.cp || 0}" required></div>
        <div class="c6e-modal-field-row">
          <div><label class="auth-label">Убийства (Kills)</label><input type="number" id="adm-ed-k" class="auth-input" style="padding:9px 12px;" min="0" value="${u.stats?.kills ?? u.kills ?? 0}"></div>
          <div><label class="auth-label">Смерти (Deaths)</label><input type="number" id="adm-ed-d" class="auth-input" style="padding:9px 12px;" min="0" value="${u.stats?.deaths ?? u.deaths ?? 0}"></div>
        </div>
        <div class="c6e-modal-field-row">
          <div><label class="auth-label">Победы (Wins)</label><input type="number" id="adm-ed-w" class="auth-input" style="padding:9px 12px;" min="0" value="${u.stats?.wins ?? u.wins ?? 0}"></div>
          <div><label class="auth-label">Поражения (Losses)</label><input type="number" id="adm-ed-l" class="auth-input" style="padding:9px 12px;" min="0" value="${u.stats?.losses ?? u.losses ?? 0}"></div>
        </div>
        <button type="submit" class="auth-submit-btn">СОХРАНИТЬ СТАТИСТИКУ</button>
      </form>
    `
  );
};

window.adminToggleUserAdmin = (uid) => {
  if (!currentUser || !currentUser.isAdmin) return;
  const u = cloudUsers.find(x => x.uid === uid);
  if (!u || u.uid === currentUser.uid) return window.showMirrorToast("Нельзя снять права с самого себя!", true);
  u.isAdmin = !u.isAdmin;
  if (u.isAdmin) u.isVerifiedOrganizer = true;
  syncArenaDataToCloud();
  renderAllStageSections();
  window.showMirrorToast(u.isAdmin ? `${u.nick} назначен Администратором!` : `Права Администратора сняты с ${u.nick}.`);
};

window.adminToggleBanUser = (uid) => {
  if (!currentUser || !currentUser.isAdmin) return;
  const u = cloudUsers.find(x => x.uid === uid);
  if (!u || u.uid === currentUser.uid) return window.showMirrorToast("Нельзя заблокировать самого себя!", true);
  u.banned = !u.banned;
  syncArenaDataToCloud();
  renderAllStageSections();
  window.showMirrorToast(u.banned ? `Игрок ${u.nick} заблокирован.` : `Игрок ${u.nick} разблокирован.`);
};

window.adminDeleteUser = async (uid) => {
  if (!currentUser || !currentUser.isAdmin) return;
  const u = cloudUsers.find(x => x.uid === uid);
  if (!u || u.uid === currentUser.uid) return window.showMirrorToast("Нельзя удалить собственный аккаунт Основателя!", true);
  if (!confirm(`Удалить профиль ${u.nick} из базы?`)) return;
  cloudUsers = cloudUsers.filter(x => x.uid !== uid);
  try { await deleteDoc(doc(db, "users", uid)); } catch (e) {}
  renderAllStageSections();
  window.showMirrorToast(`Профиль ${u.nick} удалён.`);
};


window.adminTogglePlayerVerified = (uid) => {
  if (!currentUser || !currentUser.isAdmin) return;
  const u = cloudUsers.find(x => x.uid === uid);
  if (!u) return;
  u.verifiedBadge = !u.verifiedBadge;
  syncArenaDataToCloud();
  renderAllStageSections();
  window.showMirrorToast(u.verifiedBadge ? `Игроку ${u.nick} выдана галочка!` : `Галочка снята с ${u.nick}.`);
};

window.adminTogglePlayerDev = (uid) => {
  if (!currentUser || !currentUser.isAdmin) return;
  const u = cloudUsers.find(x => x.uid === uid);
  if (!u) return;
  u.hasDevBadge = !u.hasDevBadge;
  syncArenaDataToCloud();
  renderAllStageSections();
  window.showMirrorToast(u.hasDevBadge ? `Игроку ${u.nick} выдана галочка Разработчика (DEV)!` : `Галочка DEV снята с ${u.nick}.`);
};

window.adminToggleClanVerified = (clanId) => {
  if (!currentUser || !currentUser.isAdmin) return;
  const c = cloudClans.find(x => x.id === clanId);
  if (!c) return;
  c.verifiedBadge = !c.verifiedBadge;
  syncArenaDataToCloud();
  renderAllStageSections();
  window.showMirrorToast(c.verifiedBadge ? `Клану [${c.tag}] выдана официальная галочка!` : `Галочка снята с клана [${c.tag}].`);
};

window.adminEditClanCP = (clanId) => {
  if (!currentUser || !currentUser.isAdmin) return;
  const c = cloudClans.find(x => x.id === clanId);
  if (!c) return;
  const val = prompt(`Новый CP для клана [${c.tag}] ${c.name} (сейчас ${c.cp || 0}):`, String(c.cp || 0));
  if (val === null) return;
  c.cp = Math.max(0, parseInt(val, 10) || 0);
  syncArenaDataToCloud();
  renderAllStageSections();
  window.showMirrorToast(`CP клана [${c.tag}] обновлён: ${c.cp}.`);
};

window.adminDeleteClan = async (clanId) => {
  if (!currentUser || !currentUser.isAdmin) return;
  const c = cloudClans.find(x => x.id === clanId);
  if (!c || !confirm(`Удалить клан [${c.tag}] ${c.name}?`)) return;
  cloudClans = cloudClans.filter(x => x.id !== clanId);
  cloudUsers.forEach(u => { if (u.clanId === clanId) u.clanId = null; });
  try { await deleteDoc(doc(db, "clans", clanId)); } catch (e) {}
  syncArenaDataToCloud();
  renderAllStageSections();
  window.showMirrorToast(`Клан [${c.tag}] удалён.`);
};

window.adminDeleteTournamentForce = async (trnId) => {
  if (!currentUser || !currentUser.isAdmin) return;
  const t = cloudTournaments.find(x => x.id === trnId);
  if (!t || !confirm(`Полностью удалить турнир «${t.name}»?`)) return;
  cloudTournaments = cloudTournaments.filter(x => x.id !== trnId);
  cloudMatches = cloudMatches.filter(m => m.tournamentId !== trnId);
  try { await deleteDoc(doc(db, "tournaments", trnId)); } catch (e) {}
  syncArenaDataToCloud();
  renderAllStageSections();
  window.showMirrorToast(`Турнир «${t.name}» удалён.`);
};

window.adminPinLiveMatch = (matchId) => {
  if (!currentUser || !currentUser.isAdmin) return;
  cloudMatches.forEach(m => { m.featuredOnHome = (m.id === matchId); if (m.id === matchId) m.status = "live"; });
  syncArenaDataToCloud();
  renderAllStageSections();
  window.showMirrorToast("Матч закреплён в главном LIVE-баннере на /feed!");
};

window.adminFinishLiveMatch = (matchId) => {
  if (!currentUser || !currentUser.isAdmin) return;
  const m = cloudMatches.find(x => x.id === matchId);
  if (!m) return;
  m.status = "finished";
  m.featuredOnHome = false;
  syncArenaDataToCloud();
  renderAllStageSections();
  window.showMirrorToast("LIVE-статус матча снят.");
};

window.adminDeleteGlobalChatMsg = async (msgId) => {
  if (!currentUser || !currentUser.isAdmin) return;
  cloudGlobalChat = cloudGlobalChat.filter(m => m.id !== msgId);
  try { await deleteDoc(doc(db, "chat_global", msgId)); } catch (e) {}
  renderAllStageSections();
  window.showMirrorToast("Сообщение удалено из общего чата.");
};

window.adminClearAllGlobalChat = async () => {
  if (!currentUser || !currentUser.isAdmin) return;
  if (!confirm("Очистить ВСЕ сообщения в общем чате?")) return;
  const ids = cloudGlobalChat.map(m => m.id);
  cloudGlobalChat = [];
  for (const id of ids) { try { await deleteDoc(doc(db, "chat_global", id)); } catch (e) {} }
  renderAllStageSections();
  window.showMirrorToast("Общий чат полностью очищен.");
};

window.adminSendGlobalBroadcast = (e) => {
  e.preventDefault();
  if (!currentUser || !currentUser.isAdmin) return;
  const title = (document.getElementById("adm-bcast-title")?.value || "").trim();
  const text = (document.getElementById("adm-bcast-text")?.value || "").trim();
  if (!title || !text) return window.showMirrorToast("Заполните заголовок и текст объявления!", true);
  cloudUsers.forEach(u => pushUserNotification(u.uid, title, text, "info"));
  document.getElementById("adm-bcast-title").value = "";
  document.getElementById("adm-bcast-text").value = "";
  window.showMirrorToast(`Уведомление отправлено всем (${cloudUsers.length}) пользователям!`);
};

window.adminCloseTicket = async (tktId) => {
  if (!currentUser || !currentUser.isAdmin) return;
  cloudTickets = cloudTickets.filter(t => t.id !== tktId);
  try { await deleteDoc(doc(db, "tickets", tktId)); } catch (e) {}
  renderExtraSections();
  window.showMirrorToast("Тикет закрыт и удалён.");
};

window.adminSaveDevSiteConfig = (e) => {
  e.preventDefault();
  if (!currentUser || !currentUser.isAdmin) return;
  const cfg = {
    adEnabled: Boolean(document.getElementById("dev-ad-enabled")?.checked),
    adTitle: (document.getElementById("dev-ad-title")?.value || "").trim() || "Здесь могла бы быть ваша реклама",
    adSub: (document.getElementById("dev-ad-sub")?.value || "").trim() || "Рекламный щит • Cyber 6 Tournament",
    adUrl: (document.getElementById("dev-ad-url")?.value || "").trim(),
    newsBadge: (document.getElementById("dev-news-badge")?.value || "").trim() || "ОБТ • 1 ДЕКАБРЯ",
    newsTitle: (document.getElementById("dev-news-title")?.value || "").trim() || "СТАРТ CYBER 6 TOURNAMENT",
    newsText: (document.getElementById("dev-news-text")?.value || "").trim(),
    maintenanceBanner: (document.getElementById("dev-maint-text")?.value || "").trim()
  };
  try { localStorage.setItem("c6e_dev_site_config", JSON.stringify(cfg)); } catch (err) {}
  renderAllStageSections();
  window.showMirrorToast("Настройки Главной страницы применены!");
};

window.onAdminUserSearchInput = (val) => {
  adminUserSearchQuery = String(val || "").trim().toLowerCase();
  renderExtraSections();
};

window.submitSupportTicket = (e) => {
  e.preventDefault();
  if (!currentUser) return window.goRoute("/authorization");
  const category = (document.getElementById("sup-cat")?.value || "Технический вопрос").trim();
  const message = (document.getElementById("sup-msg")?.value || "").trim();
  if (!message) return window.showMirrorToast("Опишите ваш вопрос!", true);
  cloudTickets.unshift({
    id: "TKT_" + Date.now().toString(36).toUpperCase(),
    uid: currentUser.uid,
    authorNick: currentUser.nick,
    authorUid: currentUser.uid,
    category,
    message,
    status: "Открыт"
  });
  syncArenaDataToCloud(); renderExtraSections();
  window.showMirrorToast("Обращение отправлено!");
};

function renderExtraSections() {
  const moreEl = document.getElementById("more-stage-root");
  if (!moreEl) return;

  if (selectedExtraSectionKey === "rules") {
    const rules = [
      { n: "01", t: "АККАУНТЫ И РОЛИ", d: "Игроки участвуют в турнирах и создают кланы. Создавать турниры могут только верифицированные организаторы и Администрация CYBER 6 Organization." },
      { n: "02", t: "ВЕРИФИКАЦИЯ ОРГАНИЗАТОРОВ", d: "Организатор обязан указать название организации, соцсети (VK/TG/YouTube/TikTok) и подтвердить обязательство честного проведения турниров и выдачи призовых." },
      { n: "03", t: "СПОСОБЫ УЧАСТИЯ И СПОНСОР", d: "Участие в турнирах возможно за Gold либо бесплатно за подписки (минимум 5 подписок от команды на ТГК или ВК). Обязательный спонсор каждого турнира — CYBER 6 Organization." },
      { n: "04", t: "CYBER POINTS (CP) И GOLD", d: "Командам начисляется 50+ CP за победу (25 CP тех. победа), игрокам — до 250 CP по итогам таба. Призовые фонды выплачиваются в Gold." }
    ];
    moreEl.innerHTML = `<div class="mirror-card"><span class="crimson-live-badge"><span class="crimson-dot-pulse"></span> OFFICIAL RULES</span><h2 style="font-family:var(--font-display); font-size:22px; font-weight:900; margin:8px 0 16px 0;">РЕГЛАМЕНТ CYBER 6 TOURNAMENT</h2><div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(250px, 1fr)); gap:12px;">${rules.map(r => `<div class="glass-subcard"><div style="font-family:var(--font-display); font-size:10px; color:var(--accent-soft); font-weight:800;">РАЗДЕЛ ${r.n}</div><div style="font-family:var(--font-display); font-size:13.5px; font-weight:900; margin:4px 0 6px 0;">${r.t}</div><div style="font-size:12px; color:var(--white-soft);">${r.d}</div></div>`).join("")}</div></div>`;
    return;
  }

  if (selectedExtraSectionKey === "support") {
    const myTickets = currentUser ? cloudTickets.filter(t => t.authorUid === currentUser.uid || t.uid === currentUser.uid) : [];
    moreEl.innerHTML = `<div class="mirror-card"><div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:16px;"><div><span class="crimson-live-badge"><span class="crimson-dot-pulse"></span> SUPPORT 24/7</span><h2 style="font-family:var(--font-display); font-size:22px; font-weight:900; margin-top:8px;">ТЕХНИЧЕСКАЯ ПОДДЕРЖКА</h2></div><a href="https://t.me/kascheff" target="_blank" rel="noopener" class="social-auth-btn" style="flex:0 0 auto; padding:9px 16px; text-decoration:none;">Связаться с администратором</a></div><form onsubmit="window.submitSupportTicket(event)" class="glass-subcard" style="margin-bottom:16px;"><div class="auth-form-group"><label class="auth-label">Категория</label><input type="hidden" id="sup-cat" value="Спорный матч"><div class="glass-select-wrap" id="sup-cat-dd"><button type="button" class="glass-select-trigger" onclick="window.toggleGlassDropdown('sup-cat-dd', event)"><span id="sup-cat-lbl">Спорный матч</span><i class="fas fa-chevron-down" style="font-size:11px; color:var(--accent-soft);"></i></button><div class="glass-select-menu">${["Спорный матч", "Смена Standoff 2 ID", "Жалоба на организатора", "Технический вопрос"].map(c => `<button type="button" class="glass-select-option" onclick="window.selectGlassDropdownOption('sup-cat-dd','sup-cat','sup-cat-lbl','${c}')">${c}</button>`).join("")}</div></div></div><div class="auth-form-group"><label class="auth-label">Сообщение</label><textarea id="sup-msg" class="auth-input" rows="3" style="padding:11px 14px;" required></textarea></div><button type="submit" class="auth-submit-btn">ОТПРАВИТЬ</button></form>${myTickets.map(t => `<div class="glass-subcard" style="margin-bottom:8px;"><b style="color:var(--accent-soft);">${escapeHTML(t.category)}</b><div style="font-size:12px; color:var(--white-soft); margin-top:3px;">${escapeHTML(t.message)}</div></div>`).join("")}</div>`;
    return;
  }

  // ПОЛНАЯ АДМИН-ПАНЕЛЬ РАЗРАБОТЧИКА И ОСНОВАТЕЛЯ (/admin)
  if (!currentUser || !currentUser.isAdmin) {
    moreEl.innerHTML = `<div class="mirror-card" style="text-align:center; padding:36px;">Доступ открыт только Администрации ${OFFICIAL_SPONSOR_NAME}.</div>`;
    return;
  }

  const pendingOrgs = cloudUsers.filter(u => u.accountType === "organizer" && u.organizerStatus === "pending");
  const idReqs = cloudUsers.filter(u => u.so2IdChangeRequested);
  const filteredUsers = adminUserSearchQuery
    ? cloudUsers.filter(u => (u.nick || "").toLowerCase().includes(adminUserSearchQuery) || (u.email || "").toLowerCase().includes(adminUserSearchQuery) || (u.so2Id || "").toLowerCase().includes(adminUserSearchQuery))
    : cloudUsers;
  const devCfg = getDevSiteConfig();

  moreEl.innerHTML = `
    <div class="mirror-card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
        <div>
          <span class="official-c6e-badge">DEVELOPER & FOUNDER CONTROL // ${OFFICIAL_SPONSOR_NAME}</span>
          <h2 style="font-family:var(--font-display); font-size:21px; font-weight:900; color:#ffffff; margin-top:8px;">
            ПАНЕЛЬ УПРАВЛЕНИЯ ПЛАТФОРМОЙ
          </h2>
        </div>
        <div class="filter-pills-row">
          <button type="button" class="filter-pill-btn ${adminPanelTab === 'verify' ? 'active' : ''}" onclick="window.setAdminPanelTab('verify')">Заявки (${pendingOrgs.length})</button>
          
          <button type="button" class="filter-pill-btn ${adminPanelTab === 'manage' ? 'active' : ''}" onclick="window.setAdminPanelTab('manage')">Игроки и Кланы</button>
          
          <button type="button" class="filter-pill-btn ${adminPanelTab === 'moderation' ? 'active' : ''}" onclick="window.setAdminPanelTab('moderation')">Чат и Тикеты (${idReqs.length + cloudTickets.length})</button>
          <button type="button" class="filter-pill-btn ${adminPanelTab === 'site' ? 'active' : ''}" onclick="window.setAdminPanelTab('site')">Настройки сайта</button>
        </div>
      </div>

      <div class="admin-kpi-row">
        <div class="admin-kpi-tile"><div class="feed-stat-lbl">ПОЛЬЗОВАТЕЛЕЙ</div><div class="feed-stat-num">${cloudUsers.length}</div></div>
        <div class="admin-kpi-tile"><div class="feed-stat-lbl">КЛАНОВ</div><div class="feed-stat-num">${cloudClans.length}</div></div>
        <div class="admin-kpi-tile"><div class="feed-stat-lbl">ТУРНИРОВ</div><div class="feed-stat-num">${cloudTournaments.length}</div></div>
        <div class="admin-kpi-tile"><div class="feed-stat-lbl">LIVE МАТЧЕЙ</div><div class="feed-stat-num" style="color:var(--accent-soft);">${cloudMatches.filter(m => m.status === 'live').length}</div></div>
      </div>

      ${adminPanelTab === "verify" ? (pendingOrgs.length === 0 ? `
        <div class="glass-subcard" style="text-align:center; padding:24px; font-size:12.5px; color:var(--white-dim);">Новых заявок на верификацию организаторов нет.</div>
      ` : `
        <div style="display:flex; flex-direction:column; gap:10px;">
          ${pendingOrgs.map(org => `
            <div class="glass-subcard" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
              <div>
                <div style="font-family:var(--font-display); font-size:14px; font-weight:900; color:#ffffff;">${escapeHTML(org.orgName || 'Без названия')}</div>
                <div style="font-size:11.5px; color:var(--white-soft); margin-top:2px;">Организатор: <b>${escapeHTML(org.nick)}</b> • Email: ${escapeHTML(org.email || '')}</div>
                <div class="org-socials-row" style="margin-top:6px;">
                  ${Object.keys(org.orgSocials || {}).map(k => `<a href="${escapeHTML(org.orgSocials[k])}" target="_blank" class="glass-pill-badge" style="text-decoration:none;">${k.toUpperCase()}</a>`).join("")}
                </div>
              </div>
              <div style="display:flex; gap:8px;">
                <button type="button" class="auth-submit-btn" style="width:auto; padding:8px 16px; font-size:10px;" onclick="window.adminVerifyOrganizer('${org.uid}', true)">✓ Верифицировать</button>
                <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:8px 14px; font-size:10px; color:#fb7185;" onclick="window.adminVerifyOrganizer('${org.uid}', false)">Отклонить</button>
              </div>
            </div>
          `).join("")}
        </div>
      `) : ''}

      

      ${adminPanelTab === "manage" ? `
        <div class="glass-subcard" style="margin-bottom:14px;">
          <input type="text" class="auth-input" style="padding-left:14px; margin-bottom:12px;" placeholder="Поиск игрока по нику, Email или SO2 ID..." value="${escapeHTML(adminUserSearchQuery)}" oninput="window.onAdminUserSearchInput(this.value)">
          <div style="display:flex; flex-direction:column; gap:8px; max-height:380px; overflow-y:auto;">
            ${filteredUsers.map(u => `
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding:9px 10px; border-radius:10px; background:rgba(255,255,255,0.03); border:1px solid var(--edge-light);">
                <div style="cursor:pointer;" onclick="window.viewPlayerProfile('${u.uid}')">
                  <b>${escapeHTML(u.nick)}</b>${renderUserBadgesHTML(u)}
                  <span style="font-size:11px; color:var(--accent-soft); margin-left:6px;">${u.cp || 0} CP</span>
                  ${u.isAdmin ? `<span class="official-c6e-badge" style="margin-left:6px;">ADMIN</span>` : ''}
                  ${u.isVerifiedOrganizer || u.organizerStatus === 'verified' ? `<span class="verified-org-check" style="margin-left:6px;">ORG</span>` : ''}
                  ${u.banned ? `<span class="glass-pill-badge" style="color:#fb7185; margin-left:6px;">BAN</span>` : ''}
                  <div style="font-size:10.5px; color:var(--white-dim);">${escapeHTML(u.email || '')} • SO2: ${escapeHTML(u.so2Id || '—')}</div>
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:5px 9px; font-size:9.5px;" onclick="window.adminEditPlayerStats('${u.uid}')">CP / Статы</button>
                  <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:5px 9px; font-size:9.5px; color:#38bdf8;" onclick="window.adminTogglePlayerVerified('${u.uid}')">${u.verifiedBadge ? 'Снять ✓' : '+ Галочка'}</button>
                  <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:5px 9px; font-size:9.5px; color:#fde047;" onclick="window.adminTogglePlayerDev('${u.uid}')">${u.hasDevBadge ? 'Снять DEV' : '+ DEV'}</button>
                  <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:5px 9px; font-size:9.5px;" onclick="window.adminVerifyOrganizer('${u.uid}', ${!(u.isVerifiedOrganizer || u.organizerStatus === 'verified')})">${(u.isVerifiedOrganizer || u.organizerStatus === 'verified') ? 'Снять Орг' : 'Выдать Орг'}</button>
                  <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:5px 9px; font-size:9.5px;" onclick="window.adminToggleUserAdmin('${u.uid}')">${u.isAdmin ? 'Снять Адм' : 'Дать Адм'}</button>
                  <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:5px 9px; font-size:9.5px; color:#fb7185;" onclick="window.adminToggleBanUser('${u.uid}')">${u.banned ? 'Разбан' : 'Бан'}</button>
                  <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:5px 9px; font-size:9.5px; color:#fb7185;" onclick="window.adminDeleteUser('${u.uid}')">✕</button>
                </div>
              </div>
            `).join("")}
          </div>
        </div>
        <div class="glass-subcard">
          <div style="font-family:var(--font-display); font-size:12px; font-weight:900; color:var(--accent-soft); margin-bottom:10px;">УПРАВЛЕНИЕ КЛАНАМИ (${cloudClans.length})</div>
          ${cloudClans.length === 0 ? `<div style="font-size:12px; color:var(--white-dim);">Кланов пока нет.</div>` : `
            <div style="display:flex; flex-direction:column; gap:8px;">
              ${cloudClans.map(c => `
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding:8px 10px; border-radius:10px; background:rgba(255,255,255,0.03); border:1px solid var(--edge-light);">
                  <div><b>[${escapeHTML(c.tag)}] ${escapeHTML(c.name)}</b>${renderClanBadgeHTML(c)} • <span style="color:var(--accent-soft);">${c.cp || 0} CP</span> • Участников: ${(c.members || []).length}</div>
                  <div style="display:flex; gap:6px;">
                    <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:5px 10px; font-size:9.5px; color:#38bdf8;" onclick="window.adminToggleClanVerified('${c.id}')">${c.verifiedBadge ? 'Снять ✓' : '+ Галочка'}</button>
                    <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:5px 10px; font-size:9.5px;" onclick="window.adminEditClanCP('${c.id}')">Изменить CP</button>
                    <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:5px 10px; font-size:9.5px; color:#fb7185;" onclick="window.adminDeleteClan('${c.id}')">Удалить</button>
                  </div>
                </div>
              `).join("")}
            </div>
          `}
        </div>
      ` : ''}

      ${adminPanelTab === "tournaments" ? `
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:14px;">
          <div class="glass-subcard">
            <div style="font-family:var(--font-display); font-size:12px; font-weight:900; color:var(--accent-soft); margin-bottom:10px;">ВСЕ ТУРНИРЫ (${cloudTournaments.length})</div>
            ${cloudTournaments.length === 0 ? `<div style="font-size:12px; color:var(--white-dim);">Турниров пока нет.</div>` : cloudTournaments.map(t => `
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 0; border-bottom:1px solid var(--edge-light); font-size:12px;">
                <div><b>${escapeHTML(t.name)}</b><div style="font-size:10.5px; color:var(--white-dim);">${escapeHTML(t.format)} • ${escapeHTML(t.prizeGold)} Gold</div></div>
                <div style="display:flex; gap:6px;">
                  <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:5px 9px; font-size:9.5px;" onclick="window.openTournamentDetails('${t.id}')">Открыть</button>
                  <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:5px 9px; font-size:9.5px; color:#fb7185;" onclick="window.adminDeleteTournamentForce('${t.id}')">Удалить</button>
                </div>
              </div>
            `).join("")}
          </div>
          <div class="glass-subcard">
            <div style="font-family:var(--font-display); font-size:12px; font-weight:900; color:var(--accent-soft); margin-bottom:10px;">УПРАВЛЕНИЕ LIVE-БАННЕРОМ НА ГЛАВНОЙ (${cloudMatches.length})</div>
            ${cloudMatches.length === 0 ? `<div style="font-size:12px; color:var(--white-dim);">Матчей пока нет.</div>` : cloudMatches.slice(0, 12).map(m => `
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 0; border-bottom:1px solid var(--edge-light); font-size:11.5px;">
                <div><b>${escapeHTML(getMatchSideName(m.teamA))}</b> vs <b>${escapeHTML(getMatchSideName(m.teamB))}</b> (${escapeHTML(m.map || 'Sandstone')})</div>
                <div style="display:flex; gap:5px;">
                  <button type="button" class="auth-submit-btn" style="width:auto; padding:5px 9px; font-size:9px;" onclick="window.adminPinLiveMatch('${m.id}')">${m.featuredOnHome ? '★ В эфире' : 'На Главную LIVE'}</button>
                  ${m.status === 'live' ? `<button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:5px 8px; font-size:9px; color:#fb7185;" onclick="window.adminFinishLiveMatch('${m.id}')">Стоп</button>` : ''}
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      ` : ''}

      ${adminPanelTab === "moderation" ? `
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:14px;">
          <div class="glass-subcard">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
              <span style="font-family:var(--font-display); font-size:11.5px; font-weight:900; color:var(--accent-soft);">ОБЩИЙ ЧАТ (${cloudGlobalChat.length})</span>
              <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:4px 9px; font-size:9.5px; color:#fb7185;" onclick="window.adminClearAllGlobalChat()">Очистить всё</button>
            </div>
            <div style="max-height:220px; overflow-y:auto;">
              ${cloudGlobalChat.length === 0 ? `<div style="font-size:12px; color:var(--white-dim);">Сообщений нет.</div>` : cloudGlobalChat.slice().reverse().slice(0, 20).map(m => `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:6px 0; border-bottom:1px solid var(--edge-light); font-size:11.5px;">
                  <span><b>${escapeHTML(m.nick)}:</b> ${escapeHTML(m.text)}</span>
                  <button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:3px 7px; font-size:9px; color:#fb7185;" onclick="window.adminDeleteGlobalChatMsg('${m.id}')">✕</button>
                </div>
              `).join("")}
            </div>
          </div>
          <div class="glass-subcard">
            <div style="font-family:var(--font-display); font-size:11.5px; font-weight:900; color:var(--accent-soft); margin-bottom:10px;">РАССЫЛКА УВЕДОМЛЕНИЙ ВСЕМ ИГРОКАМ</div>
            <form onsubmit="window.adminSendGlobalBroadcast(event)" style="display:flex; flex-direction:column; gap:8px;">
              <input type="text" id="adm-bcast-title" class="auth-input" style="padding-left:12px;" placeholder="Заголовок объявления" required>
              <textarea id="adm-bcast-text" class="auth-input" rows="2" style="padding:9px 12px;" placeholder="Текст уведомления для всех игроков..." required></textarea>
              <button type="submit" class="auth-submit-btn" style="padding:9px; font-size:10.5px;">ОТПРАВИТЬ ВСЕМ</button>
            </form>
          </div>
          <div class="glass-subcard">
            <div style="font-family:var(--font-display); font-size:11.5px; font-weight:900; color:var(--accent-soft); margin-bottom:10px;">ЗАПРОСЫ SO2 ID (${idReqs.length}) И ТИКЕТЫ (${cloudTickets.length})</div>
            ${idReqs.map(u => `<div style="display:flex; justify-content:space-between; align-items:center; padding:6px 0; font-size:11.5px;"><span>ID: <b>${escapeHTML(u.nick)}</b>${renderUserBadgesHTML(u)} (${escapeHTML(u.so2Id)})</span><button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:4px 9px; font-size:9.5px;" onclick="window.adminApproveIdChange('${u.uid}')">Разрешить</button></div>`).join("")}
            ${cloudTickets.map(t => `<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:6px 0; border-bottom:1px solid var(--edge-light); font-size:11.5px;"><span><b>${escapeHTML(t.authorNick)}</b> (${escapeHTML(t.category)}): ${escapeHTML(t.message)}</span><button type="button" class="social-auth-btn" style="flex:0 0 auto; padding:3px 7px; font-size:9px; color:#86efac;" onclick="window.adminCloseTicket('${t.id}')">✓</button></div>`).join("")}
            ${idReqs.length === 0 && cloudTickets.length === 0 ? `<div style="font-size:12px; color:var(--white-dim);">Запросов и тикетов нет.</div>` : ''}
          </div>
        </div>
      ` : ''}

      ${adminPanelTab === "site" ? `
        <form onsubmit="window.adminSaveDevSiteConfig(event)" class="glass-subcard" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:12px;">
          <div class="auth-form-group" style="margin:0;">
            <label class="auth-label">Рекламный щит (заголовок)</label>
            <input type="text" id="dev-ad-title" class="auth-input" style="padding-left:12px;" value="${escapeHTML(devCfg.adTitle)}">
          </div>
          <div class="auth-form-group" style="margin:0;">
            <label class="auth-label">Подпись рекламного щита</label>
            <input type="text" id="dev-ad-sub" class="auth-input" style="padding-left:12px;" value="${escapeHTML(devCfg.adSub)}">
          </div>
          <div class="auth-form-group" style="margin:0;">
            <label class="auth-label">Ссылка кнопки «Заказать»</label>
            <input type="text" id="dev-ad-url" class="auth-input" style="padding-left:12px;" value="${escapeHTML(devCfg.adUrl)}" placeholder="https://t.me/kascheff">
          </div>
          <div class="auth-form-group" style="margin:0;">
            <label class="auth-label">Бейдж главного анонса</label>
            <input type="text" id="dev-news-badge" class="auth-input" style="padding-left:12px;" value="${escapeHTML(devCfg.newsBadge)}">
          </div>
          <div class="auth-form-group" style="margin:0;">
            <label class="auth-label">Заголовок главного анонса</label>
            <input type="text" id="dev-news-title" class="auth-input" style="padding-left:12px;" value="${escapeHTML(devCfg.newsTitle)}">
          </div>
          <div class="auth-form-group" style="margin:0;">
            <label class="auth-label">Текст главного анонса</label>
            <input type="text" id="dev-news-text" class="auth-input" style="padding-left:12px;" value="${escapeHTML(devCfg.newsText)}">
          </div>
          <div class="auth-form-group" style="margin:0; grid-column:1 / -1;">
            <label class="auth-label">Предупреждение о тех. работах (оставьте пустым, чтобы скрыть)</label>
            <input type="text" id="dev-maint-text" class="auth-input" style="padding-left:12px;" value="${escapeHTML(devCfg.maintenanceBanner)}" placeholder="Например: Идёт обновление серверов до 22:00">
          </div>
          <label style="display:flex; align-items:center; gap:8px; font-size:12px; color:var(--white-soft); cursor:pointer;">
            <input type="checkbox" id="dev-ad-enabled" ${devCfg.adEnabled ? 'checked' : ''}> Показывать рекламный блок на Главной
          </label>
          <button type="submit" class="auth-submit-btn">СОХРАНИТЬ НАСТРОЙКИ САЙТА</button>
        </form>
      ` : ''}
    </div>
  `;
}

// ============================================================================
// 10. АВТОРИЗАЦИЯ И РЕГИСТРАЦИЯ (/authorization) — ВЫБОР: ИГРОК ИЛИ ОРГАНИЗАТОР
// ============================================================================
window.setRegisterAccountType = (type) => {
  registerAccountType = type === "organizer" ? "organizer" : "player";
  renderLoginSection();
};

window.liveValidateRegisterForm = () => {
  const nickInp = document.getElementById("reg-username-inp");
  const emailInp = document.getElementById("reg-email-inp");
  const passInp = document.getElementById("reg-password-inp");
  const confirmInp = document.getElementById("reg-password-confirm-inp");
  const submitBtn = document.getElementById("reg-submit-btn");
  if (!nickInp || !passInp || !confirmInp) return;

  const nCheck = validateNicknameLive(nickInp.value);
  const pCheck = validatePasswordLive(passInp.value);
  const emailVal = (emailInp?.value || "").trim();
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal);
  const confirmMatch = confirmInp.value.length > 0 && confirmInp.value === passInp.value;

  const setInputState = (el, touched, isOk) => { if (!el) return; el.classList.remove("input-valid", "input-invalid"); if (touched) el.classList.add(isOk ? "input-valid" : "input-invalid"); };
  setInputState(nickInp, nickInp.value.length > 0, nCheck.ok);
  setInputState(emailInp, emailVal.length > 0, emailOk);
  setInputState(passInp, passInp.value.length > 0, pCheck.ok);
  setInputState(confirmInp, confirmInp.value.length > 0, confirmMatch);

  const setRule = (id, touched, ok, text) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.className = "val-rule " + (!touched ? "" : (ok ? "ok" : "err"));
    el.innerHTML = `<i class="fas ${!touched ? 'fa-circle' : (ok ? 'fa-check-circle' : 'fa-times-circle')}" style="font-size:10px;"></i> <span>${text}</span>`;
  };

  const nT = nickInp.value.length > 0;
  setRule("val-nick-latin", nT, nCheck.latinOnly && nCheck.lengthOk, "Только английские (латинские) буквы, 3–16 символов");
  setRule("val-nick-clean", nT, nCheck.cleanWords, "Без матов, брани и запрещённых слов");
  setRule("val-nick-unique", nT, nCheck.isUnique, "Никнейм свободен и не занят");

  const pT = passInp.value.length > 0;
  setRule("val-pass-chars", pT, pCheck.allowedChars && pCheck.minLen, "Только латиница и цифры, минимум 6 символов");
  setRule("val-pass-upper", pT, pCheck.hasUpper, "Минимум 1 заглавная буква (A-Z)");
  setRule("val-pass-lower", pT, pCheck.hasLower, "Минимум 1 строчная буква (a-z)");
  setRule("val-pass-digit", pT, pCheck.hasDigit, "Минимум 1 цифра (0-9)");
  setRule("val-pass-match", confirmInp.value.length > 0, confirmMatch, "Пароли совпадают");

  if (submitBtn) submitBtn.disabled = !(nCheck.ok && emailOk && pCheck.ok && confirmMatch);
};

function renderLoginSection() {
  const root = document.getElementById("login-stage-root");
  if (!root) return;
  root.innerHTML = `
    <div class="login-stage-wrapper">
      <div class="cyber-auth-card">
        <button type="button" class="auth-back-home-pill" onclick="window.goRoute('/feed')">← На главную</button>
        <div class="auth-logo-wrap"><img src="Logotip.png" alt="CYBER 6" class="auth-logo-img"></div>
        <div class="auth-brand-h1">CYBER 6</div>
        <div class="auth-brand-sub">TOURNAMENT</div>

        <div class="auth-mode-switcher">
          <button type="button" class="auth-switch-btn ${authTabMode === 'login' ? 'active' : ''}" onclick="window.switchAuthTab('login')">LOGIN</button>
          <button type="button" class="auth-switch-btn ${authTabMode === 'register' ? 'active' : ''}" onclick="window.switchAuthTab('register')">REGISTER</button>
        </div>

        ${authTabMode === "login" ? `
          <form onsubmit="window.submitEmailOrUsernameLogin(event)" autocomplete="on">
            <div class="auth-form-group"><div class="auth-label-row"><label class="auth-label">Email or Username</label></div><div class="auth-input-box"><i class="far fa-user auth-input-icon-left"></i><input type="text" id="login-identity-inp" class="auth-input" placeholder="Enter your email or username" required></div></div>
            <div class="auth-form-group"><div class="auth-label-row"><label class="auth-label">Password</label><span class="auth-show-hide-txt" onclick="window.toggleAuthPasswordVisibility()">Show/Hide</span></div><div class="auth-input-box"><i class="fas fa-lock auth-input-icon-left"></i><input type="${isPasswordVisible ? 'text' : 'password'}" id="login-password-inp" class="auth-input" placeholder="••••••••••••" required><i class="far ${isPasswordVisible ? 'fa-eye' : 'fa-eye-slash'} auth-input-icon-right" onclick="window.toggleAuthPasswordVisibility()"></i></div></div>
            <div class="auth-options-row"><label class="auth-remember-lbl"><input type="checkbox" id="login-remember-chk" checked><span>Remember me</span></label><span class="auth-forgot-link" onclick="window.handleForgotPasswordClick()">Forgot Password?</span></div>
            <button type="submit" class="auth-submit-btn">LOGIN</button>
          </form>
          <div class="auth-footer-switch">Нет аккаунта? <a onclick="window.switchAuthTab('register')">Создать аккаунт</a></div>
        ` : `
          <form onsubmit="window.submitNewAccountRegister(event)" autocomplete="off">
            <!-- ВЫБОР РОЛИ ПРИ РЕГИСТРАЦИИ: ИГРОК ИЛИ ОРГАНИЗАТОР -->
            <div class="auth-label" style="text-align:left; margin-bottom:6px;">Кем вы регистрируетесь?</div>
            <div class="role-picker-grid">
              <button type="button" class="role-pick-card ${registerAccountType === 'player' ? 'active' : ''}" onclick="window.setRegisterAccountType('player')">
                <i class="fas fa-crosshairs" style="font-size:16px; color:var(--accent-soft);"></i>
                <b style="font-family:var(--font-display); font-size:10.5px;">ИГРОК</b>
                <span style="font-size:9.5px; color:var(--white-dim);">Кланы и участие</span>
              </button>
              <button type="button" class="role-pick-card ${registerAccountType === 'organizer' ? 'active' : ''}" onclick="window.setRegisterAccountType('organizer')">
                <i class="fas fa-trophy" style="font-size:16px; color:var(--accent-soft);"></i>
                <b style="font-family:var(--font-display); font-size:10.5px;">ОРГАНИЗАТОР</b>
                <span style="font-size:9.5px; color:var(--white-dim);">Турниры + верификация</span>
              </button>
            </div>

            <div class="auth-form-group">
              <div class="auth-label-row"><label class="auth-label">${registerAccountType === 'organizer' ? 'Ник Организатора (латиница)' : 'Никнейм (только латиница)'}</label></div>
              <div class="auth-input-box"><i class="far fa-user auth-input-icon-left"></i><input type="text" id="reg-username-inp" class="auth-input" placeholder="Shadow" oninput="window.liveValidateRegisterForm()" required></div>
              <div class="validation-checklist">
                <div class="val-rule" id="val-nick-latin"><i class="fas fa-circle" style="font-size:10px;"></i> <span>Только английские (латинские) буквы, 3–16 символов</span></div>
                <div class="val-rule" id="val-nick-clean"><i class="fas fa-circle" style="font-size:10px;"></i> <span>Без матов, брани и запрещённых слов</span></div>
                <div class="val-rule" id="val-nick-unique"><i class="fas fa-circle" style="font-size:10px;"></i> <span>Никнейм свободен и не занят</span></div>
              </div>
            </div>

            <div class="auth-form-group"><div class="auth-label-row"><label class="auth-label">Email</label></div><div class="auth-input-box"><i class="far fa-envelope auth-input-icon-left"></i><input type="email" id="reg-email-inp" class="auth-input" placeholder="you@example.com" oninput="window.liveValidateRegisterForm()" required></div></div>

            <div class="auth-form-group">
              <div class="auth-label-row"><label class="auth-label">Пароль</label><span class="auth-show-hide-txt" onclick="window.toggleAuthPasswordVisibility()">Показать/Скрыть</span></div>
              <div class="auth-input-box"><i class="fas fa-lock auth-input-icon-left"></i><input type="${isPasswordVisible ? 'text' : 'password'}" id="reg-password-inp" class="auth-input" placeholder="Cyber7" oninput="window.liveValidateRegisterForm()" required><i class="far ${isPasswordVisible ? 'fa-eye' : 'fa-eye-slash'} auth-input-icon-right" onclick="window.toggleAuthPasswordVisibility()"></i></div>
              <div class="validation-checklist">
                <div class="val-rule" id="val-pass-chars"><i class="fas fa-circle" style="font-size:10px;"></i> <span>Только латиница и цифры, минимум 6 символов</span></div>
                <div class="val-rule" id="val-pass-upper"><i class="fas fa-circle" style="font-size:10px;"></i> <span>Минимум 1 заглавная буква (A-Z)</span></div>
                <div class="val-rule" id="val-pass-lower"><i class="fas fa-circle" style="font-size:10px;"></i> <span>Минимум 1 строчная буква (a-z)</span></div>
                <div class="val-rule" id="val-pass-digit"><i class="fas fa-circle" style="font-size:10px;"></i> <span>Минимум 1 цифра (0-9)</span></div>
              </div>
            </div>

            <div class="auth-form-group">
              <div class="auth-label-row"><label class="auth-label">Повторите пароль</label></div>
              <div class="auth-input-box"><i class="fas fa-lock auth-input-icon-left"></i><input type="${isPasswordVisible ? 'text' : 'password'}" id="reg-password-confirm-inp" class="auth-input" placeholder="Повторите пароль" oninput="window.liveValidateRegisterForm()" required></div>
              <div class="validation-checklist" style="padding:7px 11px;"><div class="val-rule" id="val-pass-match"><i class="fas fa-circle" style="font-size:10px;"></i> <span>Пароли совпадают</span></div></div>
            </div>

            <button type="submit" id="reg-submit-btn" class="auth-submit-btn" disabled>
              ${registerAccountType === 'organizer' ? 'ПРОДОЛЖИТЬ К ВЕРИФИКАЦИИ' : 'REGISTER'}
            </button>
          </form>
          <div class="auth-footer-switch">Уже есть аккаунт? <a onclick="window.switchAuthTab('login')">Войти</a></div>
        `}

        <div class="auth-social-row">
          <span class="auth-social-lbl">или войдите через платформу</span>
          <div class="auth-social-buttons">
            <button type="button" class="social-auth-btn" onclick="window.loginWithSocialPlatform('Google')"><i class="fab fa-google" style="color:#ea4335;"></i> Google</button>
            
          </div>
        </div>
      </div>
    </div>
  `;
}

window.switchAuthTab = (mode) => { authTabMode = mode === "register" ? "register" : "login"; renderLoginSection(); };
window.toggleAuthPasswordVisibility = () => {
  isPasswordVisible = !isPasswordVisible;
  ["login-password-inp", "reg-password-inp", "reg-password-confirm-inp"].forEach(id => { const el = document.getElementById(id); if (el) el.type = isPasswordVisible ? "text" : "password"; });
};
window.submitForgotPasswordModal = async (e) => {
  e.preventDefault();
  const email = (document.getElementById("forgot-email-inp")?.value || "").trim().toLowerCase();
  if (!email || !email.includes("@")) return window.showMirrorToast("Введите корректный Email!", true);
  try {
    await sendPasswordResetEmail(auth, email);
    window.closeSiteGlassModal();
    window.showMirrorToast("Письмо для сброса пароля отправлено на вашу почту!");
  } catch (err) {
    window.showMirrorToast("Не удалось отправить сброс пароля. Проверьте Email.", true);
  }
};
window.handleForgotPasswordClick = () => {
  openSiteGlassModal(
    "СБРОС ПАРОЛЯ",
    `
      <form onsubmit="window.submitForgotPasswordModal(event)" style="display:flex; flex-direction:column; gap:10px;">
        <div style="font-size:11.5px; color:var(--white-soft);">Введите Email вашего аккаунта — мы отправим ссылку для восстановления:</div>
        <input type="email" id="forgot-email-inp" class="auth-input" style="padding:10px 12px;" placeholder="you@example.com" required>
        <button type="submit" class="auth-submit-btn">ОТПРАВИТЬ ПИСЬМО</button>
      </form>
    `
  );
};

function completeUserSessionLogin(userObj, remember = true, isNewRegistration = false) {
  currentUser = _cleanForFirestore(userObj); viewedProfileUid = null;
  try {
    if (remember) localStorage.setItem("c6e_active_user_v29", JSON.stringify(currentUser));
    else sessionStorage.setItem("c6e_active_user_v29", JSON.stringify(currentUser));
  } catch (e) {}
  updateTopRightPlayerUI();
  if (isNewRegistration || !currentUser.profileCompleted) {
    isEditingPlayerProfile = true;
    window.showMirrorToast(currentUser.accountType === "organizer" ? "Заполните анкету и подайте заявку на верификацию организатора!" : "Аккаунт создан! Заполните профиль Standoff 2.");
    window.goRoute("/profile");
  } else {
    window.showMirrorToast(`С возвращением, ${currentUser.nick}!`);
    window.goRoute("/feed");
  }
}

window.submitEmailOrUsernameLogin = async (e) => {
  e.preventDefault();
  const idVal = (document.getElementById("login-identity-inp")?.value || "").trim().toLowerCase();
  const passVal = (document.getElementById("login-password-inp")?.value || "").trim();
  const remember = Boolean(document.getElementById("login-remember-chk")?.checked);
  if (!idVal || !passVal) return window.showMirrorToast("Введите Email и пароль!", true);

  let emailToUse = idVal;
  if (!idVal.includes("@")) {
    const matched = cloudUsers.find(u => String(u.username || "").toLowerCase() === idVal || String(u.nick || "").toLowerCase() === idVal);
    if (matched && matched.email) emailToUse = matched.email;
    else return window.showMirrorToast("Для безопасного входа укажите ваш Email!", true);
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, emailToUse, passVal);
    const fbUser = cred.user;
    const isFounderEmail = String(fbUser.email || "").toLowerCase() === FOUNDER_ADMIN_EMAIL;
    let found = cloudUsers.find(u => u.uid === fbUser.uid);
    if (!found) {
      const regLoc = detectUserRegionData();
      const fallbackNick = isFounderEmail ? "Kas" : ((fbUser.email || "Player").split("@")[0].replace(/[^A-Za-z]/g, "").slice(0, 14) || "Player");
      found = {
        uid: fbUser.uid,
        username: fallbackNick.toLowerCase(),
        email: fbUser.email || emailToUse,
        nick: fallbackNick,
        accountType: "player",
        isAdmin: isFounderEmail,
        isVerifiedOrganizer: isFounderEmail,
        organizerStatus: isFounderEmail ? "verified" : null,
        so2Id: isFounderEmail ? "C6E-000001" : "",
        so2IdUpdatedAt: 0,
        so2IdChangeRequested: false,
        so2ProfileLink: "",
        age: "",
        region: regLoc.label,
        regionFlag: regLoc.flag,
        playRole: isFounderEmail ? "Капитан (IGL)" : "Рифлер / Энтри",
        avatar: `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${encodeURIComponent(fallbackNick)}&backgroundColor=8f0d17`,
        banner: "",
        provider: "Firebase Auth",
        clanId: null,
        cp: 0, kills: 0, deaths: 0, wins: 0, losses: 0, matchesPlayed: 0,
        profileCompleted: isFounderEmail,
        stats: { kd: "0.00", kills: 0, deaths: 0, impact: 0, matchesPlayed: 0, wins: 0, losses: 0 },
        matchHistory: []
      };
      cloudUsers.push(found);
      await setDoc(doc(db, "users", fbUser.uid), _cleanForFirestore(found), { merge: true });
    }
    completeUserSessionLogin(found, remember, false);
  } catch (err) {
    const code = err?.code || "";
    if (code === "auth/too-many-requests") window.showMirrorToast("Слишком много попыток входа. Подождите пару минут.", true);
    else window.showMirrorToast("Неверный Email или пароль!", true);
  }
};

window.submitNewAccountRegister = async (e) => {
  e.preventDefault();
  const rawNick = (document.getElementById("reg-username-inp")?.value || "").trim();
  const email = (document.getElementById("reg-email-inp")?.value || "").trim().toLowerCase();
  const pass = (document.getElementById("reg-password-inp")?.value || "").trim();
  const passConfirm = (document.getElementById("reg-password-confirm-inp")?.value || "").trim();

  const nCheck = validateNicknameLive(rawNick);
  const pCheck = validatePasswordLive(pass);
  if (!nCheck.ok || !pCheck.ok || pass !== passConfirm) return window.showMirrorToast("Проверьте правильность заполнения полей!", true);
  if (pass.length < 6) return window.showMirrorToast("Для защиты Firebase пароль должен быть не короче 6 символов!", true);

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    const regLoc = detectUserRegionData();
    const isOrg = registerAccountType === "organizer";
    const newUser = {
      uid: cred.user.uid,
      username: rawNick.toLowerCase(),
      email,
      nick: rawNick,
      accountType: registerAccountType,
      isAdmin: false,
      isVerifiedOrganizer: false,
      organizerStatus: isOrg ? "unverified" : null,
      orgName: "",
      orgSocials: {},
      orgStaff: [],
      subscribers: [],
      so2Id: "", so2IdUpdatedAt: 0, so2IdChangeRequested: false, so2ProfileLink: "",
      age: "", region: regLoc.label, regionFlag: regLoc.flag, playRole: "Рифлер / Энтри",
      avatar: `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${encodeURIComponent(rawNick)}&backgroundColor=8f0d17`,
      banner: "", provider: "Email", clanId: null,
      cp: 0, kills: 0, deaths: 0, wins: 0, losses: 0, matchesPlayed: 0,
      profileCompleted: false,
      stats: { kd: "0.00", kills: 0, deaths: 0, impact: 0, matchesPlayed: 0, wins: 0, losses: 0 },
      matchHistory: []
    };
    await setDoc(doc(db, "users", cred.user.uid), _cleanForFirestore(newUser));
    cloudUsers.push(newUser);
    completeUserSessionLogin(newUser, true, true);
  } catch (err) {
    const code = err?.code || "";
    if (code === "auth/email-already-in-use") window.showMirrorToast("Этот Email уже зарегистрирован!", true);
    else if (code === "auth/weak-password") window.showMirrorToast("Пароль слишком слабый (минимум 6 символов)!", true);
    else window.showMirrorToast("Ошибка регистрации. Проверьте Email и интернет.", true);
  }
};

async function _finalizeGoogleFirebaseUser(fbUser) {
  if (!fbUser) return;
  const isFounderEmail = String(fbUser.email || "").toLowerCase() === FOUNDER_ADMIN_EMAIL;
  const idx = cloudUsers.findIndex(u => u.uid === fbUser.uid);
  if (idx >= 0) return completeUserSessionLogin(cloudUsers[idx], true, false);
  const regLoc = detectUserRegionData();
  const cleanN = isFounderEmail ? "Kas" : ((fbUser.displayName || "Player").replace(/[^A-Za-z]/g, "").slice(0, 14) || "Player");
  const gUser = {
    uid: fbUser.uid,
    username: cleanN.toLowerCase(),
    email: fbUser.email || "",
    nick: cleanN,
    accountType: isFounderEmail ? "player" : registerAccountType,
    isAdmin: isFounderEmail,
    isVerifiedOrganizer: isFounderEmail,
    organizerStatus: isFounderEmail ? "verified" : (registerAccountType === "organizer" ? "unverified" : null),
    orgName: "", orgSocials: {}, orgStaff: [], subscribers: [],
    so2Id: isFounderEmail ? "C6E-000001" : "", so2IdUpdatedAt: 0, so2IdChangeRequested: false, so2ProfileLink: "",
    age: "", region: regLoc.label, regionFlag: regLoc.flag, playRole: isFounderEmail ? "Капитан (IGL)" : "Рифлер / Энтри",
    avatar: fbUser.photoURL || `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${encodeURIComponent(cleanN)}`,
    banner: "", provider: "Google", clanId: null,
    cp: 0, kills: 0, deaths: 0, wins: 0, losses: 0, matchesPlayed: 0,
    profileCompleted: isFounderEmail,
    stats: { kd: "0.00", kills: 0, deaths: 0, impact: 0, matchesPlayed: 0, wins: 0, losses: 0 },
    matchHistory: []
  };
  await setDoc(doc(db, "users", fbUser.uid), _cleanForFirestore(gUser), { merge: true });
  cloudUsers.push(gUser);
  return completeUserSessionLogin(gUser, true, !isFounderEmail);
}

// Handle mobile Google Redirect result automatically on return
getRedirectResult(auth).then(res => {
  if (res && res.user) _finalizeGoogleFirebaseUser(res.user);
}).catch(() => {});

window.loginWithSocialPlatform = async (platform) => {
  if (platform !== "Google") {
    return window.showMirrorToast("Вход через VK недоступен без бэкенда — используйте Google или Email.", true);
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    const res = await signInWithPopup(auth, provider);
    if (res && res.user) await _finalizeGoogleFirebaseUser(res.user);
  } catch (err) {
    const code = err?.code || "";
    if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
      try {
        await signInWithRedirect(auth, provider);
        return;
      } catch (e2) {}
    }
    if (code === "auth/unauthorized-domain") {
      window.showMirrorToast("Добавьте домен cyber6tournaments.github.io в Firebase → Authentication → Settings → Authorized domains!", true);
    } else if (code === "auth/operation-not-allowed") {
      window.showMirrorToast("Включите провайдер Google в Firebase → Authentication → Sign-in method!", true);
    } else if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
      window.showMirrorToast("Окно входа Google было закрыто.", true);
    } else {
      window.showMirrorToast(`Ошибка Google входа (${code || "unknown"}). Проверьте настройки Firebase Auth.`, true);
    }
  }
};

// ============================================================================
// 11. ЛЁГКИЙ ФОНОВЫЙ СЛОЙ
// ============================================================================
(function initAmbientCanvas() {
  const canvas = document.getElementById("c6t-ambient-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: true });
  let width = (canvas.width = window.innerWidth), height = (canvas.height = window.innerHeight);
  window.addEventListener("resize", () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }, { passive: true });
  const count = window.innerWidth < 700 ? 14 : 22;
  const nodes = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    vx: (Math.random() - 0.5) * 0.28,
    vy: (Math.random() - 0.5) * 0.28,
    r: Math.random() * 1.6 + 0.6,
    isAccent: Math.random() > 0.42
  }));
  let lastTime = performance.now();
  function stepFrame(now) {
    if (document.hidden) { lastTime = now; return requestAnimationFrame(stepFrame); }
    const deltaMs = now - lastTime;
    if (deltaMs < 32) return requestAnimationFrame(stepFrame);
    lastTime = now;
    const dt = Math.min(2.5, deltaMs / 16.667);
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < count; i++) {
      const p = nodes[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < 0) p.x = width; else if (p.x > width) p.x = 0;
      if (p.y < 0) p.y = height; else if (p.y > height) p.y = 0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.isAccent ? "rgba(200, 24, 37, 0.34)" : "rgba(247, 246, 242, 0.12)";
      ctx.fill();
    }
    requestAnimationFrame(stepFrame);
  }
  requestAnimationFrame(stepFrame);
})();

try {
  const urlTrn = new URLSearchParams(window.location.search).get("trn");
  if (urlTrn) activeTournamentId = urlTrn;
} catch (e) {}
const startRoute = detectInitialRoute();
if (!currentUser && startRoute !== "/feed" && startRoute !== "/authorization") activateRouteView("/authorization", false);
else activateRouteView(startRoute, false);


// ============================================================================
// V28: ЭЛЕГАНТНЫЕ СТЕКЛЯННЫЕ МОДАЛЬНЫЕ ОКНА САЙТА (ВМЕСТО СИСТЕМНЫХ PROMPT)
// ============================================================================
function openSiteGlassModal(title, bodyHTML) {
  let bd = document.getElementById("c6e-glass-modal-backdrop");
  if (!bd) {
    bd = document.createElement("div");
    bd.id = "c6e-glass-modal-backdrop";
    bd.className = "c6e-glass-modal-backdrop";
    bd.onclick = (ev) => { if (ev.target === bd) window.closeSiteGlassModal(); };
    document.body.appendChild(bd);
  }
  bd.innerHTML = `
    <div class="c6e-glass-modal-card">
      <div class="c6e-modal-head">
        <div class="c6e-modal-title">${title}</div>
        <button type="button" class="c6e-modal-close" onclick="window.closeSiteGlassModal()">✕</button>
      </div>
      <div>${bodyHTML}</div>
    </div>
  `;
  bd.classList.add("open");
}

window.closeSiteGlassModal = () => {
  const bd = document.getElementById("c6e-glass-modal-backdrop");
  if (bd) bd.classList.remove("open");
};

window.submitClanApplicationModal = async (e, clanId) => {
  e.preventDefault();
  if (!currentUser || !auth.currentUser) return window.goRoute("/authorization");
  const clan = cloudClans.find(c => c.id === clanId);
  if (!clan) return;
  const msg = (document.getElementById("clan-apply-msg-inp")?.value || "").trim() || "Хочу вступить в клан";
  const appId = `${clan.id}_${auth.currentUser.uid}`;
  const appDoc = {
    id: appId,
    clanId: clan.id,
    leaderUid: clan.leaderUid,
    uid: auth.currentUser.uid,
    nick: currentUser.nick,
    avatar: currentUser.avatar,
    so2Id: currentUser.so2Id || "—",
    kd: currentUser.stats?.kd || "0.00",
    role: currentUser.playRole || "Игрок",
    message: msg.slice(0, 240),
    status: "pending",
    createdAt: new Date().toLocaleDateString()
  };
  try {
    await setDoc(doc(db, "clan_applications", appId), appDoc);
    pushUserNotification(
      clan.leaderUid,
      `Новая заявка в [${clan.tag}]`,
      `Игрок ${currentUser.nick} (K/D ${appDoc.kd}) подал заявку на вступление в ваш клан.`,
      "clan_app",
      { clanId: clan.id }
    );
    window.closeSiteGlassModal();
    window.showMirrorToast(`Заявка в клан [${clan.tag}] отправлена капитану!`);
  } catch (err) {
    window.showMirrorToast("Не удалось отправить заявку. Убедитесь, что вы вошли в аккаунт.", true);
  }
};

window.submitStartDmModal = (e) => {
  e.preventDefault();
  const q = (document.getElementById("dm-start-nick-inp")?.value || "").trim().toLowerCase();
  const target = cloudUsers.find(u => u.uid !== currentUser?.uid && (String(u.nick || "").toLowerCase() === q || String(u.so2Id || "").toLowerCase() === q));
  if (!target) return window.showMirrorToast("Игрок с таким ником или ID не найден!", true);
  window.closeSiteGlassModal();
  window.openDirectChatWith(target.uid);
};
