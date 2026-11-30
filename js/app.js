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

const LOCAL_FAVS_KEY = 'andrew_hub_guest_favs';
const LOCAL_ORDER_KEY = 'andrew_hub_guest_order';

// 1. Inicjalizacja portalu
async function initHub() {
  initTheme();
  initCli();
  ensureLayoutButtonInTopbar();
  ensureOnlineCounterPill();
  loadGuestPrefs();
  await Promise.all([loadGames(), loadNews()]);
  attachSpotlightEffect();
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
    cliPrint('Komendy:\n  ls                                       - lista gier i projektów\n  play <nazwa/id>                          - uruchom grę\n  lobby                                    - otwórz/zamknij lobby graczy online\n  theme <default|dark|light|terminal>      - zmień skórkę\n  filter <all|favorites|strategy|arcade>   - filtruj kafelki\n  winter / santa                           - tryb zimowy ⛄\n  close                                    - zamknij grę\n  clear                                    - wyczyść konsolę');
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
      return `  [${g.id}] ${g.title}${star} (${g.newTab ? 'nowa karta' : g.mode})`;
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
      cliPrint('Użycie: filter all | favorites | strategy | arcade | news');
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
      cliPrint('Podaj nazwę lub ID, np. "play evolve".');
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
    launchGame(found.title, found.url, found.mode, isExternal);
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

// 2. Dynamiczne renderowanie kafelków gier z data/games.json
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
    const btnHtml = game.featured
      ? `<button class="btn-launch" onclick="launchGame('${safeTitle}', '${safeUrl}', '${game.mode}', ${isExternalNewTab})">Uruchom ${game.title} ${isExternalNewTab ? '↗' : '→'}</button>`
      : `<button class="btn-launch-sm" onclick="launchGame('${safeTitle}', '${safeUrl}', '${game.mode}', ${isExternalNewTab})">${isExternalNewTab ? 'Otwórz ↗' : 'Graj'}</button>`;

    article.innerHTML = `
      <div class="card-glow"></div>
      <div class="card-top">
        <span class="tag tag-${game.tagColor || 'cyan'}">${game.tag || 'Gra'}</span>
        <div class="card-top-right">
          <span class="tag tag-outline">${modeLabel}</span>
          <button type="button" class="btn-fav ${isFav ? 'is-fav' : ''}" title="${isFav ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}" onclick="toggleFavoriteGame(event, '${game.id}')">${isFav ? '★' : '☆'}</button>
        </div>
      </div>
      <div class="card-body">
        <h3>${game.title}</h3>
        <p>${game.description || ''}</p>
      </div>
      <div class="card-actions">
        ${btnHtml}
        <div class="reorder-controls">
          <button type="button" class="btn-move-card" title="Przesuń wcześniej" onclick="moveGameCard('${game.id}', -1)">◀</button>
          <button type="button" class="btn-move-card" title="Przesuń dalej" onclick="moveGameCard('${game.id}', 1)">▶</button>
        </div>
      </div>
    `;

    if (!customOrderIds.length && index === 0 && securityCard) {
      dashboard.insertBefore(article, securityCard);
    } else {
      dashboard.appendChild(article);
    }
  });

  applyCurrentFilter();
}

function applyCurrentFilter() {
  document.querySelectorAll('.bento-item').forEach(item => {
    if (activeFilter === 'all') {
      item.style.display = 'flex';
    } else if (activeFilter === 'favorites') {
      const show = item.dataset.type === 'game' && item.dataset.fav === '1';
      item.style.display = show ? 'flex' : 'none';
    } else {
      item.style.display = item.dataset.category === activeFilter ? 'flex' : 'none';
    }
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
          <span class="source-badge ${item.badge || 'sec'}">${item.source || 'Info'}</span>
          <a href="${item.link || '#'}" target="_blank" rel="noopener">${item.title || 'Bez tytułu'}</a>
          <time>${item.date || ''}</time>
        </li>
      `).join('');
    }

    const itGamesFeed = document.getElementById('it-games-feed');
    const itGamesItems = uniqueNewsItems(newsDataCache.it_games);
    if (itGamesFeed && itGamesItems.length) {
      itGamesFeed.innerHTML = itGamesItems.map(item => `
        <li>
          <span class="source-badge ${item.badge || 'sec'}">${item.source || 'Info'}</span>
          <a href="${item.link || '#'}" target="_blank" rel="noopener">${item.title || 'Bez tytułu'}</a>
          <time>${item.date || ''}</time>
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
            <span class="source-badge ${item.badge || 'sec'}">${item.source || 'Info'}</span>
            <a href="${item.link || '#'}" target="_blank" rel="noopener">${item.title || 'Bez tytułu'}</a>
            <time>${item.date || ''}</time>
          </li>
        `).join('')}
      </ul>
    `;
  } else {
    leclercContent.innerHTML = `<p class="locked-placeholder">Brak nowych artykułów w pliku data/news.json.</p>`;
  }
}

// 4. Uruchamianie gier (zewnętrzne zawsze w nowej karcie, lokalne w ramce)
function launchGame(title, url, mode = 'sidebar', newTab = false) {
  const isExternal = Boolean(newTab || mode === 'newtab' || /^https?:\/\//i.test(url));
  if (isExternal) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }

  dashboard.classList.add('hidden');
  gameRunner.classList.remove('hidden');
  activeGameTitle.textContent = title;
  gameIframe.src = url;

  currentActiveGameTitle = title;
  currentActiveGameUrl = url;
  currentActiveRoomCode = '';
  currentRoomPhase = 'lobby';
  currentRoomIsFull = false;
  currentActivityStatus = `W grze: ${title}`;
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

  if (mode === 'fullscreen') {
    appLayout.classList.add('fullscreen-mode');
  } else {
    appLayout.classList.remove('fullscreen-mode');
  }
}

function closeGame() {
  gameIframe.src = 'about:blank';
  gameRunner.classList.add('hidden');
  dashboard.classList.remove('hidden');
  appLayout.classList.remove('fullscreen-mode');

  currentActiveGameTitle = '';
  currentActiveGameUrl = '';
  currentActiveRoomCode = '';
  currentRoomPhase = 'lobby';
  currentRoomIsFull = false;
  pendingJoinRoomCode = '';
  currentActivityStatus = 'W hubie';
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
    closeGame();
    applyCurrentFilter();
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

  btnSubmitAuth.textContent = "Przetwarzanie...";

  if (isRegisterMode) {
    const { data, error } = await window.dbClient.auth.signUp({ email, password });
    if (error) {
      showAuthMsg('Błąd: ' + error.message, false);
    } else {
      showAuthMsg('Konto założone! Ustaw swój nick po zalogowaniu.', true);
      authEmail.value = '';
      authPassword.value = '';
    }
  } else {
    const { data, error } = await window.dbClient.auth.signInWithPassword({ email, password });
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
    await syncUserPrefsFromSupabase(currentUserId);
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
  document.getElementById('clock-widget').textContent = new Date().toLocaleTimeString('pl-PL', {
    hour: '2-digit',
    minute: '2-digit'
  });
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

    const { error } = await window.dbClient.from('game_results').insert([{
      user_id: session.user.id,
      nick,
      game_id: gameId,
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
    'evolve', 'vallheru', 'kittens', 'dark-room', 'bitburner', '2048', 'minesweeper'
  ]);
  const excludedTitlePattern = /(wąż|snake|space impact|pamięci|memory|evolve|vallheru|kittens|dark room|bitburner|2048|saper)/i;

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

// Czytelny pasek na górze ramki gry z jasnym komunikatem dla gracza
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
    launchGame(gameObj.title, gameObj.url, 'sidebar', false);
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
    launchGame(invite.gameTitle, invite.gameUrl, 'sidebar', false);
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
