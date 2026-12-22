const appLayout = document.getElementById('app-layout');
const dashboard = document.getElementById('bento-dashboard');
const gameRunner = document.getElementById('game-runner');
const gameIframe = document.getElementById('game-iframe');
const activeGameTitle = document.getElementById('active-game-title');

let newsDataCache = null;
let loadedGamesCache = [];
let isLoggedIn = false;
let currentUserId = null;
window.currentPlayerNick = 'Gracz';

let currentActivityStatus = 'W hubie';
let currentActiveGameId = '';
let currentActiveGameTitle = '';
let currentActiveGameUrl = '';
let currentActiveRoomCode = '';
let currentRoomPhase = 'lobby';
let currentRoomIsFull = false;
let pendingJoinRoomCode = '';

let activeFilter = 'all';
let favoriteIds = [];
let customOrderIds = [];
let isLayoutEditMode = false;

// Widok główny: 'bento' (klasyczny) | 'deck' (kompaktowy launcher z ikonami)
let hubViewMode = localStorage.getItem('andrew_hub_view_mode') || 'bento';
let deckSearchQuery = '';
let recentGameIds = [];

// Pamięć podręczna zapisanych sesji gier (gameId -> { gameId, summary, state, updatedAt })
let savedSessionsMap = {};
const dirtyCloudSaves = new Set();
let cloudFlushTimer = null;

const LOCAL_FAVS_KEY = 'andrew_hub_guest_favs';
const LOCAL_ORDER_KEY = 'andrew_hub_guest_order';
const LOCAL_RECENT_KEY = 'andrew_hub_recent_games';
const LOCAL_SAVE_PREFIX = 'andrew_hub_save_';
const CLEANUP_TS_KEY = 'andrew_hub_last_cleanup_ts';

// =========================================================
// STYL DODATKOWY WSTRZYKIWANY PRZEZ APP.JS (WIDOK IKON + TAG-GOLD)
// =========================================================
function injectHubEnhancementStyles() {
  if (document.getElementById('hub-enhanced-styles')) return;
  const st = document.createElement('style');
  st.id = 'hub-enhanced-styles';
  st.textContent = `
    .tag-gold {
      background: rgba(251, 191, 36, 0.15);
      color: #fbbf24;
      border-color: rgba(251, 191, 36, 0.38);
    }
    body.festive-winter .tag-gold {
      background: rgba(251, 191, 36, 0.22);
      color: #fde68a;
      border-color: rgba(251, 191, 36, 0.55);
    }
    .btn-view-switch {
      padding: 7px 13px;
      border-radius: 999px;
      border: 1px solid rgba(56, 189, 248, 0.4);
      background: rgba(56, 189, 248, 0.13);
      color: #7dd3fc;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.16s ease;
    }
    .btn-view-switch:hover {
      background: rgba(56, 189, 248, 0.25);
      border-color: #38bdf8;
    }

    /* KONTENER WIDOKU IKON (ARCADE DECK / LAUNCHPAD) */
    .deck-view {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .deck-toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      justify-content: space-between;
      align-items: center;
      padding: 12px 16px;
      border-radius: 14px;
      background: var(--bg-panel);
      border: 1px solid var(--border-subtle);
    }
    .deck-search {
      flex: 1;
      min-width: 220px;
      max-width: 380px;
      padding: 8px 13px;
      border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(0, 0, 0, 0.35);
      color: var(--text-primary);
      font-size: 0.88rem;
      outline: none;
    }
    .deck-search:focus {
      border-color: var(--accent-cyan);
    }
    .deck-section-title {
      font-size: 0.78rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--text-secondary);
      margin: 0 0 10px 2px;
      font-weight: 700;
    }
    .resume-strip {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
      gap: 12px;
    }
    .resume-card {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      border-radius: 14px;
      background: var(--bg-card);
      border: 1px solid rgba(52, 211, 153, 0.35);
      cursor: pointer;
      transition: transform 0.16s ease, border-color 0.16s ease;
    }
    .resume-card:hover {
      transform: translateY(-2px);
      border-color: var(--accent-mint);
    }
    .resume-icon {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: rgba(52, 211, 153, 0.14);
      border: 1px solid rgba(52, 211, 153, 0.35);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.45rem;
      flex-shrink: 0;
    }
    .resume-info {
      min-width: 0;
      flex: 1;
    }
    .resume-info strong {
      display: block;
      font-size: 0.92rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .resume-info span {
      display: block;
      font-size: 0.76rem;
      color: var(--accent-mint);
      margin-top: 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .launchpad-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
      gap: 12px;
    }
    .lp-tile {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 9px;
      padding: 16px 10px 13px;
      border-radius: 16px;
      background: var(--bg-card);
      border: 1px solid var(--border-subtle);
      cursor: pointer;
      transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
      min-height: 128px;
    }
    .lp-tile:hover {
      transform: translateY(-3px);
      border-color: var(--accent-cyan);
      box-shadow: 0 10px 24px rgba(0, 0, 0, 0.42);
    }
    .lp-tile.has-save {
      border-color: rgba(52, 211, 153, 0.55);
    }
    .lp-icon {
      width: 52px;
      height: 52px;
      border-radius: 15px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.75rem;
      background: linear-gradient(135deg, rgba(56, 189, 248, 0.16), rgba(192, 132, 252, 0.14));
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
    .lp-title {
      font-size: 0.84rem;
      font-weight: 600;
      line-height: 1.25;
      max-width: 100%;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .lp-badges {
      position: absolute;
      top: 7px;
      right: 7px;
      display: flex;
      gap: 4px;
      font-size: 0.74rem;
    }
    .lp-fav-btn {
      position: absolute;
      top: 6px;
      left: 6px;
      background: transparent;
      border: none;
      color: #64748b;
      font-size: 0.88rem;
      cursor: pointer;
      padding: 2px 4px;
    }
    .lp-fav-btn.is-fav { color: #fbbf24; }
    .lp-fav-btn:hover { color: #fbbf24; }

    .deck-inspector {
      padding: 12px 16px;
      border-radius: 13px;
      background: var(--bg-panel);
      border: 1px solid var(--border-subtle);
      font-size: 0.85rem;
      color: var(--text-secondary);
      min-height: 46px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .save-pill-indicator {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 0.72rem;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 999px;
      background: rgba(52, 211, 153, 0.16);
      color: #34d399;
      border: 1px solid rgba(52, 211, 153, 0.4);
    }

    /* Wsparcie motywów Light / Dark / Terminal dla Widoku Ikon */
    body[data-theme="dark"] .lp-tile,
    body[data-theme="dark"] .resume-card,
    body[data-theme="dark"] .deck-toolbar,
    body[data-theme="dark"] .deck-inspector {
      background: #111216 !important;
      border-color: #23262f !important;
    }
    body[data-theme="light"] .lp-tile,
    body[data-theme="light"] .resume-card,
    body[data-theme="light"] .deck-toolbar,
    body[data-theme="light"] .deck-inspector {
      background: #ffffff !important;
      border-color: #cbd5e1 !important;
      color: #0f172a !important;
      box-shadow: 0 4px 12px rgba(15, 23, 42, 0.05) !important;
    }
    body[data-theme="light"] .deck-search {
      background: #f8fafc !important;
      border-color: #cbd5e1 !important;
      color: #0f172a !important;
    }
    body[data-theme="terminal"] .lp-tile,
    body[data-theme="terminal"] .resume-card,
    body[data-theme="terminal"] .deck-toolbar,
    body[data-theme="terminal"] .deck-inspector,
    body[data-theme="terminal"] .deck-search {
      background: #040a04 !important;
      border: 1px solid #00aa44 !important;
      color: #00ff66 !important;
    }
  `;
  document.head.appendChild(st);
}

// =========================================================
// MOSTEK SKÓREK DO IFRAME (SPÓJNY WYGLĄD HANZY, KARCIANEK I INNYCH GIER)
// =========================================================
const IFRAME_THEME_BRIDGE_CSS = `
  /* MOTYW CIEMNY (OBSIDIAN) */
  body[data-hub-theme="dark"] {
    --bg: #070709 !important;
    --panel: #111216 !important;
    --panel-soft: #16181e !important;
    --border: #23262f !important;
    background: #070709 !important;
  }
  body[data-hub-theme="dark"] .panel,
  body[data-hub-theme="dark"] .topbar,
  body[data-hub-theme="dark"] .stat-box,
  body[data-hub-theme="dark"] .stat,
  body[data-hub-theme="dark"] .p-card,
  body[data-hub-theme="dark"] .mode-bar,
  body[data-hub-theme="dark"] .status-bar {
    background: #111216 !important;
    border-color: #23262f !important;
    box-shadow: none !important;
  }

  /* MOTYW JASNY (DAYLIGHT) */
  body[data-hub-theme="light"] {
    --bg: #f1f5f9 !important;
    --panel: #ffffff !important;
    --panel-soft: #f8fafc !important;
    --border: #cbd5e1 !important;
    --text: #0f172a !important;
    --muted: #475569 !important;
    --gold: #b45309 !important;
    --ok: #15803d !important;
    --accent: #0284c7 !important;
    --felt: radial-gradient(circle at 50% 30%, #1e7a56, #13543b 80%) !important;
    background: #f1f5f9 !important;
    color: #0f172a !important;
  }
  body[data-hub-theme="light"] .panel,
  body[data-hub-theme="light"] .topbar,
  body[data-hub-theme="light"] .stat-box,
  body[data-hub-theme="light"] .stat,
  body[data-hub-theme="light"] .p-card,
  body[data-hub-theme="light"] .mode-bar,
  body[data-hub-theme="light"] .status-bar,
  body[data-hub-theme="light"] .status-strip,
  body[data-hub-theme="light"] .hud-bar,
  body[data-hub-theme="light"] .orient-bar,
  body[data-hub-theme="light"] .modal {
    background: #ffffff !important;
    color: #0f172a !important;
    border-color: #cbd5e1 !important;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.06) !important;
  }
  body[data-hub-theme="light"] h1,
  body[data-hub-theme="light"] h2,
  body[data-hub-theme="light"] h3,
  body[data-hub-theme="light"] th,
  body[data-hub-theme="light"] td {
    color: #0f172a !important;
    border-color: #e2e8f0 !important;
  }
  body[data-hub-theme="light"] .btn,
  body[data-hub-theme="light"] .tab-btn,
  body[data-hub-theme="light"] .seg-btn,
  body[data-hub-theme="light"] .pill-btn {
    background: #f8fafc !important;
    color: #0f172a !important;
    border-color: #cbd5e1 !important;
  }
  body[data-hub-theme="light"] .seg-group,
  body[data-hub-theme="light"] .seg {
    background: #e2e8f0 !important;
    border-color: #cbd5e1 !important;
  }
  body[data-hub-theme="light"] .item-card,
  body[data-hub-theme="light"] .kpi-card,
  body[data-hub-theme="light"] .log-item {
    background: #f8fafc !important;
    border-color: #e2e8f0 !important;
    color: #1e293b !important;
  }
  body[data-hub-theme="light"] svg.map {
    background: radial-gradient(circle at 45% 40%, #dbeafe, #bfdbfe 88%) !important;
    border-color: #93c5fd !important;
  }
  body[data-hub-theme="light"] .port-label { fill: #0f172a !important; }
  body[data-hub-theme="light"] .port-meta { fill: #334155 !important; }
  body[data-hub-theme="light"] .route-line { stroke: rgba(15, 23, 42, 0.3) !important; }

  /* MOTYW TERMINAL / DEV CLI */
  body[data-hub-theme="terminal"],
  body[data-hub-theme="terminal"] * {
    border-radius: 0 !important;
    font-family: 'JetBrains Mono', 'Fira Code', Consolas, 'Courier New', monospace !important;
  }
  body[data-hub-theme="terminal"] {
    --bg: #020502 !important;
    --panel: #040a04 !important;
    --panel-soft: #061106 !important;
    --border: #00aa44 !important;
    --text: #00ff66 !important;
    --muted: #2eb85c !important;
    --accent: #00ff66 !important;
    --gold: #b8ff33 !important;
    --ok: #00ff66 !important;
    --warn: #ff5555 !important;
    --purple: #66ffcc !important;
    --felt: radial-gradient(circle at 50% 35%, #051608, #020803 86%) !important;
    background: #020502 !important;
    color: #00ff66 !important;
  }
  body[data-hub-theme="terminal"] .panel,
  body[data-hub-theme="terminal"] .topbar,
  body[data-hub-theme="terminal"] .table,
  body[data-hub-theme="terminal"] .stat-box,
  body[data-hub-theme="terminal"] .stat,
  body[data-hub-theme="terminal"] .p-card,
  body[data-hub-theme="terminal"] .mode-bar,
  body[data-hub-theme="terminal"] .status-bar,
  body[data-hub-theme="terminal"] .status-strip,
  body[data-hub-theme="terminal"] .hud-bar,
  body[data-hub-theme="terminal"] .item-card,
  body[data-hub-theme="terminal"] .sail-bar,
  body[data-hub-theme="terminal"] .modal {
    background: #040a04 !important;
    border: 1px solid #00aa44 !important;
    box-shadow: 0 0 12px rgba(0, 255, 102, 0.08) !important;
    color: #00ff66 !important;
  }
  body[data-hub-theme="terminal"] .btn,
  body[data-hub-theme="terminal"] .tab-btn,
  body[data-hub-theme="terminal"] .seg-btn,
  body[data-hub-theme="terminal"] .choice-btn,
  body[data-hub-theme="terminal"] input,
  body[data-hub-theme="terminal"] select {
    background: #061206 !important;
    border: 1px solid #00aa44 !important;
    color: #00ff66 !important;
  }
  body[data-hub-theme="terminal"] .btn:hover:not(:disabled),
  body[data-hub-theme="terminal"] .tab-btn.active,
  body[data-hub-theme="terminal"] .seg-btn.active {
    background: #00ff66 !important;
    color: #020502 !important;
  }
  body[data-hub-theme="terminal"] svg.map {
    background: #020802 !important;
    border: 1px solid #00ff66 !important;
  }
  body[data-hub-theme="terminal"] .port-circle { fill: #041504 !important; stroke: #00ff66 !important; }
  body[data-hub-theme="terminal"] .port-label { fill: #00ff66 !important; }
  body[data-hub-theme="terminal"] .route-line { stroke: rgba(0, 255, 102, 0.35) !important; }
  body[data-hub-theme="terminal"] .card:not(.back) {
    background: #041104 !important;
    border: 1px solid #00ff66 !important;
    color: #00ff66 !important;
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.7) !important;
  }
  body[data-hub-theme="terminal"] .card.red {
    color: #ccff33 !important;
    border-color: #99ee22 !important;
  }
  body[data-hub-theme="terminal"] .card.back {
    background: repeating-linear-gradient(45deg, #031506, #031506 6px, #008833 6px, #008833 12px) !important;
    border-color: #00ff66 !important;
  }
`;

function syncIframeTheme() {
  if (!gameIframe) return;
  try {
    const doc = gameIframe.contentDocument;
    if (!doc || !doc.head || !doc.body) return;
    if (gameIframe.src === 'about:blank' || !gameIframe.src) return;

    let styleEl = doc.getElementById('hub-theme-bridge');
    if (!styleEl) {
      styleEl = doc.createElement('style');
      styleEl.id = 'hub-theme-bridge';
      styleEl.textContent = IFRAME_THEME_BRIDGE_CSS;
      doc.head.appendChild(styleEl);
    }
    const activeTheme = document.body.getAttribute('data-theme') || 'default';
    doc.body.setAttribute('data-hub-theme', activeTheme);
  } catch (_) {
    // Bezpieczne wyciszenie dla ewentualnych ramek cross-origin
  }
}

// =========================================================
// HYBRYDOWY ZAPIS STANU GRY (LOCALSTORAGE + 1 SLOT W SUPABASE NA GRĘ)
// =========================================================
function normalizeGameId(rawId, fallbackUrl = '') {
  if (rawId) return String(rawId).trim().toLowerCase();
  const m = String(fallbackUrl).match(/games\/([^/]+)\//i);
  return m ? m[1].toLowerCase() : '';
}

function loadLocalSavedSessions() {
  try {
    recentGameIds = JSON.parse(localStorage.getItem(LOCAL_RECENT_KEY) || '[]');
    if (!Array.isArray(recentGameIds)) recentGameIds = [];
  } catch (_) {
    recentGameIds = [];
  }

  const now = Date.now();
  const maxAgeMs = 30 * 24 * 3600 * 1000; // 30 dni TTL lokalnie
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith(LOCAL_SAVE_PREFIX)) continue;
    try {
      const parsed = JSON.parse(localStorage.getItem(k));
      if (!parsed || !parsed.gameId || !parsed.state) continue;
      if (parsed.updatedAt && (now - parsed.updatedAt > maxAgeMs)) {
        localStorage.removeItem(k);
        continue;
      }
      savedSessionsMap[parsed.gameId] = parsed;
    } catch (_) {}
  }
}

function recordRecentGame(gameId) {
  const gid = normalizeGameId(gameId);
  if (!gid || gid === 'leaderboard' || gid === 'feedback') return;
  recentGameIds = [gid, ...recentGameIds.filter(x => x !== gid)].slice(0, 8);
  localStorage.setItem(LOCAL_RECENT_KEY, JSON.stringify(recentGameIds));
}

// Wywoływane przez gry (np. window.parent.saveHubSession('rummy', 'Rozdanie 2/3 • +80 pkt', G))
window.saveHubSession = function(gameId, summary, stateObj) {
  const gid = normalizeGameId(gameId);
  if (!gid || !stateObj) return;

  const entry = {
    gameId: gid,
    summary: String(summary || 'Zapisana rozgrywka').slice(0, 80),
    state: stateObj,
    updatedAt: Date.now()
  };

  savedSessionsMap[gid] = entry;
  try {
    localStorage.setItem(LOCAL_SAVE_PREFIX + gid, JSON.stringify(entry));
  } catch (_) {}

  dirtyCloudSaves.add(gid);
  scheduleCloudSavesFlush(45000); // Oszczędny debounce: max 1 zapis do Supabase co 45s lub przy zamknięciu gry
};

window.loadHubSession = function(gameId) {
  const gid = normalizeGameId(gameId);
  return savedSessionsMap[gid] || null;
};

window.clearHubSession = async function(gameId) {
  const gid = normalizeGameId(gameId);
  if (!gid) return;
  delete savedSessionsMap[gid];
  dirtyCloudSaves.delete(gid);
  localStorage.removeItem(LOCAL_SAVE_PREFIX + gid);

  if (isLoggedIn && currentUserId && window.dbClient) {
    try {
      await window.dbClient
        .from('game_saves')
        .delete()
        .eq('user_id', currentUserId)
        .eq('game_id', gid);
    } catch (_) {}
  }
};

function scheduleCloudSavesFlush(delayMs = 45000) {
  if (cloudFlushTimer) clearTimeout(cloudFlushTimer);
  cloudFlushTimer = setTimeout(() => {
    flushDirtySavesToSupabase();
  }, delayMs);
}

async function flushDirtySavesToSupabase() {
  if (cloudFlushTimer) {
    clearTimeout(cloudFlushTimer);
    cloudFlushTimer = null;
  }
  if (!isLoggedIn || !currentUserId || !window.dbClient || !dirtyCloudSaves.size) return;

  const idsToFlush = Array.from(dirtyCloudSaves);
  dirtyCloudSaves.clear();

  const rows = idsToFlush
    .map(gid => savedSessionsMap[gid])
    .filter(Boolean)
    .map(entry => ({
      user_id: currentUserId,
      game_id: entry.gameId,
      summary: entry.summary,
      state: entry.state,
      updated_at: new Date(entry.updatedAt).toISOString()
    }));

  if (!rows.length) return;

  try {
    await window.dbClient
      .from('game_saves')
      .upsert(rows, { onConflict: 'user_id,game_id' });
  } catch (err) {
    console.warn('Nie udało się zsynchronizować zapisu gry z chmurą:', err);
  }
}

async function syncCloudSavesFromSupabase(userId) {
  if (!userId || !window.dbClient) return;
  try {
    const { data, error } = await window.dbClient
      .from('game_saves')
      .select('game_id, summary, state, updated_at')
      .eq('user_id', userId);

    if (error || !Array.isArray(data)) return;

    for (const row of data) {
      const gid = normalizeGameId(row.game_id);
      const cloudTs = new Date(row.updated_at).getTime() || 0;
      const localEntry = savedSessionsMap[gid];

      if (!localEntry || cloudTs > (localEntry.updatedAt || 0)) {
        const merged = {
          gameId: gid,
          summary: row.summary || 'Zapisana sesja',
          state: row.state,
          updatedAt: cloudTs
        };
        savedSessionsMap[gid] = merged;
        try {
          localStorage.setItem(LOCAL_SAVE_PREFIX + gid, JSON.stringify(merged));
        } catch (_) {}
      }
    }
    renderActiveDashboardView();
  } catch (_) {}
}

async function maybeRunPeriodicSupabaseCleanup() {
  if (!isLoggedIn || !window.dbClient) return;
  const last = Number(localStorage.getItem(CLEANUP_TS_KEY) || 0);
  if (Date.now() - last < 12 * 3600 * 1000) return; // maksymalnie raz na 12h na przeglądarkę
  localStorage.setItem(CLEANUP_TS_KEY, String(Date.now()));
  try {
    await window.dbClient.rpc('cleanup_stale_hub_sessions');
  } catch (_) {}
}

// Automatyczne przechwycenie i przywrócenie sesji dla gier solo/bot w iframe (np. Pasjans, Remik, Kierki, Tysiąc)
function captureIframeGameStateBeforeClose() {
  if (!gameIframe || !currentActiveGameId) return;
  try {
    const win = gameIframe.contentWindow;
    if (!win || gameIframe.src === 'about:blank') return;

    // 1. Pasjans (zmienne G, mode, klondikeDraw, klondikeScoring, spiderSuits, timerSec)
    if (currentActiveGameId === 'solitaire' && win.G) {
      if (win.G.won) {
        window.clearHubSession('solitaire');
      } else if (win.G.moves > 0) {
        const modeNames = { klondike: 'Klondike', spider: 'Pająk', freecell: 'FreeCell', tripeaks: 'TriPeaks' };
        const label = `${modeNames[win.mode] || 'Pasjans'} • ${win.G.moves} ruchów`;
        window.saveHubSession('solitaire', label, {
          mode: win.mode,
          klondikeDraw: win.klondikeDraw,
          klondikeScoring: win.klondikeScoring,
          spiderSuits: win.spiderSuits,
          timerSec: win.timerSec || 0,
          G: win.G
        });
      }
      return;
    }

    // 2. Gry karciane z botem (Remibrydż, Tysiąc, Kierki) — zapisujemy TYLKO mecze z botami, nie pokoje online
    if (['rummy', 'tysiac', 'hearts'].includes(currentActiveGameId) && win.G && win.matchMode === 'bot') {
      if (win.G.phase === 'match_end') {
        window.clearHubSession(currentActiveGameId);
      } else {
        const myScore = win.G.players?.[0]?.score ?? 0;
        const summary = `Rozdanie #${win.G.roundNo || 1} • Wynik: ${myScore} pkt`;
        window.saveHubSession(currentActiveGameId, summary, {
          matchMode: 'bot',
          G: win.G
        });
      }
    }
  } catch (_) {}
}

function tryRestoreIframeGameStateOnLoad() {
  if (!gameIframe || !currentActiveGameId || pendingJoinRoomCode) return;
  const saved = window.loadHubSession(currentActiveGameId);
  if (!saved || !saved.state) return;

  try {
    const win = gameIframe.contentWindow;
    if (!win) return;

    // Auto-wznowienie Pasjansa
    if (currentActiveGameId === 'solitaire' && saved.state.G && typeof win.render === 'function') {
      win.mode = saved.state.mode || 'klondike';
      if (saved.state.klondikeDraw) win.klondikeDraw = saved.state.klondikeDraw;
      if (saved.state.klondikeScoring) win.klondikeScoring = saved.state.klondikeScoring;
      if (saved.state.spiderSuits) win.spiderSuits = saved.state.spiderSuits;
      win.timerSec = saved.state.timerSec || 0;
      win.G = JSON.parse(JSON.stringify(saved.state.G));

      ['klondike', 'spider', 'freecell', 'tripeaks'].forEach(m => {
        win.document.getElementById(`m-${m}`)?.classList.toggle('active', m === win.mode);
      });
      if (typeof win.renderVariantControls === 'function') win.renderVariantControls();
      if (typeof win.setMsg === 'function') {
        win.setMsg('💾 Wznowiono Twoją ostatnią sesję Pasjansa! (Kliknij „Nowe rozdanie”, aby zacząć od nowa).');
      }
      win.render();
      return;
    }

    // Wstrzyknięcie wygodnego przycisku "▶ Wznów zapisany mecz z botami" do Menu w Remiku, Tysiącu i Kierkach
    if (['rummy', 'tysiac', 'hearts'].includes(currentActiveGameId) && saved.state.G) {
      const doc = win.document;
      const firstPanel = doc?.querySelector('#view-menu .panel');
      if (firstPanel && !doc.getElementById('hub-resume-bot-btn')) {
        const resumeBtn = doc.createElement('button');
        resumeBtn.id = 'hub-resume-bot-btn';
        resumeBtn.type = 'button';
        resumeBtn.className = 'btn gold full';
        resumeBtn.style.marginBottom = '10px';
        resumeBtn.innerHTML = `💾 Wznów zapisany mecz (${escapeHtmlHub(saved.summary)})`;
        resumeBtn.addEventListener('click', () => {
          win.matchMode = 'bot';
          win.isHost = true;
          win.mySeat = 0;
          win.G = JSON.parse(JSON.stringify(saved.state.G));
          if (typeof win.switchView === 'function') win.switchView('view-game');
          if (typeof win.render === 'function') win.render();
          if (typeof win.scheduleHostActions === 'function') win.scheduleHostActions();
          if (typeof win.scheduleHostBot === 'function') win.scheduleHostBot();
        });
        const primaryBtn = firstPanel.querySelector('button.full');
        if (primaryBtn) {
          primaryBtn.insertAdjacentElement('beforebegin', resumeBtn);
        } else {
          firstPanel.appendChild(resumeBtn);
        }
      }
    }
  } catch (_) {}
}

// =========================================================
// 1. INICJALIZACJA PORTALU
// =========================================================
async function initHub() {
  injectHubEnhancementStyles();
  loadLocalSavedSessions();
  initTheme();
  initCli();
  ensureViewModeButtonInTopbar();
  ensureLayoutButtonInTopbar();
  ensureOnlineCounterPill();
  loadGuestPrefs();

  if (gameIframe) {
    gameIframe.addEventListener('load', () => {
      syncIframeTheme();
      tryRestoreIframeGameStateOnLoad();
    });
  }

  window.addEventListener('beforeunload', () => {
    captureIframeGameStateBeforeClose();
    flushDirtySavesToSupabase();
  });

  await Promise.all([loadGames(), loadNews()]);
  attachSpotlightEffect();
}

function ensureViewModeButtonInTopbar() {
  const topbarWidgets = document.querySelector('.topbar-widgets');
  if (!topbarWidgets || document.getElementById('btn-switch-view')) return;

  const btn = document.createElement('button');
  btn.id = 'btn-switch-view';
  btn.type = 'button';
  btn.className = 'btn-view-switch';
  btn.addEventListener('click', () => {
    setHubViewMode(hubViewMode === 'bento' ? 'deck' : 'bento');
  });

  topbarWidgets.insertBefore(btn, topbarWidgets.firstChild);
  updateViewModeButtonLabel();
}

function updateViewModeButtonLabel() {
  const btn = document.getElementById('btn-switch-view');
  if (!btn) return;
  btn.textContent = hubViewMode === 'bento' ? '🎛️ Widok: Ikony' : '⊞ Widok: Kafelki Bento';
  btn.title = hubViewMode === 'bento'
    ? 'Przełącz na kompaktowy ekran z ikonami i paskiem Wznów grę'
    : 'Wróć do klasycznej siatki opisowej Bento Grid';

  const layoutBtn = document.getElementById('btn-toggle-layout');
  if (layoutBtn) {
    layoutBtn.style.display = hubViewMode === 'bento' ? 'inline-block' : 'none';
  }
}

function setHubViewMode(mode) {
  hubViewMode = mode === 'deck' ? 'deck' : 'bento';
  localStorage.setItem('andrew_hub_view_mode', hubViewMode);
  if (hubViewMode === 'deck' && isLayoutEditMode) {
    setLayoutEditMode(false);
  }
  updateViewModeButtonLabel();
  renderActiveDashboardView();
}

function ensureLayoutButtonInTopbar() {
  const topbarWidgets = document.querySelector('.topbar-widgets');
  if (!topbarWidgets || document.getElementById('btn-toggle-layout')) return;

  const btn = document.createElement('button');
  btn.id = 'btn-toggle-layout';
  btn.type = 'button';
  btn.className = 'btn-layout-toggle';
  btn.textContent = '✏️ Układ kafelków';
  btn.addEventListener('click', () => setLayoutEditMode(!isLayoutEditMode));

  const themeSelect = document.getElementById('topbar-theme-select');
  if (themeSelect && themeSelect.parentNode === topbarWidgets) {
    themeSelect.insertAdjacentElement('afterend', btn);
  } else {
    topbarWidgets.insertBefore(btn, topbarWidgets.firstChild);
  }
  updateViewModeButtonLabel();
}

function ensureOnlineCounterPill() {
  const topbarWidgets = document.querySelector('.topbar-widgets');
  if (!topbarWidgets || document.getElementById('online-counter-pill')) return;

  const pill = document.createElement('button');
  pill.id = 'online-counter-pill';
  pill.type = 'button';
  pill.className = 'pill-badge online-pill';
  pill.title = 'Kliknij, aby otworzyć Lobby graczy online i sprawdzić aktywne pokoje';
  pill.innerHTML = '👥 <span id="online-count-val">0</span> online';
  pill.addEventListener('click', () => toggleLobbyDrawer());

  const systemBadge = Array.from(topbarWidgets.querySelectorAll('.pill-badge'))
    .find(el => el.textContent.includes('System Online'));

  if (systemBadge) {
    systemBadge.insertAdjacentElement('afterend', pill);
  } else {
    topbarWidgets.appendChild(pill);
  }
}

function loadGuestPrefs() {
  try {
    favoriteIds = JSON.parse(localStorage.getItem(LOCAL_FAVS_KEY) || '[]');
    customOrderIds = JSON.parse(localStorage.getItem(LOCAL_ORDER_KEY) || '[]');
    if (!Array.isArray(favoriteIds)) favoriteIds = [];
    if (!Array.isArray(customOrderIds)) customOrderIds = [];
  } catch (_) {
    favoriteIds = [];
    customOrderIds = [];
  }
}

async function syncUserPrefsFromSupabase(userId) {
  if (!userId || !window.dbClient) return;
  try {
    const { data, error } = await window.dbClient
      .from('user_preferences')
      .select('favorite_ids, custom_order')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      console.warn('Błąd odczytu preferencji:', error.message);
      return;
    }

    if (data) {
      favoriteIds = Array.isArray(data.favorite_ids) ? data.favorite_ids : [];
      customOrderIds = Array.isArray(data.custom_order) ? data.custom_order : [];
    } else {
      favoriteIds = [];
      customOrderIds = [];
    }
    await renderGamesGrid();
  } catch (err) {
    console.warn('Wyjątek odczytu preferencji:', err);
  }
}

async function persistPrefs() {
  if (isLoggedIn && currentUserId && window.dbClient) {
    try {
      const { error } = await window.dbClient
        .from('user_preferences')
        .upsert([{
          user_id: currentUserId,
          favorite_ids: favoriteIds,
          custom_order: customOrderIds,
          updated_at: new Date().toISOString()
        }], { onConflict: 'user_id' });

      if (error) {
        console.warn('Błąd zapisu preferencji w Supabase:', error.message);
      }
    } catch (err) {
      console.warn('Wyjątek zapisu preferencji:', err);
    }
  } else {
    localStorage.setItem(LOCAL_FAVS_KEY, JSON.stringify(favoriteIds));
    localStorage.setItem(LOCAL_ORDER_KEY, JSON.stringify(customOrderIds));
  }
}

// =========================================================
// PROFIL I WŁASNY NICK GRACZA (BEZ UJAWNIANIA E-MAILA)
// =========================================================
function getDefaultNickFromSession(session) {
  const meta = session?.user?.user_metadata || {};
  const discordName = meta.custom_claims?.global_name || meta.full_name || meta.name || meta.nick;
  if (discordName && String(discordName).trim().length >= 2) {
    return String(discordName).trim().slice(0, 24);
  }
  const suffix = (session?.user?.id || '0000').slice(0, 4).toUpperCase();
  return `Gracz_${suffix}`;
}

async function loadOrCreatePlayerProfile(session) {
  const user = session?.user;
  if (!user || !window.dbClient) return 'Gracz';

  try {
    const { data, error } = await window.dbClient
      .from('profiles')
      .select('nick, avatar_url')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!error && data && data.nick) {
      return data.nick;
    }

    const initialNick = getDefaultNickFromSession(session);
    const avatarUrl = user.user_metadata?.avatar_url || null;

    await window.dbClient
      .from('profiles')
      .upsert([{
        user_id: user.id,
        nick: initialNick,
        avatar_url: avatarUrl,
        updated_at: new Date().toISOString()
      }], { onConflict: 'user_id' });

    return initialNick;
  } catch (_) {
    return getDefaultNickFromSession(session);
  }
}

function ensureEditNickButton() {
  const userCard = document.querySelector('.user-card');
  if (!userCard) return;

  let btn = document.getElementById('btn-edit-nick');
  if (!isLoggedIn) {
    btn?.remove();
    return;
  }

  if (!btn) {
    btn = document.createElement('button');
    btn.id = 'btn-edit-nick';
    btn.type = 'button';
    btn.className = 'btn-edit-nick';
    btn.title = 'Zmień swój nick w rankingach';
    btn.textContent = '✏️ Nick';
    btn.addEventListener('click', promptChangeNick);
    userCard.appendChild(btn);
  }
}

async function promptChangeNick() {
  if (!isLoggedIn || !currentUserId || !window.dbClient) return;
  const proposed = prompt('Podaj nowy nick widoczny w grach i rankingach (2–24 znaki):', window.currentPlayerNick);
  if (proposed === null) return;

  const cleaned = proposed.trim().slice(0, 24);
  if (cleaned.length < 2) {
    alert('Nick musi mieć minimum 2 znaki.');
    return;
  }

  const { error } = await window.dbClient
    .from('profiles')
    .upsert([{
      user_id: currentUserId,
      nick: cleaned,
      updated_at: new Date().toISOString()
    }], { onConflict: 'user_id' });

  if (error) {
    alert('Nie udało się zapisać nicku: ' + error.message);
    return;
  }

  window.currentPlayerNick = cleaned;
  document.getElementById('user-name').textContent = cleaned;
  document.getElementById('user-avatar').textContent = cleaned.charAt(0).toUpperCase();
  await syncMyPresenceTrack();
}

// =========================================================
// SKÓRKI (MOTYWY) I LINIA KOMEND (CLI)
// =========================================================
function setTheme(themeName) {
  const allowed = ['default', 'dark', 'light', 'terminal'];
  const chosen = allowed.includes(themeName) ? themeName : 'default';
  document.body.setAttribute('data-theme', chosen);
  localStorage.setItem('andrew_hub_theme', chosen);

  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.themeVal === chosen);
  });

  const topSelect = document.getElementById('topbar-theme-select');
  if (topSelect && topSelect.value !== chosen) {
    topSelect.value = chosen;
  }

  const cliBar = document.getElementById('cli-bar');
  if (cliBar && chosen === 'terminal') {
    cliBar.classList.remove('hidden');
  }

  // Natychmiast zsynchronizuj skórkę w otwartej grze (iframe)
  syncIframeTheme();
}

function initTheme() {
  const saved = localStorage.getItem('andrew_hub_theme') || 'default';
  setTheme(saved);
}

function toggleCliBar() {
  const cliBar = document.getElementById('cli-bar');
  if (!cliBar) return;
  cliBar.classList.toggle('hidden');
  if (!cliBar.classList.contains('hidden')) {
    document.getElementById('cli-input')?.focus();
  }
}

function cliPrint(text) {
  const out = document.getElementById('cli-output');
  if (!out) return;
  out.textContent += (out.textContent ? '\n' : '') + text;
  out.scrollTop = out.scrollHeight;
}

function executeCliCommand(rawCmd) {
  const trimmed = rawCmd.trim();
  if (!trimmed) return;
  cliPrint(`andrzej@hub:~$ ${trimmed}`);

  const parts = trimmed.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const arg = parts.slice(1).join(' ').toLowerCase();

  if (cmd === 'help') {
    cliPrint('Komendy:\n  ls                                            - lista gier i projektów\n  play <nazwa/id>                               - uruchom grę\n  view <bento|deck>                             - przełącz widok kafelków / ikon\n  lobby                                         - otwórz/zamknij lobby graczy online\n  theme <default|dark|light|terminal>           - zmień skórkę (także wewnątrz gier)\n  filter <all|favorites|strategy|cards|arcade>  - filtruj gry\n  winter / santa                                - tryb zimowy ⛄\n  close                                         - zamknij grę (z zapisem sesji)\n  clear                                         - wyczyść konsolę');
    return;
  }

  if (cmd === 'view') {
    if (arg === 'deck' || arg === 'icons' || arg === 'ikony') {
      setHubViewMode('deck');
      cliPrint('Przełączono na Widok Ikon (Arcade Deck).');
    } else if (arg === 'bento' || arg === 'grid') {
      setHubViewMode('bento');
      cliPrint('Przełączono na klasyczną siatkę Bento Grid.');
    } else {
      setHubViewMode(hubViewMode === 'bento' ? 'deck' : 'bento');
      cliPrint(`Aktywny widok: ${hubViewMode}`);
    }
    return;
  }

  if (cmd === 'lobby' || cmd === 'who') {
    toggleLobbyDrawer();
    cliPrint('Przełączono panel Lobby graczy online.');
    return;
  }

  if (cmd === 'winter' || cmd === 'santa') {
    if (typeof window.toggleFestiveWinter === 'function') {
      const active = window.toggleFestiveWinter();
      cliPrint(active ? 'Tryb zimowy/świąteczny: WŁĄCZONY ⛄❄️' : 'Tryb zimowy/świąteczny: WYŁĄCZONY.');
    }
    return;
  }

  if (cmd === 'clear') {
    const out = document.getElementById('cli-output');
    if (out) out.textContent = '';
    return;
  }

  if (cmd === 'ls') {
    if (!loadedGamesCache.length) {
      cliPrint('Brak załadowanych gier.');
      return;
    }
    const list = loadedGamesCache.map(g => {
      const star = favoriteIds.includes(g.id) ? ' ★' : '';
      const hasSave = savedSessionsMap[normalizeGameId(g.id, g.url)] ? ' [💾 zapis]' : '';
      return `  [${g.id}] ${g.title}${star}${hasSave} (${g.newTab ? 'nowa karta' : g.mode})`;
    }).join('\n');
    cliPrint('Moduły:\n' + list);
    return;
  }

  if (cmd === 'theme') {
    if (!['default', 'dark', 'light', 'terminal'].includes(arg)) {
      cliPrint('Użycie: theme default | dark | light | terminal');
      return;
    }
    setTheme(arg);
    cliPrint(`Motyw: ${arg}`);
    return;
  }

  if (cmd === 'filter') {
    const btn = document.querySelector(`.nav-btn[data-filter="${arg}"]`);
    if (btn) {
      btn.click();
      cliPrint(`Filtr: ${arg}`);
    } else {
      cliPrint('Użycie: filter all | favorites | strategy | cards | arcade | news');
    }
    return;
  }

  if (cmd === 'close') {
    closeGame();
    cliPrint('Zamknięto grę.');
    return;
  }

  if (cmd === 'play' || cmd === 'run' || cmd === 'open') {
    if (!arg) {
      cliPrint('Podaj nazwę lub ID, np. "play hanza" lub "play rummy".');
      return;
    }
    const found = loadedGamesCache.find(g =>
      g.id.toLowerCase() === arg ||
      g.title.toLowerCase().includes(arg) ||
      g.id.toLowerCase().includes(arg)
    );
    if (!found) {
      cliPrint(`Nie znaleziono: "${arg}". Wpisz "ls".`);
      return;
    }
    const isExternal = Boolean(found.newTab || found.mode === 'newtab' || /^https?:\/\//i.test(found.url));
    cliPrint(`Otwieranie: ${found.title}...`);
    launchGame(found.title, found.url, found.mode, isExternal, found.id);
    return;
  }

  cliPrint(`Nieznana komenda: "${cmd}". Wpisz "help".`);
}

function initCli() {
  const cliInput = document.getElementById('cli-input');
  if (cliInput) {
    cliInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const val = cliInput.value;
        cliInput.value = '';
        executeCliCommand(val);
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey && e.key.toLowerCase() === 'k') || (e.key === '`' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName))) {
      e.preventDefault();
      toggleCliBar();
    }
  });
}

// =========================================================
// 2. RENDEROWANIE GIER (BENTO GRID + NOWY WIDOK IKON LAUNCHPAD)
// =========================================================
function getGameIcon(game) {
  if (game.icon) return game.icon;
  const key = `${game.id} ${game.title}`.toLowerCase();
  if (key.includes('quiz')) return '🧠';
  if (key.includes('fabryka')) return '🏭';
  if (key.includes('evolve')) return '🧬';
  if (key.includes('gridland')) return '⚔️';
  if (key.includes('towarowa')) return '🏢';
  if (key.includes('pokój') || key.includes('dark-room')) return '🔥';
  if (key.includes('paper') || key.includes('piłka')) return '⚽';
  if (key.includes('hangman') || key.includes('wisielec')) return '🔤';
  if (key.includes('statki')) return '🚢';
  if (key.includes('krzyżyk') || key.includes('tic')) return '❌';
  if (key.includes('snake') || key.includes('wąż')) return '🐍';
  if (key.includes('memory') || key.includes('pamięci')) return '🧩';
  if (key.includes('space')) return '🚀';
  if (key.includes('kalambury')) return '🎨';
  if (key.includes('breaker')) return '🧱';
  if (key.includes('maze')) return '🌀';
  if (key.includes('checker') || key.includes('warcaby')) return '⚫';
  if (key.includes('hanza')) return '⚓';
  if (key.includes('blackjack')) return '🎰';
  if (key.includes('solitaire') || key.includes('pasjans')) return '♠️';
  if (key.includes('tysiac') || key.includes('tysiąc')) return '👑';
  if (key.includes('hearts') || key.includes('kierki')) return '♥️';
  if (key.includes('rummy') || key.includes('remi')) return '🃏';
  return '🎮';
}

async function loadGames() {
  try {
    const res = await fetch('./data/games.json?t=' + Date.now());
    if (!res.ok) return;
    const rawGames = await res.json();
    if (!Array.isArray(rawGames) || !rawGames.length) return;

    const seen = new Set();
    const games = rawGames
      .filter(g => {
        const key = g.id || g.url || g.title;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((g, idx) => ({
        ...g,
        id: g.id || `game_${idx}`
      }));

    loadedGamesCache = games;
    await renderGamesGrid();
    if (isLobbyDrawerOpen) renderLobbyDrawer();
  } catch (err) {
    console.warn('Używam domyślnych kafelków z HTML:', err);
  }
}

function getOrderedGames() {
  if (!Array.isArray(customOrderIds) || !customOrderIds.length) {
    return [...loadedGamesCache];
  }
  const indexMap = new Map(customOrderIds.map((id, idx) => [id, idx]));
  return [...loadedGamesCache].sort((a, b) => {
    const ia = indexMap.has(a.id) ? indexMap.get(a.id) : 9999;
    const ib = indexMap.has(b.id) ? indexMap.get(b.id) : 9999;
    return ia - ib;
  });
}

function ensureLayoutToolbar() {
  let bar = document.getElementById('layout-toolbar');
  if (!isLayoutEditMode) {
    bar?.remove();
    return;
  }
  if (!bar && dashboard && dashboard.parentNode) {
    bar = document.createElement('div');
    bar.id = 'layout-toolbar';
    bar.className = 'layout-toolbar';
    bar.innerHTML = `
      <span>
        <strong>Tryb układania kafelków</strong> — przesuwaj kafelki strzałkami ◀ / ▶.
        ${isLoggedIn ? 'Zmiany zapisują się na Twoim koncie w Supabase.' : 'Tryb gościa: zapis lokalny w przeglądarce.'}
      </span>
      <div class="layout-toolbar-actions">
        <button type="button" class="btn-move-card" onclick="saveCurrentLayout()">💾 Zapisz układ</button>
        <button type="button" class="btn-ghost" onclick="resetDefaultLayout()">↺ Domyślny układ</button>
        <button type="button" class="btn-ghost" onclick="setLayoutEditMode(false)">Gotowe</button>
      </div>
    `;
    dashboard.parentNode.insertBefore(bar, dashboard);
  }
}

function setLayoutEditMode(enabled) {
  isLayoutEditMode = Boolean(enabled);
  document.body.classList.toggle('layout-edit-mode', isLayoutEditMode);
  const toggleBtn = document.getElementById('btn-toggle-layout');
  if (toggleBtn) {
    toggleBtn.classList.toggle('active', isLayoutEditMode);
    toggleBtn.textContent = isLayoutEditMode ? '✅ Edycja układu' : '✏️ Układ kafelków';
  }
  ensureLayoutToolbar();
}

window.moveGameCard = function(gameId, delta) {
  const ordered = getOrderedGames();
  const idx = ordered.findIndex(g => g.id === gameId);
  if (idx === -1) return;
  const targetIdx = idx + delta;
  if (targetIdx < 0 || targetIdx >= ordered.length) return;

  const [moved] = ordered.splice(idx, 1);
  ordered.splice(targetIdx, 0, moved);
  customOrderIds = ordered.map(g => g.id);
  renderGamesGrid();
};

window.saveCurrentLayout = async function() {
  if (!customOrderIds.length) {
    customOrderIds = loadedGamesCache.map(g => g.id);
  }
  await persistPrefs();
  setLayoutEditMode(false);
};

window.resetDefaultLayout = async function() {
  customOrderIds = [];
  await persistPrefs();
  await renderGamesGrid();
};

window.toggleFavoriteGame = async function(event, gameId) {
  event.stopPropagation();
  const exists = favoriteIds.includes(gameId);
  if (exists) {
    favoriteIds = favoriteIds.filter(id => id !== gameId);
  } else {
    favoriteIds = [...favoriteIds, gameId];
  }
  await persistPrefs();
  await renderGamesGrid();
};

async function renderGamesGrid() {
  if (!dashboard || !loadedGamesCache.length) return;

  document.querySelectorAll('.bento-item[data-type="game"]').forEach(el => el.remove());

  const orderedGames = getOrderedGames();
  const securityCard = document.querySelector('.card-feed');

  orderedGames.forEach((game, index) => {
    const isFav = favoriteIds.includes(game.id);
    const normId = normalizeGameId(game.id, game.url);
    const savedSession = savedSessionsMap[normId];
    const icon = getGameIcon(game);

    const article = document.createElement('article');
    const spotlightClass = game.spotlight ? `is-spotlight spotlight-${game.spotlight}` : '';
    article.className = `bento-item ${game.span || 'span-1x1'} ${game.featured ? 'card-featured' : ''} ${spotlightClass}`.trim();
    article.dataset.category = game.category || 'arcade';
    article.dataset.type = 'game';
    article.dataset.gameId = game.id;
    article.dataset.fav = isFav ? '1' : '0';

    const isExternalNewTab = Boolean(game.newTab || game.mode === 'newtab' || /^https?:\/\//i.test(game.url));
    const modeLabel = isExternalNewTab ? 'Nowa Karta ↗' : (game.mode === 'fullscreen' ? 'Pełny Ekran' : 'Widok z Menu');
    const safeTitle = String(game.title || '').replace(/'/g, "\\'");
    const safeUrl = String(game.url || '').replace(/'/g, "\\'");
    const safeId = String(game.id || '').replace(/'/g, "\\'");

    const launchLabel = savedSession
      ? `▶ Wznów (${escapeHtmlHub(savedSession.summary)})`
      : (isExternalNewTab ? 'Otwórz ↗' : 'Graj');

    const btnHtml = game.featured
      ? `<button class="btn-launch" onclick="launchGame('${safeTitle}', '${safeUrl}', '${game.mode}', ${isExternalNewTab}, '${safeId}')">${icon} Uruchom ${escapeHtmlHub(game.title)} ${isExternalNewTab ? '↗' : '→'}</button>`
      : `<button class="btn-launch-sm" onclick="launchGame('${safeTitle}', '${safeUrl}', '${game.mode}', ${isExternalNewTab}, '${safeId}')">${launchLabel}</button>`;

    article.innerHTML = `
      <div class="card-glow"></div>
      <div class="card-top">
        <span class="tag tag-${game.tagColor || 'cyan'}">${icon} ${escapeHtmlHub(game.tag || 'Gra')}</span>
        <div class="card-top-right">
          ${savedSession ? '<span class="save-pill-indicator" title="Masz zapisaną sesję tej gry">💾 Zapis</span>' : `<span class="tag tag-outline">${modeLabel}</span>`}
          <button type="button" class="btn-fav ${isFav ? 'is-fav' : ''}" title="${isFav ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}" onclick="toggleFavoriteGame(event, '${safeId}')">${isFav ? '★' : '☆'}</button>
        </div>
      </div>
      <div class="card-body">
        <h3>${escapeHtmlHub(game.title)}</h3>
        <p>${escapeHtmlHub(game.description || '')}</p>
      </div>
      <div class="card-actions">
        ${btnHtml}
        <div class="reorder-controls">
          <button type="button" class="btn-move-card" title="Przesuń wcześniej" onclick="moveGameCard('${safeId}', -1)">◀</button>
          <button type="button" class="btn-move-card" title="Przesuń dalej" onclick="moveGameCard('${safeId}', 1)">▶</button>
        </div>
      </div>
    `;

    if (!customOrderIds.length && index === 0 && securityCard) {
      dashboard.insertBefore(article, securityCard);
    } else {
      dashboard.appendChild(article);
    }
  });

  renderActiveDashboardView();
}

function renderDeckLauncherView() {
  let deckEl = document.getElementById('deck-dashboard');
  if (!deckEl && dashboard && dashboard.parentNode) {
    deckEl = document.createElement('section');
    deckEl.id = 'deck-dashboard';
    deckEl.className = 'deck-view hidden';
    dashboard.parentNode.insertBefore(deckEl, dashboard);
  }
  if (!deckEl) return;

  const ordered = getOrderedGames();
  const q = deckSearchQuery.trim().toLowerCase();

  const filtered = ordered.filter(g => {
    if (activeFilter === 'favorites' && !favoriteIds.includes(g.id)) return false;
    if (!['all', 'favorites', 'news'].includes(activeFilter) && g.category !== activeFilter) return false;
    if (q) {
      const hay = `${g.title} ${g.tag || ''} ${g.description || ''} ${g.id}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Półka "Wznów sesję / Ostatnio grane"
  const resumeCandidates = [];
  const addedNorm = new Set();

  // Najpierw gry z aktywnym zapisem stanu
  for (const g of ordered) {
    const nid = normalizeGameId(g.id, g.url);
    if (savedSessionsMap[nid] && !addedNorm.has(nid)) {
      resumeCandidates.push({ game: g, save: savedSessionsMap[nid] });
      addedNorm.add(nid);
    }
  }
  // Potem ostatnio uruchamiane gry (do 4 pozycji łącznie)
  for (const rid of recentGameIds) {
    if (resumeCandidates.length >= 4) break;
    const g = ordered.find(x => normalizeGameId(x.id, x.url) === rid);
    if (g && !addedNorm.has(rid)) {
      resumeCandidates.push({ game: g, save: null });
      addedNorm.add(rid);
    }
  }

  const resumeSectionHtml = (!q && activeFilter === 'all' && resumeCandidates.length > 0) ? `
    <div>
      <div class="deck-section-title">⏱️ Wznów sesję & Ostatnio grane</div>
      <div class="resume-strip">
        ${resumeCandidates.slice(0, 4).map(({ game, save }) => {
          const isExt = Boolean(game.newTab || game.mode === 'newtab' || /^https?:\/\//i.test(game.url));
          const safeTitle = String(game.title || '').replace(/'/g, "\\'");
          const safeUrl = String(game.url || '').replace(/'/g, "\\'");
          const safeId = String(game.id || '').replace(/'/g, "\\'");
          const subTxt = save ? `💾 ${escapeHtmlHub(save.summary)}` : `Ostatnio grane • Kliknij, aby otworzyć`;
          return `
            <div class="resume-card" onclick="launchGame('${safeTitle}', '${safeUrl}', '${game.mode}', ${isExt}, '${safeId}')">
              <div class="resume-icon">${getGameIcon(game)}</div>
              <div class="resume-info">
                <strong>${escapeHtmlHub(game.title)}</strong>
                <span>${subTxt}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  ` : '';

  const tilesHtml = filtered.map(game => {
    const isFav = favoriteIds.includes(game.id);
    const nid = normalizeGameId(game.id, game.url);
    const hasSave = Boolean(savedSessionsMap[nid]);
    const isExt = Boolean(game.newTab || game.mode === 'newtab' || /^https?:\/\//i.test(game.url));
    const isMulti = /multi|online|realtime|quiz/i.test(`${game.tag || ''} ${game.category || ''} ${game.description || ''}`) || ['tysiac', 'hearts', 'rummy'].includes(nid);

    const safeTitle = String(game.title || '').replace(/'/g, "\\'");
    const safeUrl = String(game.url || '').replace(/'/g, "\\'");
    const safeId = String(game.id || '').replace(/'/g, "\\'");
    const safeDesc = escapeHtmlHub(game.description || game.tag || '');

    return `
      <div class="lp-tile ${hasSave ? 'has-save' : ''}"
           data-desc="${safeDesc}"
           data-title="${escapeHtmlHub(game.title)}"
           data-tag="${escapeHtmlHub(game.tag || 'Gra')}"
           onmouseenter="previewDeckTile(this)"
           onclick="launchGame('${safeTitle}', '${safeUrl}', '${game.mode}', ${isExt}, '${safeId}')">
        <button type="button" class="lp-fav-btn ${isFav ? 'is-fav' : ''}" title="Ulubione" onclick="toggleFavoriteGame(event, '${safeId}')">${isFav ? '★' : '☆'}</button>
        <div class="lp-badges">
          ${hasSave ? '<span title="Zapisana rozgrywka">💾</span>' : ''}
          ${isMulti ? '<span title="Obsługuje Multiplayer Online">🌐</span>' : ''}
          ${isExt ? '<span title="Otwiera w nowej karcie">↗</span>' : ''}
        </div>
        <div class="lp-icon">${getGameIcon(game)}</div>
        <div class="lp-title">${escapeHtmlHub(game.title)}</div>
      </div>
    `;
  }).join('');

  deckEl.innerHTML = `
    <div class="deck-toolbar">
      <input type="text" id="deck-search-input" class="deck-search" placeholder="🔍 Szukaj gry po nazwie lub kategorii..." value="${escapeHtmlHub(deckSearchQuery)}">
      <span style="font-size:0.82rem;color:var(--text-secondary);">
        Wyświetlono: <strong>${filtered.length}</strong> z ${ordered.length} modułów • 💾 = zapisana sesja • 🌐 = multiplayer
      </span>
    </div>
    ${resumeSectionHtml}
    <div>
      <div class="deck-section-title">🎛️ Biblioteka gier</div>
      <div class="launchpad-grid">
        ${tilesHtml || '<p style="color:var(--text-secondary);grid-column:1/-1;">Brak gier pasujących do wyszukiwania.</p>'}
      </div>
    </div>
    <div class="deck-inspector" id="deck-inspector">
      <span>Najedź kursorem na dowolną ikonę powyżej, aby przeczytać opis gry.</span>
    </div>
  `;

  const searchInput = document.getElementById('deck-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const pos = e.target.selectionStart;
      deckSearchQuery = e.target.value;
      renderDeckLauncherView();
      const refreshed = document.getElementById('deck-search-input');
      if (refreshed) {
        refreshed.focus();
        refreshed.setSelectionRange(pos, pos);
      }
    });
  }
}

window.previewDeckTile = function(tileEl) {
  const insp = document.getElementById('deck-inspector');
  if (!insp || !tileEl) return;
  const title = tileEl.dataset.title || '';
  const tag = tileEl.dataset.tag || '';
  const desc = tileEl.dataset.desc || '';
  insp.innerHTML = `
    <div><strong style="color:var(--text-primary);">${escapeHtmlHub(title)}</strong> <span class="tag tag-outline" style="margin-left:6px;">${escapeHtmlHub(tag)}</span> — ${escapeHtmlHub(desc)}</div>
  `;
};

function renderActiveDashboardView() {
  const isGameOpen = !gameRunner.classList.contains('hidden');
  const deckEl = document.getElementById('deck-dashboard');

  // Prasówka zawsze renderuje się w klasycznym kontenerze Bento
  if (isGameOpen) {
    dashboard.classList.add('hidden');
    deckEl?.classList.add('hidden');
    return;
  }

  if (hubViewMode === 'deck' && activeFilter !== 'news') {
    dashboard.classList.add('hidden');
    renderDeckLauncherView();
    document.getElementById('deck-dashboard')?.classList.remove('hidden');
  } else {
    deckEl?.classList.add('hidden');
    dashboard.classList.remove('hidden');
    applyCurrentFilter();
  }
}

function applyCurrentFilter() {
  document.querySelectorAll('.bento-item').forEach(item => {
    const isNewsCard = item.dataset.category === 'news';
    let shouldShow = false;

    if (activeFilter === 'all') {
      shouldShow = !isNewsCard;
    } else if (activeFilter === 'favorites') {
      shouldShow = item.dataset.type === 'game' && item.dataset.fav === '1';
    } else {
      shouldShow = item.dataset.category === activeFilter;
    }

    item.classList.toggle('hidden', !shouldShow);
    item.style.display = shouldShow ? 'flex' : 'none';
  });
}

function uniqueNewsItems(items) {
  if (!Array.isArray(items)) return [];
  const seen = new Set();
  return items.filter(item => {
    const key = (item.link && item.link !== '#') ? item.link : `${item.source}|${item.title}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// 3. Ładowanie newsów z data/news.json
async function loadNews() {
  try {
    const res = await fetch('./data/news.json?t=' + Date.now());
    if (!res.ok) return;
    const parsed = await res.json();
    if (!parsed || typeof parsed !== 'object') return;
    newsDataCache = parsed;

    const secFeed = document.getElementById('security-feed');
    const secItems = uniqueNewsItems(newsDataCache.security);
    if (secFeed && secItems.length) {
      secFeed.innerHTML = secItems.map(item => `
        <li>
          <span class="source-badge ${escapeHtmlHub(item.badge || 'sec')}">${escapeHtmlHub(item.source || 'Info')}</span>
          <a href="${escapeHtmlHub(item.link || '#')}" target="_blank" rel="noopener">${escapeHtmlHub(item.title || 'Bez tytułu')}</a>
          <time>${escapeHtmlHub(item.date || '')}</time>
        </li>
      `).join('');
    }

    const itGamesFeed = document.getElementById('it-games-feed');
    const itGamesItems = uniqueNewsItems(newsDataCache.it_games);
    if (itGamesFeed && itGamesItems.length) {
      itGamesFeed.innerHTML = itGamesItems.map(item => `
        <li>
          <span class="source-badge ${escapeHtmlHub(item.badge || 'sec')}">${escapeHtmlHub(item.source || 'Info')}</span>
          <a href="${escapeHtmlHub(item.link || '#')}" target="_blank" rel="noopener">${escapeHtmlHub(item.title || 'Bez tytułu')}</a>
          <time>${escapeHtmlHub(item.date || '')}</time>
        </li>
      `).join('');
    } else if (itGamesFeed) {
      itGamesFeed.innerHTML = `
        <li>
          <span class="source-badge sec">Info</span>
          <a href="#" onclick="return false;">Brak wpisów IT & Gry — uruchom workflow prasówki, aby pobrać świeże newsy.</a>
          <time>--:--</time>
        </li>
      `;
    }

    renderLeclercFeed();
  } catch (err) {
    console.warn('Brak pliku data/news.json:', err);
  }
}

function renderLeclercFeed() {
  const leclercContent = document.getElementById('leclerc-feed-content');
  if (!leclercContent) return;

  if (!isLoggedIn) {
    leclercContent.innerHTML = `<p class="locked-placeholder">Zaloguj się na swoje konto, aby odblokować automatyczny raport wzmianek z polskich mediów oraz tablice wyników zespołu.</p>`;
    return;
  }

  const leclercItems = uniqueNewsItems(newsDataCache?.leclerc);
  if (leclercItems.length) {
    leclercContent.innerHTML = `
      <ul class="news-list">
        ${leclercItems.map(item => `
          <li>
            <span class="source-badge ${escapeHtmlHub(item.badge || 'sec')}">${escapeHtmlHub(item.source || 'Info')}</span>
            <a href="${escapeHtmlHub(item.link || '#')}" target="_blank" rel="noopener">${escapeHtmlHub(item.title || 'Bez tytułu')}</a>
            <time>${escapeHtmlHub(item.date || '')}</time>
          </li>
        `).join('')}
      </ul>
    `;
  } else {
    leclercContent.innerHTML = `<p class="locked-placeholder">Brak nowych artykułów w pliku data/news.json.</p>`;
  }
}

// 4. Uruchamianie gier (zewnętrzne w nowej karcie, lokalne w ramce z synchronizacją skórki i sesji)
function launchGame(title, url, mode = 'sidebar', newTab = false, explicitGameId = '') {
  // Jeśli w tle była otwarta inna gra lokalna, najpierw przechwyć jej stan
  captureIframeGameStateBeforeClose();

  const resolvedId = normalizeGameId(explicitGameId, url);
  if (resolvedId) recordRecentGame(resolvedId);

  const isExternal = Boolean(newTab || mode === 'newtab' || /^https?:\/\//i.test(url));
  if (isExternal) {
    window.open(url, '_blank', 'noopener,noreferrer');
    renderActiveDashboardView();
    return;
  }

  dashboard.classList.add('hidden');
  document.getElementById('deck-dashboard')?.classList.add('hidden');
  gameRunner.classList.remove('hidden');
  activeGameTitle.textContent = title;

  currentActiveGameId = resolvedId;
  currentActiveGameTitle = title;
  currentActiveGameUrl = url;
  currentActiveRoomCode = '';
  currentRoomPhase = 'lobby';
  currentRoomIsFull = false;
  currentActivityStatus = `W grze: ${title}`;

  gameIframe.src = url;
  ensureRunnerRoomBar();
  syncMyPresenceTrack();

  if (pendingJoinRoomCode) {
    const codeToJoin = pendingJoinRoomCode;
    pendingJoinRoomCode = '';

    gameIframe.addEventListener('load', () => {
      try {
        gameIframe.contentWindow?.postMessage({ type: 'HUB_JOIN_ROOM', roomCode: codeToJoin }, '*');
      } catch (_) {}

      setTimeout(() => {
        triggerAutoJoinInIframe(codeToJoin);
      }, 450);
    }, { once: true });
  }

  if (mode === 'fullscreen') {
    appLayout.classList.add('fullscreen-mode');
  } else {
    appLayout.classList.remove('fullscreen-mode');
  }
}

function triggerAutoJoinInIframe(roomCode) {
  if (!roomCode || !gameIframe) return;
  try {
    const doc = gameIframe.contentDocument;
    if (!doc) return;

    const inputs = Array.from(doc.querySelectorAll('input'));
    const codeInput = inputs.find(i =>
      /kod|room|pokój|pokoj/i.test(
        (i.placeholder || '') + ' ' + (i.id || '') + ' ' + (i.name || '') + ' ' + (i.previousElementSibling?.textContent || '')
      )
    );

    if (!codeInput) return;

    codeInput.focus();
    codeInput.value = roomCode;
    codeInput.dispatchEvent(new Event('input', { bubbles: true }));
    codeInput.dispatchEvent(new Event('change', { bubbles: true }));

    const container = codeInput.closest('form, div, section') || doc;
    const buttons = Array.from(container.querySelectorAll('button'));
    const joinBtn = buttons.find(b => /dołącz|join|wejdź|wejdz/i.test(b.textContent || ''))
      || Array.from(doc.querySelectorAll('button')).find(b => /dołącz|join|wejdź|wejdz/i.test(b.textContent || ''));

    if (joinBtn) {
      joinBtn.click();
    }
  } catch (_) {}
}

function closeGame() {
  captureIframeGameStateBeforeClose();
  flushDirtySavesToSupabase();

  gameIframe.src = 'about:blank';
  gameRunner.classList.add('hidden');
  appLayout.classList.remove('fullscreen-mode');

  currentActiveGameId = '';
  currentActiveGameTitle = '';
  currentActiveGameUrl = '';
  currentActiveRoomCode = '';
  currentRoomPhase = 'lobby';
  currentRoomIsFull = false;
  pendingJoinRoomCode = '';
  currentActivityStatus = 'W hubie';

  renderGamesGrid();
  syncMyPresenceTrack();
}

function toggleFullscreenMode() {
  appLayout.classList.toggle('fullscreen-mode');
}

// 5. Filtrowanie kafelków
document.querySelectorAll('.nav-btn[data-filter]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn[data-filter]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    activeFilter = btn.dataset.filter;
    if (!gameRunner.classList.contains('hidden')) {
      closeGame();
    } else {
      renderActiveDashboardView();
    }
  });
});

// =========================================================
// 6. AUTORYZACJA SUPABASE (DISCORD OAUTH + E-MAIL)
// =========================================================
const SUPABASE_URL = 'https://wtgibsqcxwkylhsfidgy.supabase.co';
const SUPABASE_KEY = 'sb_publishable_Xa3OHOsKSa0_ZTJiHRY45A_fpUfBgpp';

if (!window.dbClient) {
  window.dbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
}

window.loginWithDiscord = async function() {
  const redirectTo = window.location.origin + window.location.pathname;
  const { error } = await window.dbClient.auth.signInWithOAuth({
    provider: 'discord',
    options: { redirectTo }
  });
  if (error) {
    showAuthMsg('Błąd logowania Discord: ' + error.message, false);
  }
};

const authModal = document.getElementById('auth-modal');
const btnSubmitAuth = document.getElementById('btn-submit-auth');
const authEmail = document.getElementById('auth-email');
const authPassword = document.getElementById('auth-password');
const authError = document.getElementById('auth-error');
const switchMode = document.getElementById('switch-to-register');
const modalTitle = document.getElementById('modal-title');
const switchText = document.getElementById('switch-text');
const btnAuth = document.getElementById('btn-auth');

let isRegisterMode = false;

btnAuth.addEventListener('click', async () => {
  if (isLoggedIn) {
    await flushDirtySavesToSupabase();
    await window.dbClient.auth.signOut();
  } else {
    authModal.classList.remove('hidden');
  }
});

document.getElementById('close-modal').addEventListener('click', () => {
  authModal.classList.add('hidden');
});

switchMode.addEventListener('click', (e) => {
  e.preventDefault();
  isRegisterMode = !isRegisterMode;
  modalTitle.textContent = isRegisterMode ? 'Rejestracja w Nexusie' : 'Logowanie do Nexusa';
  btnSubmitAuth.textContent = isRegisterMode ? 'Załóż konto' : 'Zaloguj się';
  switchText.textContent = isRegisterMode ? 'Masz już konto?' : 'Nie masz konta?';
  switchMode.textContent = isRegisterMode ? 'Zaloguj się' : 'Zarejestruj się';
  authError.classList.add('hidden');
});

btnSubmitAuth.addEventListener('click', async () => {
  const email = authEmail.value;
  const password = authPassword.value;

  if (!email || !password) {
    showAuthMsg('Wypełnij oba pola.', false);
    return;
  }

  btnSubmitAuth.textContent = 'Przetwarzanie...';

  if (isRegisterMode) {
    const { error } = await window.dbClient.auth.signUp({ email, password });
    if (error) {
      showAuthMsg('Błąd: ' + error.message, false);
    } else {
      showAuthMsg('Konto założone! Ustaw swój nick po zalogowaniu.', true);
      authEmail.value = '';
      authPassword.value = '';
    }
  } else {
    const { error } = await window.dbClient.auth.signInWithPassword({ email, password });
    if (error) {
      showAuthMsg('Błąd logowania. Sprawdź dane lub zaloguj się przez Discorda.', false);
    } else {
      authModal.classList.add('hidden');
      authEmail.value = '';
      authPassword.value = '';
    }
  }
  btnSubmitAuth.textContent = isRegisterMode ? 'Załóż konto' : 'Zaloguj się';
});

function showAuthMsg(msg, isSuccess) {
  authError.textContent = msg;
  authError.className = `error-msg ${isSuccess ? 'success-msg' : ''}`;
  authError.classList.remove('hidden');
}

window.dbClient.auth.onAuthStateChange(async (event, session) => {
  isLoggedIn = !!session;
  currentUserId = session?.user?.id || null;

  if (isLoggedIn) {
    const nick = await loadOrCreatePlayerProfile(session);
    window.currentPlayerNick = nick;

    document.getElementById('user-name').textContent = nick;
    document.getElementById('user-role').textContent = session.user.app_metadata?.provider === 'discord'
      ? 'Konto Discord'
      : 'Zweryfikowany gracz';
    document.getElementById('user-avatar').textContent = nick.charAt(0).toUpperCase();
    btnAuth.textContent = 'Wyloguj';
    document.getElementById('lock-indicator').textContent = '🔓 Odblokowano';
    ensureEditNickButton();
    await Promise.all([
      syncUserPrefsFromSupabase(currentUserId),
      syncCloudSavesFromSupabase(currentUserId)
    ]);
    maybeRunPeriodicSupabaseCleanup();
    await connectOnlineLobby(true);
  } else {
    window.currentPlayerNick = 'Gracz';
    document.getElementById('user-name').textContent = 'Tryb Gościa';
    document.getElementById('user-role').textContent = 'Tylko publiczne moduły';
    document.getElementById('user-avatar').textContent = '?';
    btnAuth.textContent = 'Zaloguj się';
    document.getElementById('lock-indicator').textContent = '🔒 Wymagane logowanie';
    ensureEditNickButton();
    loadGuestPrefs();
    await renderGamesGrid();
    await connectOnlineLobby(false);
  }

  renderLeclercFeed();
});

// =========================================================
// 7. Reflektor myszy na kafelkach
// =========================================================
function attachSpotlightEffect() {
  dashboard.addEventListener('mousemove', e => {
    const card = e.target.closest('.bento-item');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
  });
}

// =========================================================
// 8. Zegar
// =========================================================
function updateClock() {
  const el = document.getElementById('clock-widget');
  if (el) {
    el.textContent = new Date().toLocaleTimeString('pl-PL', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}
setInterval(updateClock, 1000);
updateClock();

initHub();

// =========================================================
// 9. GLOBALNY ZAPIS WYNIKÓW GIER DO SUPABASE (TYLKO ZALOGOWANI)
// =========================================================
window.saveGameScore = async function(gameId, mode, result, score, meta = {}) {
  try {
    const { data: { session } } = await window.dbClient.auth.getSession();
    if (!session || !session.user) {
      return { ok: false, reason: 'not_logged_in' };
    }
    const nick = window.currentPlayerNick || await loadOrCreatePlayerProfile(session);
    const normalizedId = normalizeGameId(gameId);

    const { error } = await window.dbClient.from('game_results').insert([{
      user_id: session.user.id,
      nick,
      game_id: normalizedId,
      mode,
      result,
      score: Math.max(0, Math.round(Number(score) || 0)),
      meta
    }]);

    if (error) {
      console.warn('Błąd zapisu wyniku:', error.message);
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    console.warn('Wyjątek zapisu wyniku:', err);
    return { ok: false };
  }
};

// =========================================================
// 10. LOBBY ONLINE, KODY POKOJÓW I ZAPROSZENIA (REALTIME)
// =========================================================
let lobbyChannel = null;
let lobbyOnlineMap = {};
let isLobbyDrawerOpen = false;
const presenceKey = 'guest_' + Math.random().toString(36).slice(2, 10);

function escapeHtmlHub(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

function getInvitableGamesList() {
  const excludedIds = new Set([
    'leaderboard', 'feedback',
    'snake', 'space-impact', 'space_impact', 'memory',
    'evolve', 'vallheru', 'kittens', 'dark-room', 'bitburner', '2048', 'minesweeper',
    'solitaire', 'blackjack', 'hanza', 'breaker', 'maze'
  ]);
  const excludedTitlePattern = /(wąż|snake|space impact|pamięci|memory|evolve|vallheru|kittens|dark room|bitburner|2048|saper|pasjans|blackjack|hanzeatycki)/i;

  const localGames = loadedGamesCache.filter(g => {
    const isExternal = Boolean(g.newTab || g.mode === 'newtab' || /^https?:\/\//i.test(g.url));
    if (isExternal || !g.url) return false;
    const gid = String(g.id || '').toLowerCase();
    const gtitle = String(g.title || '');
    if (excludedIds.has(gid) || excludedTitlePattern.test(gtitle)) return false;
    return true;
  });

  if (localGames.length) {
    return localGames.map(g => ({
      id: g.id,
      title: g.title,
      url: g.url
    }));
  }

  return [
    { id: 'quiz', title: 'Wielki Quiz', url: './games/quiz/index.html' },
    { id: 'kalambury', title: 'Kalambury Realtime', url: './games/kalambury/index.html' }
  ];
}

function ensureRunnerRoomBar() {
  const runnerControls = document.querySelector('.runner-controls');
  if (!runnerControls) return;

  let roomWrap = document.getElementById('runner-room-share');
  if (!roomWrap) {
    roomWrap = document.createElement('div');
    roomWrap.id = 'runner-room-share';
    roomWrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;';
    roomWrap.innerHTML = `
      <input
        type="text"
        id="hub-room-code-input"
        maxlength="16"
        placeholder="Tu wpisz kod gry, by przekazać zaproszenie z lobby..."
        style="width:310px;max-width:65vw;padding:6px 10px;border-radius:8px;border:1px solid rgba(52,211,153,0.45);background:rgba(0,0,0,0.45);color:#f8fafc;font-size:0.8rem;text-transform:uppercase;outline:none;"
      />
      <button type="button" class="btn-invite-send" id="btn-share-room-code">Pokaż w lobby</button>
    `;
    runnerControls.insertBefore(roomWrap, runnerControls.firstChild);

    const inputEl = roomWrap.querySelector('#hub-room-code-input');
    const shareBtn = roomWrap.querySelector('#btn-share-room-code');

    const publish = () => {
      const code = (inputEl.value || '').trim().toUpperCase();
      window.setActiveGameRoom(code);
      showHubToast(code
        ? `Kod gry <strong>${escapeHtmlHub(code)}</strong> został dodany pod Twoim nickiem w lobby.`
        : 'Usunięto kod gry z lobby.');
    };

    shareBtn.addEventListener('click', publish);
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') publish();
    });
  }

  const inputEl = document.getElementById('hub-room-code-input');
  if (inputEl) {
    inputEl.value = currentActiveRoomCode || '';
  }
}

window.setActiveGameRoom = async function(roomCode, options = {}) {
  const opts = typeof options === 'string' ? { gameTitle: options } : (options || {});
  currentActiveRoomCode = String(roomCode || '').trim().toUpperCase().slice(0, 16);
  if (opts.gameTitle) {
    currentActiveGameTitle = opts.gameTitle;
    currentActivityStatus = `W grze: ${opts.gameTitle}`;
  }
  if (opts.phase === 'playing' || opts.phase === 'lobby') {
    currentRoomPhase = opts.phase;
  }
  if (typeof opts.isFull === 'boolean') {
    currentRoomIsFull = opts.isFull;
  }
  const inputEl = document.getElementById('hub-room-code-input');
  if (inputEl && inputEl.value !== currentActiveRoomCode) {
    inputEl.value = currentActiveRoomCode;
  }
  await syncMyPresenceTrack();
};

window.addEventListener('message', (event) => {
  const data = event?.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'HUB_ROOM_UPDATE') {
    window.setActiveGameRoom(data.roomCode || '', {
      gameTitle: data.gameTitle || '',
      phase: data.phase,
      isFull: data.isFull
    });
  }
});

async function syncMyPresenceTrack() {
  if (!lobbyChannel || !isLoggedIn || !currentUserId) return;
  try {
    await lobbyChannel.track({
      loggedIn: true,
      userId: currentUserId,
      nick: window.currentPlayerNick || 'Gracz',
      status: currentActivityStatus,
      gameTitle: currentActiveGameTitle,
      gameUrl: currentActiveGameUrl,
      roomCode: currentActiveRoomCode,
      roomPhase: currentRoomPhase,
      roomIsFull: currentRoomIsFull,
      updatedAt: Date.now()
    });
  } catch (_) {}
}

async function connectOnlineLobby(trackSelf) {
  if (!window.dbClient) return;

  if (lobbyChannel) {
    await window.dbClient.removeChannel(lobbyChannel);
    lobbyChannel = null;
  }

  lobbyChannel = window.dbClient.channel('andrew_hub_global_lobby', {
    config: { presence: { key: trackSelf && currentUserId ? currentUserId : presenceKey } }
  });

  lobbyChannel.on('presence', { event: 'sync' }, () => {
    const state = lobbyChannel.presenceState();
    const nextMap = {};
    for (const [key, metas] of Object.entries(state)) {
      if (metas && metas.length > 0 && metas[0].loggedIn) {
        nextMap[key] = metas[0];
      }
    }
    lobbyOnlineMap = nextMap;
    updateOnlineCounterUi();
    if (isLobbyDrawerOpen) renderLobbyDrawer();
  });

  lobbyChannel.on('broadcast', { event: 'game_invite' }, ({ payload }) => {
    if (!payload || !isLoggedIn || !currentUserId) return;
    if (payload.toUserId !== currentUserId) return;
    showIncomingInviteToast(payload);
  });

  lobbyChannel.subscribe(async (status) => {
    if (status === 'SUBSCRIBED' && trackSelf && isLoggedIn && currentUserId) {
      await syncMyPresenceTrack();
    }
  });
}

function updateOnlineCounterUi() {
  const countEl = document.getElementById('online-count-val');
  if (countEl) {
    countEl.textContent = String(Object.keys(lobbyOnlineMap).length);
  }
}

function toggleLobbyDrawer(forceState = null) {
  isLobbyDrawerOpen = typeof forceState === 'boolean' ? forceState : !isLobbyDrawerOpen;
  const pill = document.getElementById('online-counter-pill');
  if (pill) pill.classList.toggle('active', isLobbyDrawerOpen);

  let drawer = document.getElementById('hub-lobby-drawer');
  if (!isLobbyDrawerOpen) {
    drawer?.remove();
    return;
  }

  if (!drawer && dashboard && dashboard.parentNode) {
    drawer = document.createElement('section');
    drawer.id = 'hub-lobby-drawer';
    drawer.className = 'lobby-drawer';
    dashboard.parentNode.insertBefore(drawer, dashboard);
  }
  renderLobbyDrawer();
}

window.joinPlayerActiveRoom = async function(targetUserId) {
  const p = lobbyOnlineMap[targetUserId];
  if (!p || !p.gameUrl) return;

  if (p.roomIsFull) {
    showHubToast('Ten pokój jest już pełny.');
    return;
  }

  if (p.roomCode && navigator.clipboard) {
    try { await navigator.clipboard.writeText(p.roomCode); } catch (_) {}
  }

  pendingJoinRoomCode = p.roomCode || '';
  launchGame(p.gameTitle || 'Gra', p.gameUrl, 'sidebar', false);
  if (p.roomCode) {
    showHubToast(`Dołączanie do pokoju <strong>${escapeHtmlHub(p.roomCode)}</strong> (kod skopiowano do schowka).`);
  }
};

function renderLobbyDrawer() {
  const drawer = document.getElementById('hub-lobby-drawer');
  if (!drawer) return;

  if (!isLoggedIn) {
    drawer.innerHTML = `
      <div class="lobby-drawer-head">
        <h3>👥 Lobby graczy online</h3>
        <button type="button" class="btn-ghost" onclick="toggleLobbyDrawer(false)">✕ Zamknij</button>
      </div>
      <p style="margin:0;color:var(--text-secondary);font-size:0.88rem;">
        Zaloguj się (przez Discord lub e-mail), aby widzieć graczy online, aktywne pokoje i wysyłać zaproszenia.
      </p>
    `;
    return;
  }

  const players = Object.values(lobbyOnlineMap);
  const invitableGames = getInvitableGamesList();
  const gameOptionsHtml = invitableGames.map(g =>
    `<option value="${escapeHtmlHub(g.id)}">${escapeHtmlHub(g.title)}</option>`
  ).join('');

  const cardsHtml = players.length
    ? players.map(p => {
        const isMe = p.userId === currentUserId;
        const hasRoom = Boolean(p.roomCode && p.gameTitle);
        const phaseLabel = p.roomIsFull
          ? 'Pełny'
          : (p.roomPhase === 'playing' ? 'W trakcie gry' : 'W lobby');

        const canJoin = !isMe && !p.roomIsFull && p.roomPhase !== 'playing';
        const roomBadgeHtml = hasRoom ? `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;border-radius:8px;background:rgba(52,211,153,0.12);border:1px solid rgba(52,211,153,0.35);font-size:0.8rem;">
            <span style="color:#34d399;font-weight:700;">
              🎮 ${escapeHtmlHub(p.gameTitle)}: ${escapeHtmlHub(p.roomCode)} <small style="opacity:0.8;">(${phaseLabel})</small>
            </span>
            ${canJoin ? `<button type="button" class="btn-invite-send" onclick="joinPlayerActiveRoom('${escapeHtmlHub(p.userId)}')">Dołącz</button>` : ''}
          </div>
        ` : '';

        return `
          <div class="lobby-player-card">
            <div class="lobby-player-top">
              <span class="lobby-player-name">
                <span class="dot-live"></span>
                ${escapeHtmlHub(p.nick)} ${isMe ? '(Ty)' : ''}
              </span>
              <span class="lobby-player-status">${escapeHtmlHub(p.status || 'W hubie')}</span>
            </div>
            ${roomBadgeHtml}
            ${isMe ? '' : `
              <div class="lobby-invite-row">
                <select id="inv-game-${escapeHtmlHub(p.userId)}">${gameOptionsHtml}</select>
                <button type="button" class="btn-invite-send" onclick="sendGameInvite('${escapeHtmlHub(p.userId)}')">Zaproś</button>
              </div>
            `}
          </div>
        `;
      }).join('')
    : '<p style="margin:0;color:var(--text-secondary);font-size:0.86rem;">Brak innych zalogowanych graczy w tej chwili.</p>';

  drawer.innerHTML = `
    <div class="lobby-drawer-head">
      <h3>👥 Lobby graczy online (${players.length})</h3>
      <button type="button" class="btn-ghost" onclick="toggleLobbyDrawer(false)">✕ Zamknij</button>
    </div>
    <div class="lobby-players-grid">${cardsHtml}</div>
  `;
}

window.sendGameInvite = async function(targetUserId) {
  if (!lobbyChannel || !isLoggedIn || !currentUserId) return;
  const selectEl = document.getElementById(`inv-game-${targetUserId}`);
  const gameId = selectEl ? selectEl.value : '';
  const invitableGames = getInvitableGamesList();
  const gameObj = invitableGames.find(g => g.id === gameId) || invitableGames[0];
  if (!gameObj) return;

  await lobbyChannel.send({
    type: 'broadcast',
    event: 'game_invite',
    payload: {
      fromUserId: currentUserId,
      fromNick: window.currentPlayerNick || 'Gracz',
      toUserId: targetUserId,
      gameId: gameObj.id,
      gameTitle: gameObj.title,
      gameUrl: gameObj.url,
      roomCode: currentActiveRoomCode || ''
    }
  });

  if (currentActiveGameUrl !== gameObj.url) {
    launchGame(gameObj.title, gameObj.url, 'sidebar', false, gameObj.id);
  }

  showHubToast(`Wysłano zaproszenie do gry <strong>${escapeHtmlHub(gameObj.title)}</strong>!`);
};

function showHubToast(htmlMessage, durationMs = 5000) {
  let stack = document.getElementById('invite-toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'invite-toast-stack';
    stack.className = 'invite-toast-stack';
    document.body.appendChild(stack);
  }

  const toast = document.createElement('div');
  toast.className = 'invite-toast';
  toast.innerHTML = `<div>${htmlMessage}</div>`;
  stack.appendChild(toast);
  setTimeout(() => { toast.remove(); }, durationMs);
}

function showIncomingInviteToast(invite) {
  let stack = document.getElementById('invite-toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'invite-toast-stack';
    stack.className = 'invite-toast-stack';
    document.body.appendChild(stack);
  }

  const toast = document.createElement('div');
  toast.className = 'invite-toast';
  const roomLine = invite.roomCode ? `<br/>Kod pokoju: <strong>${escapeHtmlHub(invite.roomCode)}</strong>` : '';
  toast.innerHTML = `
    <div>
      🎮 <strong>${escapeHtmlHub(invite.fromNick)}</strong> zaprasza Cię do gry <strong>${escapeHtmlHub(invite.gameTitle)}</strong>!${roomLine}
    </div>
    <div class="invite-toast-actions">
      <button type="button" class="btn-invite-send" id="btn-accept-inv">Dołącz teraz</button>
      <button type="button" class="btn-ghost" id="btn-dismiss-inv">Odrzuć</button>
    </div>
  `;

  toast.querySelector('#btn-accept-inv').addEventListener('click', async () => {
    if (invite.roomCode && navigator.clipboard) {
      try { await navigator.clipboard.writeText(invite.roomCode); } catch (_) {}
    }
    pendingJoinRoomCode = invite.roomCode || '';
    launchGame(invite.gameTitle, invite.gameUrl, 'sidebar', false, invite.gameId || '');
    toast.remove();
  });

  toast.querySelector('#btn-dismiss-inv').addEventListener('click', () => toast.remove());
  stack.appendChild(toast);

  setTimeout(() => { toast.remove(); }, 25000);
}

// =========================================================
// EASTER EGG: BAŁWANEK I TRYB ZIMOWY (KLIKNIĘCIE + CLI)
// =========================================================
let festiveWinterActive = false;
let snowCanvasEl = null;
let snowCtx = null;
let snowFlakes = [];
let snowRafId = null;

function ensureSnowCanvas() {
  if (snowCanvasEl) return;
  snowCanvasEl = document.createElement('canvas');
  snowCanvasEl.id = 'snow-canvas';
  document.body.appendChild(snowCanvasEl);
  snowCtx = snowCanvasEl.getContext('2d');

  const resize = () => {
    if (!snowCanvasEl) return;
    snowCanvasEl.width = window.innerWidth;
    snowCanvasEl.height = window.innerHeight;
  };
  resize();
  window.addEventListener('resize', resize);

  snowFlakes = Array.from({ length: 75 }, () => ({
    x: Math.random() * window.innerWidth,
    y: Math.random() * window.innerHeight,
    r: Math.random() * 2.6 + 1.2,
    vy: Math.random() * 1.1 + 0.6,
    drift: Math.random() * 1.4 - 0.7,
    phase: Math.random() * Math.PI * 2
  }));
}

function renderSnowStep() {
  if (!festiveWinterActive || !snowCtx || !snowCanvasEl) return;
  snowCtx.clearRect(0, 0, snowCanvasEl.width, snowCanvasEl.height);

  const isLight = document.body.getAttribute('data-theme') === 'light';
  snowCtx.fillStyle = isLight ? 'rgba(2, 132, 199, 0.45)' : 'rgba(248, 250, 252, 0.85)';

  for (const f of snowFlakes) {
    f.phase += 0.02;
    f.y += f.vy;
    f.x += f.drift + Math.sin(f.phase) * 0.45;

    if (f.y > snowCanvasEl.height + 10) {
      f.y = -10;
      f.x = Math.random() * snowCanvasEl.width;
    }
    if (f.x < -10) f.x = snowCanvasEl.width + 10;
    if (f.x > snowCanvasEl.width + 10) f.x = -10;

    snowCtx.beginPath();
    snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    snowCtx.fill();
  }

  snowRafId = requestAnimationFrame(renderSnowStep);
}

window.toggleFestiveWinter = function(forceState) {
  festiveWinterActive = typeof forceState === 'boolean' ? forceState : !festiveWinterActive;
  document.body.classList.toggle('festive-winter', festiveWinterActive);

  const eggBtn = document.getElementById('snowman-easter-egg');
  if (eggBtn) {
    eggBtn.classList.toggle('active', festiveWinterActive);
  }

  if (festiveWinterActive) {
    ensureSnowCanvas();
    if (snowRafId) cancelAnimationFrame(snowRafId);
    renderSnowStep();
  } else if (snowRafId) {
    cancelAnimationFrame(snowRafId);
    snowRafId = null;
  }
  return festiveWinterActive;
};
