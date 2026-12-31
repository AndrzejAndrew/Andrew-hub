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

let hubViewMode = localStorage.getItem('andrew_hub_view_mode') || 'bento';
let deckSearchQuery = '';
let recentGameIds = [];

// Pamięć podręczna zapisanych sesji gier
let savedSessionsMap = {};
const dirtyCloudSaves = new Set();
let cloudFlushTimer = null;
let autoSaveIntervalId = null;
let lastSerializedSnapshot = '';

const LOCAL_FAVS_KEY = 'andrew_hub_guest_favs';
const LOCAL_ORDER_KEY = 'andrew_hub_guest_order';
const LOCAL_RECENT_KEY = 'andrew_hub_recent_games';
const LOCAL_SAVE_PREFIX = 'andrew_hub_save_';
const CLEANUP_TS_KEY = 'andrew_hub_last_cleanup_ts';

const SAVEABLE_GAMES = new Set([
  'solitaire', 'rummy', 'tysiac', 'hearts', 'blackjack', 'hanza',
  'checkers', 'maze', 'snake', 'breaker', 'space_impact',
  'tetris', 'highway', 'stratego', 'bowman', 'archery', 'speedway', 'factory', 'minigolf'
]);

// =========================================================
// STYL DODATKOWY (PRZYCISK ZAPISU, WIDOK IKON, TAG-GOLD)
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
    .app-layout.fullscreen-mode {
  grid-template-columns: 1fr !important;
}
.app-layout.fullscreen-mode .main-area {
  padding: 0 !important;
}
.floating-return-btn {
  background: rgba(11, 17, 30, 0.92) !important;
  border-color: rgba(56, 189, 248, 0.55) !important;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.65) !important;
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

    /* FIZYCZNY PRZYCISK ZAPISU STANU GRY W PASKU RUNNERA */
    .hub-save-wrap {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .btn-hub-save {
      padding: 7px 13px;
      border-radius: 8px;
      border: 1px solid rgba(251, 191, 36, 0.55);
      background: linear-gradient(180deg, rgba(251, 191, 36, 0.24), rgba(251, 191, 36, 0.1));
      color: #fbbf24;
      font-size: 0.83rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s ease;
      white-space: nowrap;
    }
    .btn-hub-save:hover {
      background: rgba(251, 191, 36, 0.34);
      border-color: #fbbf24;
      transform: translateY(-1px);
    }
    .btn-hub-save.just-saved {
      border-color: #34d399;
      background: rgba(52, 211, 153, 0.25);
      color: #34d399;
    }
    .hub-autosave-status {
      font-size: 0.74rem;
      color: #94a3b8;
      padding: 4px 8px;
      border-radius: 6px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.08);
      white-space: nowrap;
    }
    .hub-autosave-status.ok {
      color: #34d399;
      border-color: rgba(52, 211, 153, 0.3);
    }

    /* WIDOK IKON (ARCADE DECK) */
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
      border: 1px solid rgba(52, 211, 153, 0.4);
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
    .resume-info { min-width: 0; flex: 1; }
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
    .lp-tile.has-save { border-color: rgba(52, 211, 153, 0.6); }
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
    .lp-fav-btn.is-fav, .lp-fav-btn:hover { color: #fbbf24; }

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
    body[data-theme="terminal"] .deck-search,
    body[data-theme="terminal"] .btn-hub-save,
    body[data-theme="terminal"] .hub-autosave-status {
      background: #040a04 !important;
      border: 1px solid #00ff66 !important;
      color: #00ff66 !important;
    }
  `;
  document.head.appendChild(st);
}

// =========================================================
// MOSTEK SKÓREK DO IFRAME
// =========================================================
const IFRAME_THEME_BRIDGE_CSS = `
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
  } catch (_) {}
}

// =========================================================
// SYSTEM ZAPISU STANU GIER (AUTO-ZAPIS JAK W EVOLVE + PRZYCISK FIZYCZNY)
// =========================================================
function normalizeGameId(rawId, fallbackUrl = '') {
  const m = String(fallbackUrl || '').match(/games\/([^/]+)\//i);
  if (m && m[1]) {
    const folder = m[1].toLowerCase();
    if (folder === 'paper_soccer') return 'papersoccer';
    if (folder === 'tic_tac_toe') return 'tictactoe';
    return folder;
  }
  const s = String(rawId || '').trim().toLowerCase();
  if (s === 'kółko i krzyżyk') return 'tictactoe';
  return s;
}

function loadLocalSavedSessions() {
  try {
    recentGameIds = JSON.parse(localStorage.getItem(LOCAL_RECENT_KEY) || '[]');
    if (!Array.isArray(recentGameIds)) recentGameIds = [];
  } catch (_) {
    recentGameIds = [];
  }

  const now = Date.now();
  const maxAgeMs = 30 * 24 * 3600 * 1000;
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

function updateSaveIndicatorUi(text, isHighlight = false) {
  const statusEl = document.getElementById('hub-autosave-status');
  const saveBtn = document.getElementById('btn-hub-manual-save');
  if (statusEl && text) {
    statusEl.textContent = text;
    statusEl.classList.add('ok');
  }
  if (saveBtn && isHighlight) {
    const prev = saveBtn.textContent;
    saveBtn.classList.add('just-saved');
    saveBtn.textContent = '✓ Zapisano!';
    setTimeout(() => {
      saveBtn.classList.remove('just-saved');
      saveBtn.textContent = prev.includes('Zapisano') ? '💾 Zapisz grę' : prev;
    }, 1500);
  }
}

window.saveHubSession = function(gameId, summary, stateObj, options = {}) {
  const gid = normalizeGameId(gameId);
  if (!gid || !stateObj) return false;

  const serialized = JSON.stringify(stateObj);
  if (!options.force && serialized === lastSerializedSnapshot) {
    return false;
  }
  lastSerializedSnapshot = serialized;

  const entry = {
    gameId: gid,
    summary: String(summary || 'Zapisana rozgrywka').slice(0, 80),
    state: JSON.parse(serialized),
    updatedAt: Date.now()
  };

  savedSessionsMap[gid] = entry;
  try {
    localStorage.setItem(LOCAL_SAVE_PREFIX + gid, JSON.stringify(entry));
  } catch (e) {
    console.warn('Brak miejsca w localStorage:', e);
  }

  const timeStr = new Date(entry.updatedAt).toLocaleTimeString('pl-PL', {
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
  updateSaveIndicatorUi(`Auto-zapis: ${timeStr}`, Boolean(options.manual));

  dirtyCloudSaves.add(gid);
  if (options.flushNow) {
    flushDirtySavesToSupabase();
  } else {
    scheduleCloudSavesFlush(35000);
  }
  return true;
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
  lastSerializedSnapshot = '';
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

function scheduleCloudSavesFlush(delayMs = 35000) {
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
    const { error } = await window.dbClient
      .from('game_saves')
      .upsert(rows, { onConflict: 'user_id,game_id' });
    if (error) console.warn('Błąd zapisu game_saves w Supabase:', error.message);
  } catch (err) {
    console.warn('Wyjątek synchronizacji zapisu:', err);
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
    renderGamesGrid();
  } catch (_) {}
}

async function maybeRunPeriodicSupabaseCleanup() {
  if (!isLoggedIn || !window.dbClient) return;
  const last = Number(localStorage.getItem(CLEANUP_TS_KEY) || 0);
  if (Date.now() - last < 12 * 3600 * 1000) return;
  localStorage.setItem(CLEANUP_TS_KEY, String(Date.now()));
  try {
    await window.dbClient.rpc('cleanup_stale_hub_sessions');
  } catch (_) {}
}

// =========================================================
// AGENT WEWNĄTRZ IFRAME: ODCZYT I ZAPIS ZMIENNYCH `let`
// =========================================================
function installIframeStateBridge() {
  if (!gameIframe || !currentActiveGameId || !SAVEABLE_GAMES.has(currentActiveGameId)) return;
  try {
    const win = gameIframe.contentWindow;
    const doc = gameIframe.contentDocument;
    if (!win || !doc || gameIframe.src === 'about:blank') return;

    if (!win.__hubBridge) win.eval(`
      window.__hubBridge = {
        read: function(gid) {
          if (gid === 'solitaire') {
            if (typeof G === 'undefined' || !G) return null;
            return {
              finished: !!G.won,
              active: !G.won && (G.moves > 0 || (typeof timerSec !== 'undefined' && timerSec > 2)),
              summary: ({ klondike: 'Klondike', spider: 'Pająk', freecell: 'FreeCell', tripeaks: 'TriPeaks' }[mode] || 'Pasjans') + ' • ' + G.moves + ' ruchów',
              payload: { mode, klondikeDraw, klondikeScoring, spiderSuits, timerSec: typeof timerSec !== 'undefined' ? timerSec : 0, G }
            };
          }
          if (gid === 'rummy' || gid === 'tysiac' || gid === 'hearts') {
            if (typeof G === 'undefined' || !G) return null;
            if (typeof matchMode !== 'undefined' && matchMode !== 'bot') return null;
            var ended = G.phase === 'match_end';
            var myPts = (G.players && G.players[0]) ? G.players[0].score : 0;
            return {
              finished: ended,
              active: !ended,
              summary: 'Rozdanie #' + (G.roundNo || 1) + ' • Wynik: ' + myPts + ' pkt',
              payload: { matchMode: 'bot', G: G }
            };
          }
          if (gid === 'blackjack') {
            if (typeof bank === 'undefined') return null;
            return {
              finished: false,
              active: games > 0 || bank !== 1000,
              summary: 'Bank: ' + bank + ' • Wygrane: ' + wins + '/' + games,
              payload: { bank, bet, wins, games, dealer, hands, activeHand, phase, insuranceBet }
            };
          }
          if (gid === 'hanza') {
            if (typeof state === 'undefined' || !state) return null;
            return {
              finished: !!state.finished,
              active: !state.finished && state.turn >= 1,
              summary: 'Tura ' + state.turn + ' • Skarbiec: ' + state.gold + ' ℳ (' + gameMode + ')',
              payload: { gameMode, state }
            };
          }
          if (gid === 'checkers') {
            if (typeof mode === 'undefined' || mode !== 'bot' || typeof board === 'undefined' || !board || !board.length) return null;
            return {
              finished: status === 'finished',
              active: status === 'playing' && movesHistory.length > 0,
              summary: (variant === 'polish' ? '10×10' : '8×8') + ' • Ruchów: ' + movesHistory.length + ' • ' + myScore + ':' + oppScore,
              payload: {
                variant, mandatoryCapture, majorityCapture, flipBoard, mySide, botLevel,
                board, turn, forcedPiece, movesHistory, status, winner, winReason, myScore, oppScore, lastMoveHighlight
              }
            };
          }
          if (gid === 'maze') {
            if (typeof grid === 'undefined' || !grid || !grid.length) return null;
            var visionEl = document.getElementById('vision-select');
            return {
              finished: !running && (timeLeft <= 0 || scoreSaved),
              active: running || (score > 0 && !scoreSaved),
              summary: 'Sektor ' + sector + ' • ' + score + ' pkt • ' + timeLeft + 's',
              payload: {
                grid, explored, player, exitPos, cores, terminalPos, gatePos, gateOpen,
                drones, sector, score, empCharges, timeLeft,
                visionVal: visionEl ? visionEl.value : 'radar'
              }
            };
          }
          if (gid === 'snake') {
            if (typeof snake === 'undefined' || !snake || !snake.length) return null;
            var spdEl = document.getElementById('speed-select');
            var wallEl = document.getElementById('walls-select');
            return {
              finished: !isRunning && scoreSubmitted,
              active: isRunning,
              summary: 'Wynik: ' + score + ' • Długość: ' + snake.length,
              payload: {
                snake, dir, nextDir, food, score,
                speedVal: spdEl ? spdEl.value : '95',
                wallsVal: wallEl ? wallEl.value : 'solid'
              }
            };
          }
          if (gid === 'breaker') {
            if (typeof balls === 'undefined' || !balls || typeof bricks === 'undefined' || !bricks) return null;
            var diffEl = document.getElementById('diff-select');
            return {
              finished: !running && lives <= 0,
              active: running && (score > 0 || wave > 1 || lives < 3 || bricks.length > 0),
              summary: 'Fala ' + wave + ' • ' + score + ' pkt • Piłki: ' + lives,
              payload: {
                score, wave, lives, streak, paddle, balls, bricks, powerups, bumper,
                diffVal: diffEl ? diffEl.value : 'standard'
              }
            };
          }
          if (gid === 'space_impact') {
            if (typeof ship === 'undefined' || !ship) return null;
            return {
              finished: !running && lives <= 0,
              active: running && (score > 0 || round > 1 || roundKills > 0 || lives < 3),
              summary: 'Runda ' + round + ' • ' + score + ' pkt • Życia: ' + lives,
              payload: {
                score, round, roundKills, lives, bossActive, ship, bullets, enemyBullets, enemies, powerups, fireCooldown, spawnTimer
              }
            };
          }
          return null;
        },
        restore: function(gid, data) {
          if (!data) return false;
          if (gid === 'solitaire' && data.G) {
            mode = data.mode || 'klondike';
            if (data.klondikeDraw) klondikeDraw = data.klondikeDraw;
            if (data.klondikeScoring) klondikeScoring = data.klondikeScoring;
            if (data.spiderSuits) spiderSuits = data.spiderSuits;
            if (typeof timerSec !== 'undefined') timerSec = data.timerSec || 0;
            G = JSON.parse(JSON.stringify(data.G));
            if (typeof historyStack !== 'undefined') historyStack = [];
            if (typeof selection !== 'undefined') selection = null;
            ['klondike', 'spider', 'freecell', 'tripeaks'].forEach(function(m) {
              var el = document.getElementById('m-' + m);
              if (el) el.classList.toggle('active', m === mode);
            });
            if (typeof renderVariantControls === 'function') renderVariantControls();
            if (typeof updateBestLabel === 'function') updateBestLabel();
            if (typeof setMsg === 'function') setMsg('💾 Wznowiono zapisaną sesję Pasjansa! (Kliknij „Nowe rozdanie”, aby zacząć od zera).');
            if (typeof render === 'function') render();
            return true;
          }
          if ((gid === 'rummy' || gid === 'tysiac' || gid === 'hearts') && data.G) {
            matchMode = 'bot';
            isHost = true;
            mySeat = 0;
            G = JSON.parse(JSON.stringify(data.G));
            if (typeof closeSummaryModal === 'function') closeSummaryModal();
            if (typeof switchView === 'function') switchView('view-game');
            if (typeof render === 'function') render();
            if (typeof scheduleHostActions === 'function') scheduleHostActions();
            if (typeof scheduleHostBot === 'function') scheduleHostBot();
            return true;
          }
          if (gid === 'blackjack' && typeof data.bank === 'number') {
            bank = data.bank;
            bet = data.bet || 50;
            wins = data.wins || 0;
            games = data.games || 0;
            dealer = data.dealer || [];
            hands = data.hands || [];
            activeHand = data.activeHand || 0;
            phase = data.phase || 'bet';
            insuranceBet = data.insuranceBet || 0;
            if (typeof setMsg === 'function') setMsg('💾 Wznowiono zapisany bank Blackjacka (' + bank + ').');
            if (typeof render === 'function') render();
            return true;
          }
          if (gid === 'hanza' && data.state) {
            gameMode = data.gameMode || data.state.mode || 'free';
            state = JSON.parse(JSON.stringify(data.state));
            if (typeof updateModeButtons === 'function') updateModeButtons();
            if (typeof render === 'function') render();
            return true;
          }
          if (gid === 'checkers' && data.board) {
            if (typeof botTimer !== 'undefined') clearTimeout(botTimer);
            mode = 'bot';
            variant = data.variant || 'polish';
            mandatoryCapture = data.mandatoryCapture !== undefined ? data.mandatoryCapture : true;
            majorityCapture = data.majorityCapture !== undefined ? data.majorityCapture : true;
            flipBoard = !!data.flipBoard;
            mySide = data.mySide || 'W';
            botLevel = data.botLevel || 2;
            board = JSON.parse(JSON.stringify(data.board));
            turn = data.turn || 'W';
            forcedPiece = data.forcedPiece ? JSON.parse(JSON.stringify(data.forcedPiece)) : null;
            selected = forcedPiece ? { r: forcedPiece.r, c: forcedPiece.c } : null;
            movesHistory = Array.isArray(data.movesHistory) ? data.movesHistory.slice() : [];
            status = data.status || 'playing';
            winner = data.winner || null;
            winReason = data.winReason || null;
            myScore = data.myScore || 0;
            oppScore = data.oppScore || 0;
            lastMoveHighlight = data.lastMoveHighlight ? JSON.parse(JSON.stringify(data.lastMoveHighlight)) : null;
            isAnimatingMove = false;
            scoreCounted = false;
            scoreSaved = false;
            if (typeof applyBoardTheme === 'function') applyBoardTheme();
            if (typeof switchView === 'function') switchView('view-game');
            if (typeof refreshLegalMoves === 'function') refreshLegalMoves();
            if (typeof updateHud === 'function') updateHud();
            if (typeof renderBoard === 'function') renderBoard();
            if (status === 'playing' && turn !== mySide && typeof runBotMove === 'function') {
              botTimer = setTimeout(runBotMove, 450);
            }
            return true;
          }
          if (gid === 'maze' && data.grid) {
            if (typeof tickTimer !== 'undefined' && tickTimer) clearInterval(tickTimer);
            if (typeof animId !== 'undefined' && animId) cancelAnimationFrame(animId);
            grid = JSON.parse(JSON.stringify(data.grid));
            explored = JSON.parse(JSON.stringify(data.explored));
            player = JSON.parse(JSON.stringify(data.player));
            exitPos = JSON.parse(JSON.stringify(data.exitPos));
            cores = JSON.parse(JSON.stringify(data.cores));
            terminalPos = data.terminalPos ? JSON.parse(JSON.stringify(data.terminalPos)) : null;
            gatePos = data.gatePos ? JSON.parse(JSON.stringify(data.gatePos)) : null;
            gateOpen = !!data.gateOpen;
            drones = JSON.parse(JSON.stringify(data.drones || []));
            sector = data.sector || 1;
            score = data.score || 0;
            empCharges = data.empCharges !== undefined ? data.empCharges : 2;
            timeLeft = data.timeLeft || 60;
            scoreSaved = false;
            running = true;
            empWave = 0;
            var visionEl = document.getElementById('vision-select');
            if (visionEl && data.visionVal) visionEl.value = data.visionVal;
            var ov = document.getElementById('overlay');
            if (ov) ov.classList.add('hidden');
            if (typeof updateHud === 'function') updateHud();
            var stepCounter = 0;
            tickTimer = setInterval(function() {
              if (!running) return;
              stepCounter++;
              if (stepCounter % 2 === 0) {
                timeLeft--;
                if (timeLeft <= 0) {
                  timeLeft = 0;
                  if (typeof updateHud === 'function') updateHud();
                  if (typeof finishGame === 'function') finishGame('Koniec czasu!', 'Zebrano ' + score + ' pkt w ' + sector + ' sektorach.');
                  return;
                }
              }
              if (typeof moveDrones === 'function') moveDrones();
              if (typeof updateHud === 'function') updateHud();
            }, 500);
            if (typeof renderLoop === 'function') renderLoop();
            return true;
          }
          if (gid === 'snake' && Array.isArray(data.snake) && data.snake.length) {
            if (typeof gameLoop !== 'undefined' && gameLoop) clearInterval(gameLoop);
            snake = JSON.parse(JSON.stringify(data.snake));
            dir = JSON.parse(JSON.stringify(data.dir || { x: 1, y: 0 }));
            nextDir = JSON.parse(JSON.stringify(data.nextDir || dir));
            food = JSON.parse(JSON.stringify(data.food || { x: 14, y: 10, bonus: false }));
            score = data.score || 0;
            isRunning = true;
            isPaused = true;
            scoreSubmitted = false;
            var spdEl = document.getElementById('speed-select');
            var wallEl = document.getElementById('walls-select');
            if (spdEl && data.speedVal) spdEl.value = data.speedVal;
            if (wallEl && data.wallsVal) wallEl.value = data.wallsVal;
            var scEl = document.getElementById('score-val');
            var lenEl = document.getElementById('length-val');
            var pBtn = document.getElementById('btn-pause');
            if (scEl) scEl.textContent = String(score);
            if (lenEl) lenEl.textContent = String(snake.length);
            if (pBtn) pBtn.textContent = '▶ Wznów';
            var ovT = document.getElementById('overlay-title');
            var ovD = document.getElementById('overlay-desc');
            var ov = document.getElementById('overlay');
            if (ovT) ovT.textContent = '💾 Zapis wczytany (Pauza)';
            if (ovD) ovD.textContent = 'Naciśnij Spację lub „▶ Wznów”, aby kontynuować od ' + score + ' pkt.';
            if (ov) ov.classList.remove('hidden');
            var tickMs = Number(data.speedVal) || 95;
            gameLoop = setInterval(step, tickMs);
            if (typeof draw === 'function') draw();
            return true;
          }
          if (gid === 'breaker' && Array.isArray(data.bricks)) {
            if (typeof animId !== 'undefined' && animId) cancelAnimationFrame(animId);
            score = data.score || 0;
            wave = data.wave || 1;
            lives = data.lives !== undefined ? data.lives : 3;
            streak = data.streak || 0;
            paddle = JSON.parse(JSON.stringify(data.paddle));
            balls = JSON.parse(JSON.stringify(data.balls || []));
            bricks = JSON.parse(JSON.stringify(data.bricks));
            powerups = JSON.parse(JSON.stringify(data.powerups || []));
            bumper = data.bumper ? JSON.parse(JSON.stringify(data.bumper)) : null;
            particles = [];
            scoreSaved = false;
            running = true;
            paused = true;
            var diffEl = document.getElementById('diff-select');
            if (diffEl && data.diffVal) diffEl.value = data.diffVal;
            var pBtn = document.getElementById('btn-pause');
            if (pBtn) pBtn.textContent = '▶ Wznów';
            if (typeof canvas !== 'undefined' && canvas) canvas.classList.add('unlocked-cursor');
            var ovT = document.getElementById('overlay-title');
            var ovD = document.getElementById('overlay-desc');
            var ov = document.getElementById('overlay');
            if (ovT) ovT.textContent = '💾 Zapis wczytany (Pauza)';
            if (ovD) ovD.textContent = 'Fala ' + wave + ' • ' + score + ' pkt. Naciśnij P lub „▶ Wznów”, aby grać dalej.';
            if (ov) ov.classList.remove('hidden');
            if (typeof updateHud === 'function') updateHud();
            if (typeof draw === 'function') draw();
            return true;
          }
          if (gid === 'space_impact' && data.ship) {
            if (typeof animId !== 'undefined' && animId) cancelAnimationFrame(animId);
            score = data.score || 0;
            round = data.round || 1;
            roundKills = data.roundKills || 0;
            lives = data.lives !== undefined ? data.lives : 3;
            bossActive = !!data.bossActive;
            ship = JSON.parse(JSON.stringify(data.ship));
            bullets = JSON.parse(JSON.stringify(data.bullets || []));
            enemyBullets = JSON.parse(JSON.stringify(data.enemyBullets || []));
            enemies = JSON.parse(JSON.stringify(data.enemies || []));
            powerups = JSON.parse(JSON.stringify(data.powerups || []));
            fireCooldown = data.fireCooldown || 0;
            spawnTimer = data.spawnTimer !== undefined ? data.spawnTimer : 25;
            particles = [];
            scoreSaved = false;
            running = true;
            paused = true;
            var pBtn = document.getElementById('btn-pause');
            if (pBtn) pBtn.textContent = '▶ Wznów';
            var ovT = document.getElementById('overlay-title');
            var ovD = document.getElementById('overlay-desc');
            var ov = document.getElementById('overlay');
            if (ovT) ovT.textContent = '💾 Zapis wczytany (Pauza)';
            if (ovD) ovD.textContent = 'Runda ' + round + ' • ' + score + ' pkt. Naciśnij P lub „▶ Wznów”, aby wrócić do misji.';
            if (ov) ov.classList.remove('hidden');
            if (typeof updateHud === 'function') updateHud();
            if (typeof draw === 'function') draw();
            return true;
          }
          return false;
        }
      };
    `);

    if (['rummy', 'tysiac', 'hearts', 'checkers', 'stratego'].includes(currentActiveGameId) && typeof win.leaveToMenu === 'function' && !win.__hubWrappedLeave) {
      const origLeave = win.leaveToMenu;
      win.leaveToMenu = function(...args) {
        captureIframeGameState({ force: true, flushNow: true });
        const res = origLeave.apply(this, args);
        setTimeout(() => injectCardGameResumeBanner(), 60);
        return res;
      };
      win.__hubWrappedLeave = true;
    }

    if (['solitaire', 'snake'].includes(currentActiveGameId) && typeof win.startNewGame === 'function' && !win.__hubWrappedNew) {
      const origNew = win.startNewGame;
      const gidSnap = currentActiveGameId;
      win.startNewGame = function(...args) {
        window.clearHubSession(gidSnap);
        updateSaveIndicatorUi('Nowa gra');
        return origNew.apply(this, args);
      };
      win.__hubWrappedNew = true;
    }
    if (['maze', 'breaker', 'space_impact', 'tetris', 'highway'].includes(currentActiveGameId) && typeof win.startGame === 'function' && !win.__hubWrappedStart) {
      const origStart = win.startGame;
      const gidSnap = currentActiveGameId;
      win.startGame = function(...args) {
        window.clearHubSession(gidSnap);
        updateSaveIndicatorUi('Nowa gra');
        return origStart.apply(this, args);
      };
      win.__hubWrappedStart = true;
    }

    doc.addEventListener('click', () => {
      setTimeout(() => captureIframeGameState({ force: false, flushNow: false }), 350);
    });
  } catch (err) {
    console.warn('Nie udało się zainstalować mostka zapisu w iframe:', err);
  }
}

function captureIframeGameState(options = {}) {
  if (!gameIframe || !currentActiveGameId || !SAVEABLE_GAMES.has(currentActiveGameId)) return false;
  try {
    const win = gameIframe.contentWindow;
    if (!win || !win.__hubBridge) return false;

    const info = win.__hubBridge.read(currentActiveGameId);
    if (!info) return false;

    if (info.finished) {
      window.clearHubSession(currentActiveGameId);
      updateSaveIndicatorUi('Partia ukończona');
      return false;
    }

    if (info.active || options.manual) {
      return window.saveHubSession(currentActiveGameId, info.summary, info.payload, options);
    }
  } catch (_) {}
  return false;
}

function injectCardGameResumeBanner() {
  if (!gameIframe || !['rummy', 'tysiac', 'hearts', 'checkers', 'stratego', 'bowman'].includes(currentActiveGameId)) return;
  const saved = window.loadHubSession(currentActiveGameId);
  if (!saved || !saved.state || (!saved.state.G && !saved.state.board)) return;

  try {
    const win = gameIframe.contentWindow;
    const doc = gameIframe.contentDocument;
    if (!win || !doc) return;

    const oldBox = doc.getElementById('hub-resume-box');
    oldBox?.remove();

    const firstPanel = doc.querySelector('#view-menu .grid-2 .panel') || doc.querySelector('#view-menu .panel');
    if (!firstPanel) return;

    const box = doc.createElement('div');
    box.id = 'hub-resume-box';
    box.style.cssText = 'margin-bottom:14px;padding:12px;border-radius:12px;background:rgba(251,191,36,0.13);border:1px solid rgba(251,191,36,0.55);';
    box.innerHTML = `
      <div style="font-size:0.8rem;color:#fde68a;margin-bottom:8px;font-weight:700;">
        💾 Masz niedokończony mecz z botem: ${escapeHtmlHub(saved.summary)}
      </div>
      <div style="display:flex;gap:8px;">
        <button type="button" id="hub-btn-do-resume" class="btn gold full" style="flex:1;background:rgba(251,191,36,0.2);border-color:rgba(251,191,36,0.55);color:#fbbf24;font-weight:700;">▶ Wznów zapisany mecz</button>
        <button type="button" id="hub-btn-del-resume" class="btn warn" style="background:rgba(251,113,133,0.16);border-color:rgba(251,113,133,0.45);color:#fecdd3;" title="Usuń ten zapis">🗑️</button>
      </div>
    `;

    const primaryBtn = firstPanel.querySelector('button.full, button.btn-primary');
    if (primaryBtn) {
      primaryBtn.insertAdjacentElement('beforebegin', box);
    } else {
      firstPanel.appendChild(box);
    }

    box.querySelector('#hub-btn-do-resume').addEventListener('click', () => {
      win.__hubBridge?.restore(currentActiveGameId, saved.state);
      showHubToast(`Wznowiono zapisany mecz (${escapeHtmlHub(saved.summary)}).`, 3200);
    });

    box.querySelector('#hub-btn-del-resume').addEventListener('click', () => {
      window.clearHubSession(currentActiveGameId);
      box.remove();
      updateSaveIndicatorUi('Usunięto zapis');
    });
  } catch (_) {}
}

function tryRestoreIframeGameStateOnLoad() {
  if (!gameIframe || !currentActiveGameId || pendingJoinRoomCode) return;
  const saved = window.loadHubSession(currentActiveGameId);
  if (!saved || !saved.state) return;

  try {
    const win = gameIframe.contentWindow;
    if (!win || !win.__hubBridge) return;

    if (['solitaire', 'blackjack', 'hanza', 'maze', 'snake', 'breaker', 'space_impact', 'tetris', 'highway', 'archery', 'speedway', 'factory'].includes(currentActiveGameId)) {
      const ok = win.__hubBridge.restore(currentActiveGameId, saved.state);
      if (ok) {
        const timeStr = new Date(saved.updatedAt || Date.now()).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
        updateSaveIndicatorUi(`Wczytano zapis (${timeStr})`);
      }
      return;
    }

    if (['rummy', 'tysiac', 'hearts', 'checkers', 'stratego', 'bowman'].includes(currentActiveGameId)) {
      injectCardGameResumeBanner();
      updateSaveIndicatorUi(`Dostępny zapis: ${saved.summary}`);
    }
  } catch (_) {}
}

function startContinuousAutoSaveLoop() {
  stopContinuousAutoSaveLoop();
  if (!SAVEABLE_GAMES.has(currentActiveGameId)) return;
  autoSaveIntervalId = setInterval(() => {
    captureIframeGameState({ force: false, flushNow: false });
  }, 4000);
}

function stopContinuousAutoSaveLoop() {
  if (autoSaveIntervalId) {
    clearInterval(autoSaveIntervalId);
    autoSaveIntervalId = null;
  }
}

window.manualSaveCurrentGame = async function() {
  if (!currentActiveGameId || !SAVEABLE_GAMES.has(currentActiveGameId)) return;
  const saved = captureIframeGameState({ force: true, manual: true, flushNow: true });
  if (saved) {
    const entry = savedSessionsMap[currentActiveGameId];
    showHubToast(
      `💾 Stan gry <strong>${escapeHtmlHub(currentActiveGameTitle)}</strong> zapisany (${escapeHtmlHub(entry?.summary || '')})${isLoggedIn ? ' i wysłany na Twoje konto!' : ' w przeglądarce!'}`,
      3500
    );
  } else {
    showHubToast('Rozpocznij rozdanie lub wykonaj pierwszy ruch przy stole z botami, aby zapisać stan gry.', 3500);
  }
};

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
      installIframeFullscreenEscHook();
      installIframeStateBridge();
      tryRestoreIframeGameStateOnLoad();
      startContinuousAutoSaveLoop();
    });
  }

  window.addEventListener('beforeunload', () => {
    captureIframeGameState({ force: true, flushNow: true });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && appLayout?.classList.contains('fullscreen-mode')) {
      e.preventDefault();
      appLayout.classList.remove('fullscreen-mode');
    }
  });

  await Promise.all([loadGames(), loadNews()]);
  attachSpotlightEffect();
  handleUrlInviteOnBoot();
}

function installIframeFullscreenEscHook() {
  try {
    const iDoc = gameIframe?.contentDocument;
    if (!iDoc || iDoc.__hubEscBound) return;
    iDoc.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && appLayout?.classList.contains('fullscreen-mode')) {
        e.preventDefault();
        appLayout.classList.remove('fullscreen-mode');
      }
    });
    iDoc.__hubEscBound = true;
  } catch (_) {}
}

function handleUrlInviteOnBoot() {
  try {
    const params = new URLSearchParams(window.location.search);
    const targetGameParam = (params.get('game') || '').trim().toLowerCase();
    const roomParam = (params.get('room') || '').trim().toUpperCase();
    if (!targetGameParam && !roomParam) return;

    const targetId = targetGameParam || 'kalambury';
    const found = loadedGamesCache.find(g => {
      const nid = normalizeGameId(g.id, g.url);
      return nid === targetId || String(g.id || '').toLowerCase() === targetId;
    });

    // Wyczyść parametry z paska adresu, aby F5 wracało później normalnie do Huba
    const cleanUrl = window.location.pathname + (window.location.hash || '');
    window.history.replaceState({}, document.title, cleanUrl);

    if (found) {
      if (roomParam) pendingJoinRoomCode = roomParam;
      const isExt = Boolean(found.newTab || found.mode === 'newtab' || /^https?:\/\//i.test(found.url));
      launchGame(found.title, found.url, found.mode || 'sidebar', isExt, found.id);
    }
  } catch (err) {
    console.warn('Błąd odczytu linku zaproszenia:', err);
  }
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
// PROFIL I WŁASNY NICK GRACZA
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
    cliPrint('Komendy:\n  ls                                            - lista gier i projektów\n  play <nazwa/id>                               - uruchom grę\n  save                                          - ręcznie zapisz otwartą grę\n  view <bento|deck>                             - przełącz widok kafelków / ikon\n  lobby                                         - otwórz/zamknij lobby graczy online\n  theme <default|dark|light|terminal>           - zmień skórkę\n  filter <all|favorites|strategy|cards|arcade>  - filtruj gry\n  winter / santa                                - tryb zimowy ⛄\n  close                                         - zamknij grę\n  clear                                         - wyczyść konsolę');
    return;
  }

  if (cmd === 'save') {
    window.manualSaveCurrentGame();
    cliPrint('Wywołano zapis bieżącej gry.');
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
// 2. RENDEROWANIE GIER (BENTO GRID + WIDOK IKON)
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
  if (key.includes('tetris')) return '🧱';
  if (key.includes('highway') || key.includes('pursuit')) return '🏎️';
  if (key.includes('stratego')) return '🎖️';
  if (key.includes('archery') || key.includes('tarcza')) return '🎯';
  if (key.includes('bowman')) return '🏹';
  if (key.includes('speedway') || key.includes('żużel') || key.includes('czarny sport')) return '🏍️';
  if (key.includes('factory') || key.includes('fabryka')) return '🏭';
  if (key.includes('minigolf') || key.includes('golf')) return '⛳';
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

  const resumeCandidates = [];
  const addedNorm = new Set();

  for (const g of ordered) {
    const nid = normalizeGameId(g.id, g.url);
    if (savedSessionsMap[nid] && !addedNorm.has(nid)) {
      resumeCandidates.push({ game: g, save: savedSessionsMap[nid] });
      addedNorm.add(nid);
    }
  }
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
    const isMulti = /multi|online|realtime|quiz/i.test(`${game.tag || ''} ${game.category || ''} ${game.description || ''}`) || ['tysiac', 'hearts', 'rummy', 'stratego'].includes(nid);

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

// 4. Uruchamianie i zamykanie gier
function launchGame(title, url, mode = 'sidebar', newTab = false, explicitGameId = '') {
  captureIframeGameState({ force: true, flushNow: false });
  stopContinuousAutoSaveLoop();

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
  lastSerializedSnapshot = '';
  currentActivityStatus = `W grze: ${title}`;

  ensureRunnerRoomBar();
  ensureFullscreenExitButton();

  let targetSrc = url;
  if (pendingJoinRoomCode) {
    const codeToJoin = pendingJoinRoomCode;
    pendingJoinRoomCode = '';
    const sep = url.includes('?') ? '&' : '?';
    targetSrc = `${url}${sep}room=${encodeURIComponent(codeToJoin)}`;

    gameIframe.addEventListener('load', () => {
      try {
        gameIframe.contentWindow?.postMessage({ type: 'HUB_JOIN_ROOM', roomCode: codeToJoin }, '*');
      } catch (_) {}

      setTimeout(() => {
        triggerAutoJoinInIframe(codeToJoin);
      }, 500);
    }, { once: true });
  }

  gameIframe.src = targetSrc;
  syncMyPresenceTrack();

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
  captureIframeGameState({ force: true, flushNow: true });
  stopContinuousAutoSaveLoop();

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
  lastSerializedSnapshot = '';
  currentActivityStatus = 'W hubie';

  renderGamesGrid();
  syncMyPresenceTrack();
}

function ensureFullscreenExitButton() {
  const runner = document.getElementById('game-runner');
  if (!runner || document.getElementById('btn-exit-fullscreen')) return;

  const btn = document.createElement('button');
  btn.id = 'btn-exit-fullscreen';
  btn.type = 'button';
  btn.className = 'floating-return-btn';
  btn.style.left = '152px';
  btn.title = 'Przywróć pasek boczny i górny Huba bez zamykania gry (klawisz Esc)';
  btn.textContent = '🗗 Wyjdź z pełnego ekranu (Esc)';
  btn.addEventListener('click', () => {
    appLayout.classList.remove('fullscreen-mode');
  });
  runner.appendChild(btn);
}

function toggleFullscreenMode() {
  ensureFullscreenExitButton();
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
// 9. GLOBALNY ZAPIS WYNIKÓW GIER DO SUPABASE
// =========================================================
window.saveGameScore = async function(gameId, mode, result, score, meta = {}) {
  try {
    const { data: { session } } = await window.dbClient.auth.getSession();
    if (!session || !session.user) {
      return { ok: false, reason: 'not_logged_in' };
    }
    const nick = window.currentPlayerNick || await loadOrCreatePlayerProfile(session);
    const normalizedId = normalizeGameId(gameId);

    // Normalizacja mode ('online' | 'bot' | 'solo') oraz result ('win' | 'loss' | 'draw') pod ograniczenia CHECK w tabeli game_results
    const rawMode = String(mode || 'solo').toLowerCase();
    let safeMode = 'solo';
    if (rawMode === 'online' || rawMode.includes('multi') || rawMode.includes('pvp')) {
      safeMode = 'online';
    } else if (rawMode === 'bot' || rawMode.includes('bot')) {
      safeMode = 'bot';
    }

    const rawResult = String(result || 'draw').toLowerCase();
    let safeResult = 'draw';
    if (rawResult === 'win') safeResult = 'win';
    else if (rawResult === 'loss') safeResult = 'loss';

    const enrichedMeta = {
      ...(meta && typeof meta === 'object' ? meta : {}),
      ...(rawMode !== safeMode ? { sub_mode: mode } : {}),
      ...(rawResult !== safeResult ? { raw_result: result } : {})
    };

    const { error } = await window.dbClient.from('game_results').insert([{
      user_id: session.user.id,
      nick,
      game_id: normalizedId,
      mode: safeMode,
      result: safeResult,
      score: Math.max(0, Math.round(Number(score) || 0)),
      meta: enrichedMeta
    }]);

    if (error) {
      console.error('Błąd zapisu wyniku do game_results:', error);
      showHubToast(`⚠️ Nie udało się zapisać wyniku w rankingu (${escapeHtmlHub(normalizedId)}): ${escapeHtmlHub(error.message)}`, 7000);
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    console.error('Wyjątek zapisu wyniku:', err);
    return { ok: false };
  }
};

// =========================================================
// 10. PASEK RUNNERA (PRZYCISK ZAPISU + KOD POKOJU) & LOBBY ONLINE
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
    'solitaire', 'blackjack', 'hanza', 'breaker', 'maze', 'tetris', 'highway', 'speedway', 'factory', 'minigolf'
  ]);
  const excludedTitlePattern = /(wąż|snake|space impact|pamięci|memory|evolve|vallheru|kittens|dark room|bitburner|2048|saper|pasjans|blackjack|hanzeatycki|tetris|highway)/i;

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

  let saveWrap = document.getElementById('runner-save-controls');
  if (!saveWrap) {
    saveWrap = document.createElement('div');
    saveWrap.id = 'runner-save-controls';
    saveWrap.className = 'hub-save-wrap';
    saveWrap.innerHTML = `
      <span id="hub-autosave-status" class="hub-autosave-status">Auto-zapis aktywny</span>
      <button type="button" class="btn-hub-save" id="btn-hub-manual-save" onclick="manualSaveCurrentGame()" title="Zapisz stan gry teraz (w przeglądarce i na koncie Supabase)">
        💾 Zapisz grę
      </button>
    `;
    runnerControls.insertBefore(saveWrap, runnerControls.firstChild);
  }

  const isSaveable = SAVEABLE_GAMES.has(currentActiveGameId);
  saveWrap.style.display = isSaveable ? 'inline-flex' : 'none';
  if (isSaveable) {
    const existing = savedSessionsMap[currentActiveGameId];
    const stEl = document.getElementById('hub-autosave-status');
    if (stEl) {
      if (existing?.updatedAt) {
        const t = new Date(existing.updatedAt).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
        stEl.textContent = `Ostatni zapis: ${t}`;
        stEl.classList.add('ok');
      } else {
        stEl.textContent = 'Auto-zapis aktywny';
        stEl.classList.remove('ok');
      }
    }
  }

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
        placeholder="Kod pokoju online..."
        style="width:190px;max-width:45vw;padding:6px 10px;border-radius:8px;border:1px solid rgba(52,211,153,0.45);background:rgba(0,0,0,0.45);color:#f8fafc;font-size:0.8rem;text-transform:uppercase;outline:none;"
      />
      <button type="button" class="btn-invite-send" id="btn-share-room-code">Pokaż w lobby</button>
    `;
    runnerControls.insertBefore(roomWrap, saveWrap.nextSibling);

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

  const soloOnlyGames = new Set(['solitaire', 'blackjack', 'hanza', 'snake', 'memory', 'space_impact', 'breaker', 'maze', 'tetris', 'highway', 'speedway', 'factory', 'leaderboard', 'feedback']);
  roomWrap.style.display = soloOnlyGames.has(currentActiveGameId) ? 'none' : 'inline-flex';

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
// EASTER EGG: BAŁWANEK I TRYB ZIMOWY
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
