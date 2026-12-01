(function () {
  const STICKERS = [
    '🐶', '🐱', '🦊', '🐻', '🐼', '🐨', '🦁', '🐸',
    '🦄', '🐢', '🦋', '🐝', '🐬', '🦕', '🚀', '🌈',
    '🚂', '🌻', '🍓', '👑'
  ];
  const STORAGE_KEY = 'andrew_hub_kids_stickers_v1';
  const TASKS_PER_STICKER = 5;

  let catalog = { ages: [], games: [] };
  let unlockedStickers = [];
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) unlockedStickers = saved;
  } catch (_) {}

  let voiceEnabled = true;
  let currentAge = null;
  let currentGame = null;
  let roundProgress = 0;
  let currentSpeech = '';
  let cleanupGameFn = null;
  const loadedScripts = new Set();

  function updateStickerBadge() {
    const el = document.getElementById('sticker-count');
    if (el) el.textContent = String(unlockedStickers.length);
  }

  function speak(text) {
    currentSpeech = text || '';
    if (!voiceEnabled || !currentSpeech || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(currentSpeech);
      utt.lang = 'pl-PL';
      utt.rate = 0.92;
      utt.pitch = 1.08;
      window.speechSynthesis.speak(utt);
    } catch (_) {}
  }

  function playChime(ok = true) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = ok ? 660 : 260;
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (ok ? 0.22 : 0.16));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    } catch (_) {}
  }

  function showScreen(id) {
    ['screen-ages', 'screen-games', 'screen-stage', 'screen-album'].forEach(s => {
      document.getElementById(s)?.classList.toggle('hidden', s !== id);
    });
  }

  function runCleanup() {
    if (typeof cleanupGameFn === 'function') {
      try { cleanupGameFn(); } catch (_) {}
      cleanupGameFn = null;
    }
  }

  function renderStars() {
    const track = document.getElementById('stars-track');
    if (!track) return;
    let html = '';
    for (let i = 0; i < TASKS_PER_STICKER; i++) {
      html += `<span class="star-slot ${i < roundProgress ? 'earned' : ''}">⭐</span>`;
    }
    track.innerHTML = html;
  }

  function goToAges() {
    runCleanup();
    currentAge = null;
    currentGame = null;
    showScreen('screen-ages');
  }

  function goToGames(ageId) {
    runCleanup();
    currentAge = ageId;
    const ageObj = catalog.ages.find(a => a.id === ageId);
    const titleEl = document.getElementById('games-group-title');
    if (titleEl) titleEl.textContent = ageObj ? `${ageObj.emoji} ${ageObj.title} (${ageObj.badge})` : 'Wybierz grę';

    const listEl = document.getElementById('games-list');
    const matching = catalog.games.filter(g => g.age === ageId);
    listEl.innerHTML = matching.map(g => `
      <article class="kid-card ${ageId}" data-game-id="${g.id}">
        <span class="card-emoji">${g.emoji}</span>
        <h3>${g.title}</h3>
        <p>${g.description}</p>
      </article>
    `).join('');

    listEl.querySelectorAll('.kid-card').forEach(card => {
      card.addEventListener('click', () => {
        const g = matching.find(item => item.id === card.dataset.gameId);
        if (g) launchChildGame(g);
      });
    });

    showScreen('screen-games');
  }

  function loadGameScript(src) {
    return new Promise((resolve, reject) => {
      if (loadedScripts.has(src)) return resolve();
      const script = document.createElement('script');
      script.src = src;
      script.onload = () => {
        loadedScripts.add(src);
        resolve();
      };
      script.onerror = reject;
      document.body.appendChild(script);
    });
  }

  async function launchChildGame(gameMeta) {
    runCleanup();
    currentGame = gameMeta;
    roundProgress = 0;
    renderStars();
    document.getElementById('reward-box')?.classList.add('hidden');
    document.getElementById('game-mount')?.classList.remove('hidden');
    showScreen('screen-stage');

    await loadGameScript(gameMeta.script);
    const handler = window.KidsGames && window.KidsGames[gameMeta.id];
    if (handler && typeof handler.start === 'function') {
      handler.start(window.KidsCore);
    }
  }

  function startNextTaskInCurrentGame() {
    document.getElementById('reward-box')?.classList.add('hidden');
    document.getElementById('game-mount')?.classList.remove('hidden');
    const handler = currentGame && window.KidsGames && window.KidsGames[currentGame.id];
    if (handler && typeof handler.nextTask === 'function') {
      handler.nextTask(window.KidsCore);
    }
  }

  function completeTask() {
    playChime(true);
    roundProgress++;
    renderStars();

    if (roundProgress >= TASKS_PER_STICKER) {
      runCleanup();
      document.getElementById('game-mount')?.classList.add('hidden');
      const locked = STICKERS.filter(s => !unlockedStickers.includes(s));
      const pool = locked.length ? locked : STICKERS;
      const sticker = pool[Math.floor(Math.random() * pool.length)];

      if (!unlockedStickers.includes(sticker)) {
        unlockedStickers.push(sticker);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(unlockedStickers));
        updateStickerBadge();
      }

      document.getElementById('reward-emoji').textContent = sticker;
      document.getElementById('reward-box')?.classList.remove('hidden');
      setPrompt('Brawo! Zdobywasz naklejkę!', 'Brawo! Zdobywasz nową naklejkę!');
    } else {
      setTimeout(() => {
        if (currentGame) startNextTaskInCurrentGame();
      }, 650);
    }
  }

  function setPrompt(displayText, speechText) {
    const el = document.getElementById('prompt-text');
    if (el) el.textContent = displayText;
    speak(speechText !== undefined ? speechText : displayText);
  }

  function setMountHtml(html) {
    const mount = document.getElementById('game-mount');
    if (mount) mount.innerHTML = html;
  }

  function getMount() {
    return document.getElementById('game-mount');
  }

  function onCleanup(fn) {
    cleanupGameFn = fn;
  }

  function openAlbum() {
    runCleanup();
    const grid = document.getElementById('album-grid');
    if (grid) {
      grid.innerHTML = STICKERS.map(st => {
        const owned = unlockedStickers.includes(st);
        return `<div class="sticker-slot ${owned ? '' : 'locked'}">${owned ? st : '❓'}</div>`;
      }).join('');
    }
    showScreen('screen-album');
  }

  function initParentExit() {
    const btn = document.getElementById('btn-parent-exit');
    const fill = document.getElementById('exit-fill');
    if (!btn || !fill) return;

    let timer = null;
    let startTs = 0;

    function begin(e) {
      e.preventDefault();
      startTs = performance.now();
      timer = setInterval(() => {
        const pct = Math.min(100, ((performance.now() - startTs) / 2000) * 100);
        fill.style.width = `${pct}%`;
        if (pct >= 100) {
          clearInterval(timer);
          timer = null;
          window.location.href = '../index.html';
        }
      }, 30);
    }

    function cancel() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      fill.style.width = '0%';
    }

    btn.addEventListener('pointerdown', begin);
    btn.addEventListener('pointerup', cancel);
    btn.addEventListener('pointerleave', cancel);
    btn.addEventListener('pointercancel', cancel);
  }

  async function init() {
    updateStickerBadge();
    initParentExit();

    document.getElementById('brand-home')?.addEventListener('click', goToAges);
    document.getElementById('back-to-ages')?.addEventListener('click', goToAges);
    document.getElementById('back-to-games')?.addEventListener('click', () => {
      if (currentAge) goToGames(currentAge);
      else goToAges();
    });
    document.getElementById('back-from-album')?.addEventListener('click', () => {
      if (currentGame) showScreen('screen-stage');
      else if (currentAge) goToGames(currentAge);
      else goToAges();
    });
    document.getElementById('btn-open-album')?.addEventListener('click', openAlbum);
    document.getElementById('btn-continue-after-reward')?.addEventListener('click', () => {
      roundProgress = 0;
      renderStars();
      startNextTaskInCurrentGame();
    });
    document.getElementById('prompt-box')?.addEventListener('click', () => {
      if (currentSpeech) speak(currentSpeech);
    });

    document.getElementById('btn-voice')?.addEventListener('click', () => {
      voiceEnabled = !voiceEnabled;
      document.getElementById('btn-voice').textContent = voiceEnabled ? '🔊 Głos: WŁ.' : '🔇 Głos: WYŁ.';
      if (!voiceEnabled && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    });

    try {
      const res = await fetch('./data/catalog.json?t=' + Date.now());
      catalog = await res.json();
    } catch (_) {
      catalog = { ages: [], games: [] };
    }

    const agesGrid = document.getElementById('ages-grid');
    if (agesGrid) {
      agesGrid.innerHTML = (catalog.ages || []).map(a => `
        <article class="kid-card ${a.id}" data-age-id="${a.id}">
          <span class="card-emoji">${a.emoji}</span>
          <span class="age-pill">${a.badge}</span>
          <h2>${a.title}</h2>
          <p>${a.description}</p>
        </article>
      `).join('');

      agesGrid.querySelectorAll('.kid-card').forEach(card => {
        card.addEventListener('click', () => goToGames(card.dataset.ageId));
      });
    }
  }

  window.KidsGames = window.KidsGames || {};
  window.KidsCore = {
    setPrompt,
    setMountHtml,
    getMount,
    completeTask,
    playChime,
    onCleanup
  };

  init();
})();
