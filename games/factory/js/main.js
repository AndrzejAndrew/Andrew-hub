(function() {
  const {
    GRID_SIZE, TOOLS, TOOL_MAP, TECH_TREE, LEVELS, ARK_STAGES, PACE,
    state, initInitialWorld, rebuildHub, saveGame, loadGame, resetGameCompletely,
    serializeGameState, deserializeGameState, isToolUnlocked,
    updateSimulation, getActiveLevelGoal, renderWorld, drawShape, setupInput, Audio
  } = window.Factory;

  let activeLabBranch = 'logistics';

  // Automatyczne wykrywanie trybu pełnoekranowego Andrew Hub (żeby przyciski powrotu Huba nie zasłaniały menu gry)
  function syncFullscreenLayout() {
    let isFull = Boolean(document.fullscreenElement);
    try {
      if (!isFull && window.parent && window.parent !== window) {
        const pDoc = window.parent.document;
        if (pDoc.fullscreenElement) isFull = true;
        if (pDoc.body && (
          pDoc.body.classList.contains('runner-fullscreen') ||
          pDoc.body.classList.contains('fullscreen-active') ||
          pDoc.body.classList.contains('game-fullscreen')
        )) {
          isFull = true;
        }
        if (window.frameElement) {
          const rect = window.frameElement.getBoundingClientRect();
          if (rect.top <= 10 && rect.left <= 10 && rect.width >= window.parent.innerWidth - 20) {
            isFull = true;
          }
        }
      }
    } catch (_) {}
    document.body.classList.toggle('hub-fullscreen', isFull);
  }

  // 1. MOSTEK ZAPISU CHMUROWEGO ANDREW HUB (`window.__hubBridge`)
  window.__hubBridge = {
    read: function() {
      if (state._isResetting) return null;
      const goal = getActiveLevelGoal();
      return {
        finished: false,
        active: state.grid.size > 4 || state.sciencePoints > 0 || state.currentLvlIndex > 0 || state.prestigeCount > 0,
        summary: `Etap ${goal.lvl} • ${Math.floor(state.matter)} 🧱 • ${Math.floor(state.sciencePoints)} ⚙️ • Arka: Faza ${Math.min(3, state.arkStage)}/3`,
        payload: serializeGameState()
      };
    },
    restore: function(_, payload) {
      if (!payload || state._isResetting) return false;
      const ok = deserializeGameState(payload);
      if (ok) {
        saveGame();
        centerCameraOnHub();
        buildToolbar();
        renderTutorialCard();
        refreshAllUI();
      }
      return ok;
    }
  };

  function submitFactoryScore(modeTag, resultTag) {
    const techSum = Object.values(state.tech).reduce((acc, v) => acc + (Number(v) || 0), 0);
    const totalScore = Math.round(
      (state.currentLvlIndex * 350) +
      (Math.max(0, (state.endlessLevel || 13) - 13) * 600) +
      (state.prestigeCount * 2500) +
      (techSum * 90) +
      (state.sciencePoints * 0.5)
    );
    if (totalScore > 0 && window.parent && typeof window.parent.saveGameScore === 'function') {
      try {
        window.parent.saveGameScore('factory', modeTag, resultTag, totalScore, {
          level: getActiveLevelGoal().lvl,
          prestige: state.prestigeCount
        });
      } catch (_) {}
    }
  }

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const goalCanvas = document.getElementById('goalCanvas');
  const goalCtx = goalCanvas.getContext('2d');
  const contractCanvas = document.getElementById('contractCanvas');
  const contractCtx = contractCanvas.getContext('2d');
  const arkTargetCanvas = document.getElementById('arkTargetCanvas');
  const arkTargetCtx = arkTargetCanvas.getContext('2d');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    syncFullscreenLayout();
  }
  window.addEventListener('resize', resize);
  document.addEventListener('fullscreenchange', syncFullscreenLayout);
  resize();

  function centerCameraOnHub() {
    state.camera.x = Math.round(canvas.width / 2 - GRID_SIZE);
    state.camera.y = Math.round(canvas.height / 2 - GRID_SIZE);
  }

  function stepZoom(factor) {
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const worldX = (cx - state.camera.x) / state.camera.zoom;
    const worldY = (cy - state.camera.y) / state.camera.zoom;
    const newZoom = Math.max(0.3, Math.min(2.5, state.camera.zoom * factor));
    state.camera.x = cx - worldX * newZoom;
    state.camera.y = cy - worldY * newZoom;
    state.camera.zoom = newZoom;
  }

  if (!loadGame()) {
    initInitialWorld();
    state.tutorialActive = true;
    state.tutorialStep = 0;
  }
  rebuildHub();
  centerCameraOnHub();

  // Zwijanie lewego panelu na mniejszych ekranach (automatycznie na niskich oknach lub ręcznie przyciskiem ▾)
  const leftHudEl = document.getElementById('leftHud');
  const btnToggleLeftHud = document.getElementById('btnToggleLeftHud');
  if (btnToggleLeftHud && leftHudEl) {
    btnToggleLeftHud.addEventListener('click', () => {
      const collapsed = leftHudEl.classList.toggle('collapsed');
      btnToggleLeftHud.innerText = collapsed ? '▸' : '▾';
    });
  }

  (function applyOfflineProgress() {
    const now = Date.now();
    const diffMin = Math.floor((now - (state.lastSaveTime || now)) / 60000);
    if (diffMin >= 2 && (state.matterPerMinute > 0 || state.sciencePerMinute > 0)) {
      const capped = Math.min(diffMin, 8 * 60);
      state.matter += Math.round(capped * state.matterPerMinute * 0.35);
      state.sciencePoints += Math.round(capped * state.sciencePerMinute * 0.35);
    }
    state.lastSaveTime = now;
  })();

  // --- INTERAKTYWNY SAMOUCZEK 7 KROKÓW ---
  const TUTORIAL_STEPS = [
    {
      title: '1. Co widzisz na mapie?',
      highlight: 'goalCard',
      body: `W centrum stoi fioletowy <strong>🏰 Rdzeń Bazy</strong>. Wokół niego leżą złoża (najedź na dowolne pole kursorem, by odczytać je w Skanerze nad paskiem narzędzi):
        <div class="tut-legend-grid">
          <div class="tut-chip">⚪ / ⬜ <span>Koła i Kwadraty</span></div>
          <div class="tut-chip">🔴🟢🔵 <span>Krople Barwników</span></div>
          <div class="tut-chip">💎 <span>Kryształy</span></div>
          <div class="tut-chip">🌋 <span>Geotermia (+18 MW)</span></div>
          <div class="tut-chip">⛔ <span>Wyrwa (Przepaść)</span></div>
          <div class="tut-chip">🪨 <span>Głazy Skalne</span></div>
        </div>`,
      task: '👉 Kliknij „Dalej →”, aby postawić pierwszą kopalnię.',
      check: () => false
    },
    {
      title: '2. Postaw Ekstraktor [2] na złożu Kół',
      highlight: 'toolbar',
      body: `Wybierz <strong>⛏️ Ekstraktor [2]</strong>. Najedź na <strong>⚪ Złoże Kół</strong> i obróć maszynę klawiszem <kbd>R</kbd> — <strong style="color:#4ade80;">zielona strzałka OUT</strong> pokazuje kierunek wyrzutu surowca.`,
      task: '🎯 Zadanie: Postaw min. 1 Ekstraktor na złożu Kół.',
      check: () => {
        for (const [k, b] of state.grid.entries()) {
          if (b.type === 'miner' && state.patches.get(k)?.subType === 'circle') return true;
        }
        return false;
      }
    },
    {
      title: '3. Poprowadź Taśmociąg [1] do Rdzenia',
      highlight: 'toolbar',
      body: `Wybierz <strong>➡️ Taśmociąg [1]</strong>, wciśnij LPM przed zielonym wyjściem Ekstraktora i <strong>przeciągnij linię aż do fioletowego Rdzenia Bazy</strong>.`,
      task: '🎯 Zadanie: Dostarcz pierwsze Koło do Rdzenia Bazy.',
      check: () => (state._totalHubDeliveries || 0) >= 1 || state.currentLvlProgress >= 1 || state.currentLvlIndex >= 1
    },
    {
      title: '4. Rozbudowa kopalni (Etap 1 → Etap 2)',
      highlight: 'goalCard',
      body: `Dostarczanie <strong>aktualnego Celu Etapu</strong> daje pełną nagrodę <strong>🧱 Materii</strong> i <strong>⚙️ Nauki</strong>. Jeden Ekstraktor kopie co 3.2 s — dostaw <strong>3–4 kolejne Ekstraktory</strong> i wepnij je w taśmę!`,
      task: '🎯 Zadanie: Ukończ Etap 1 (35 Pełnych Kół), aby odblokować Przecinarkę.',
      check: () => state.currentLvlIndex >= 1
    },
    {
      title: '5. Porty IN / OUT na Przecinarce [3]',
      highlight: 'toolbar',
      body: `<strong style="color:#38bdf8;">■ Niebieski tył (IN)</strong> to wlot, a <strong style="color:#4ade80;">▲ Zielony przód (OUT)</strong> to wylot. Na Przecinarce zobaczysz symbole <code>◐</code> (lewa połówka) i <code>◑</code> (prawa połówka). Poprowadź <strong>PRAWY</strong> wylot <code>◑</code> do Rdzenia!`,
      task: '🎯 Zadanie: Dostarcz pierwszą Prawą Połówkę Koła.',
      check: () => state.currentLvlIndex > 1 || (state.currentLvlIndex === 1 && state.currentLvlProgress >= 1)
    },
    {
      title: '6. Laboratorium Badań [T]',
      highlight: 'btnOpenLab',
      body: `Kliknij u góry <strong>🔬 Badania [T]</strong>, aby przyspieszyć taśmy, ekstraktory i maszyny lub odblokować Świdry do skał i kopiowanie Schematów.`,
      task: '🎯 Zadanie: Wykup pierwsze ulepszenie w Laboratorium Badań [T].',
      check: () => Object.values(state.tech).some(lvl => lvl > 0)
    },
    {
      title: '7. Sieć MW, Synteza Gwiezdna i Encyklopedia',
      highlight: 'powerWidget',
      body: `Od Etapu 5 postawisz <strong>🌋 Geotermię [H]</strong> (+18 MW) i <strong>🔌 Słupy [P]</strong> — zasilą one Syntezator (<code>⚪+⬜ → ⭐+☣️</code>), a podstawowym maszynom dadzą <strong>Doładowanie (+35%/+40% prędkości za 2–4 MW)</strong>! Wszystkie przepisy znajdziesz w <strong>📚 Encyklopedii</strong>.`,
      task: '✅ Samouczek ukończony! Kliknij „Zakończ”.',
      check: () => false
    }
  ];

  const tutorialCard = document.getElementById('tutorialCard');

  function clearTutorialHighlights() {
    document.querySelectorAll('.tut-highlight').forEach(el => el.classList.remove('tut-highlight'));
  }

  function renderTutorialCard() {
    clearTutorialHighlights();
    if (!state.tutorialActive) {
      tutorialCard.style.display = 'none';
      return;
    }
    const idx = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, state.tutorialStep || 0));
    state.tutorialStep = idx;
    const step = TUTORIAL_STEPS[idx];

    tutorialCard.style.display = 'block';
    document.getElementById('tutStepBadge').innerText = `SAMOUCZEK • KROK ${idx + 1} / ${TUTORIAL_STEPS.length}`;
    document.getElementById('tutTitle').innerText = step.title;
    document.getElementById('tutBody').innerHTML = step.body;
    document.getElementById('tutTask').innerHTML = step.task;
    document.getElementById('btnTutPrev').disabled = idx === 0;
    document.getElementById('btnTutNext').innerText = idx === TUTORIAL_STEPS.length - 1 ? 'Zakończ ✓' : 'Dalej →';

    if (step.highlight) {
      const targetEl = document.getElementById(step.highlight);
      if (targetEl) targetEl.classList.add('tut-highlight');
    }
  }

  function checkTutorialAutoAdvance() {
    if (!state.tutorialActive) return;
    const step = TUTORIAL_STEPS[state.tutorialStep];
    if (step && typeof step.check === 'function' && step.check()) {
      if (state.tutorialStep < TUTORIAL_STEPS.length - 1) {
        state.tutorialStep++;
        Audio.build();
        renderTutorialCard();
        saveGame();
      }
    }
  }

  document.getElementById('btnOpenTutorial').addEventListener('click', () => {
    state.tutorialActive = true;
    renderTutorialCard();
  });
  document.getElementById('btnTutClose').addEventListener('click', () => {
    state.tutorialActive = false; state.tutorialDone = true; renderTutorialCard(); saveGame();
  });
  document.getElementById('btnTutSkip').addEventListener('click', () => {
    state.tutorialActive = false; state.tutorialDone = true; renderTutorialCard(); saveGame();
  });
  document.getElementById('btnTutPrev').addEventListener('click', () => {
    if (state.tutorialStep > 0) { state.tutorialStep--; renderTutorialCard(); }
  });
  document.getElementById('btnTutNext').addEventListener('click', () => {
    if (state.tutorialStep < TUTORIAL_STEPS.length - 1) {
      state.tutorialStep++; renderTutorialCard(); saveGame();
    } else {
      state.tutorialActive = false; state.tutorialDone = true; renderTutorialCard(); saveGame();
    }
  });

  // --- PASEK NARZĘDZI ---
  const toolbarEl = document.getElementById('toolbar');

  function buildToolbar() {
    toolbarEl.innerHTML = '';
    TOOLS.forEach(t => {
      if (state.currentCategory !== 'all' && t.cat !== state.currentCategory && t.id !== 'delete') return;
      const unlocked = isToolUnlocked(t.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tool-btn' + (state.currentTool === t.id ? ' active' : '');
      btn.dataset.tool = t.id;
      btn.disabled = !unlocked;

      const lockTag = unlocked ? `[${t.key.toUpperCase()}]` : (t.requiresTech ? '🔬Lab' : `Et.${t.unlockedAtLvl}`);
      const costTag = t.costMatter > 0 ? `${t.costMatter}🧱` : '';

      btn.innerHTML = `
        <span class="icon">${t.icon}</span>
        <span class="lbl">${t.name}</span>
        <span class="meta-line"><span>${lockTag}</span>${costTag ? `<span>${costTag}</span>` : ''}</span>
      `;
      btn.addEventListener('click', () => selectTool(t.id));
      toolbarEl.appendChild(btn);
    });
  }

  function selectTool(toolId) {
    if (!isToolUnlocked(toolId)) return;
    state.currentTool = toolId;
    if (toolId !== 'blueprint') state.blueprintClipboard = null;

    toolbarEl.querySelectorAll('.tool-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tool === toolId);
    });

    const def = TOOL_MAP[toolId];
    const hintEl = document.getElementById('contextHint');
    if (def && hintEl) {
      const costParts = [];
      if (def.costMatter > 0) costParts.push(`${def.costMatter} 🧱`);
      if (def.costSteel > 0) costParts.push(`${def.costSteel} 🔩`);
      let pwrPart = '';
      if (def.powerMW > 0) pwrPart = ` • ⚡ Wymaga ${def.powerMW} MW`;
      else if (def.powerMW < 0) pwrPart = ` • ⚡ +${Math.abs(def.powerMW)} MW`;
      else if (def.boostMW > 0) pwrPart = ` • ⚡ Doładowanie: ${def.boostMW} MW`;

      const badge = costParts.length ? `<strong style="color:#4ade80;">[${costParts.join(' + ')} | ${def.size}${pwrPart}]</strong> ` : '';
      hintEl.innerHTML = badge + def.hint;
    }
  }

  document.querySelectorAll('.cat-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      state.currentCategory = tab.dataset.cat;
      document.querySelectorAll('.cat-tab').forEach(x => x.classList.toggle('active', x === tab));
      buildToolbar();
    });
  });

  // --- INSPEKTOR BUDYNKU ---
  const inspectorPanel = document.getElementById('inspectorPanel');
  const inspTitle = document.getElementById('inspTitle');
  const inspBody = document.getElementById('inspBody');
  document.getElementById('btnCloseInspector').addEventListener('click', () => {
    state.inspectedKey = null;
    inspectorPanel.style.display = 'none';
  });

  function renderInspector(key) {
    if (!key) { inspectorPanel.style.display = 'none'; return; }
    const b = state.grid.get(key);
    if (!b) { inspectorPanel.style.display = 'none'; return; }
    const def = TOOL_MAP[b.type];
    inspTitle.innerText = `${def ? def.icon : '🏭'} ${def ? def.name : b.type} (${b.x}, ${b.y})`;
    const poweredLive = b.isPowered && state.powerProducedMW > 0;

    if (b.type === 'splitter') {
      const unlockedSmart = state.tech.smartSplitters > 0;
      const modes = [
        { id: 'even', label: '⚖️ Równo 50/50 (Naprzemiennie)' },
        { id: 'prio_left', label: '⬅️ Priorytet Lewo (Nadmiar w Prawo)' },
        { id: 'filter_waste', label: '☣️ Filtr Żużla (Odpad na Prawy tor)' }
      ];
      inspBody.innerHTML = `
        <div>Tryb dystrybucji:</div>
        ${modes.map(m => {
          const dis = !unlockedSmart && m.id !== 'even';
          const act = (b.splitterMode || 'even') === m.id;
          return `<button type="button" class="mode-choice ${act ? 'active' : ''}" data-smode="${m.id}" ${dis ? 'disabled' : ''}>
            ${m.label} ${dis ? '🔒 (Zbadaj w Lab)' : ''}
          </button>`;
        }).join('')}
      `;
      inspBody.querySelectorAll('.mode-choice').forEach(btn => {
        btn.addEventListener('click', () => {
          b.splitterMode = btn.dataset.smode;
          renderInspector(key);
          saveGame();
        });
      });
    } else if (b.type === 'foundry') {
      inspBody.innerHTML = `
        <div>Zasilanie (24 MW): <strong style="color:${poweredLive ? '#4ade80' : '#f87171'}">${poweredLive ? 'Podłączona ⚡' : 'Brak prądu!'}</strong></div>
        <div>Bufor Hybryd (→ 🔩 Stal): <strong>${b.foundryHybrids || 0} / 3</strong></div>
        <div>Bufor Gwiazd ⭐: <strong>${b.foundryStars || 0} / 3</strong></div>
        <div>Bufor Kryształów 💎: <strong>${b.foundryCrystals || 0} / 3</strong></div>
        ${state.tech.slagRecycling > 0 ? `<div>Bufor Recyklingu ☣️: <strong>${b.foundryWasteIn || 0} / 4</strong></div>` : ''}
        <small>Zielony port ☣️ na obrysie Kuźni oznacza wylot Żużla — podłącz tam taśmę!</small>
      `;
    } else if (b.type === 'landfill') {
      inspBody.innerHTML = `
        <div>Zapełnienie Żużlem: <strong>${b.storedWaste || 0} / 100 ☣️</strong></div>
        <div>${b.storedWaste >= 100 ? '<span style="color:#f87171;">⚠️ Przepełnienie! Czerwona strefa skażenia spowalnia sąsiednie maszyny o 50%!</span>' : 'Podłącz taśmę do zielonej strzałki OUT, by wypompować odpad do Spalarni [C].'}</div>
      `;
    } else {
      const boostNote = (def && def.boostMW > 0)
        ? (poweredLive ? `<span style="color:#fde047;">⚡ Doładowana (${def.boostMW} MW, szybciej!)</span>` : `Bez prądu (100% normy, 0 MW)`)
        : (poweredLive ? 'Zasilany ⚡' : 'Poza aktywną siecią');
      inspBody.innerHTML = `
        <div>Sieć: <strong>${boostNote}</strong></div>
        ${b.fuelTimer > 0 ? `<div>Paliwo: <strong>${b.fuelTimer.toFixed(1)} s</strong></div>` : ''}
        ${b.bufferQueue ? `<div>Magazyn: <strong>${b.bufferQueue.length} / 40 szt.</strong></div>` : ''}
      `;
    }
    inspectorPanel.style.display = 'block';
  }

  // --- LABORATORIUM BADAŃ [T] ---
  const labModal = document.getElementById('labModal');
  const labGrid = document.getElementById('labGrid');
  const labScienceCount = document.getElementById('labScienceCount');

  function getTechCost(techDef, curLvl) {
    return Math.round(techDef.baseCost * Math.pow(techDef.costMult, curLvl));
  }

  function renderLab() {
    labScienceCount.innerText = `${Math.floor(state.sciencePoints)} ⚙️`;
    labGrid.innerHTML = '';

    TECH_TREE.filter(t => t.branch === activeLabBranch).forEach(t => {
      const lvl = state.tech[t.id] || 0;
      const isMax = lvl >= t.maxLvl;
      const cost = getTechCost(t, lvl);
      const canBuy = !isMax && state.sciencePoints >= cost;

      const card = document.createElement('div');
      card.className = 'tech-card' + (isMax ? ' maxed' : '');
      card.innerHTML = `
        <div>
          <div class="tech-top">
            <strong>${t.name}</strong>
            <span class="tech-lvl">Poz. ${lvl} / ${t.maxLvl}</span>
          </div>
          <p class="tech-desc" style="margin-top:6px;">${t.desc}</p>
        </div>
        <button type="button" class="btn ${isMax ? '' : 'btn-accent'} full" ${canBuy ? '' : 'disabled'}>
          ${isMax ? '✅ Zbadano maksymalnie' : `Zbadaj (${cost} ⚙️)`}
        </button>
      `;
      if (!isMax) {
        card.querySelector('button').addEventListener('click', () => {
          if (state.sciencePoints >= cost) {
            state.sciencePoints -= cost;
            state.tech[t.id] = lvl + 1;
            if (t.id === 'hubSize') rebuildHub();
            Audio.levelUp();
            buildToolbar();
            renderLab();
            checkTutorialAutoAdvance();
            refreshAllUI();
            saveGame();
          }
        });
      }
      labGrid.appendChild(card);
    });
  }

  function toggleLab() {
    const open = labModal.style.display === 'none';
    labModal.style.display = open ? 'flex' : 'none';
    if (open) renderLab();
  }

  document.getElementById('btnOpenLab').addEventListener('click', toggleLab);
  document.getElementById('btnCloseLab').addEventListener('click', () => { labModal.style.display = 'none'; });
  document.querySelectorAll('#labTabs .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activeLabBranch = btn.dataset.branch;
      document.querySelectorAll('#labTabs .tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderLab();
    });
  });

  // --- ENCYKLOPEDIA ---
  const wikiModal = document.getElementById('wikiModal');
  document.getElementById('btnOpenWiki').addEventListener('click', () => { wikiModal.style.display = 'flex'; });
  document.getElementById('btnCloseWiki').addEventListener('click', () => { wikiModal.style.display = 'none'; });
  document.querySelectorAll('#wikiTabs .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#wikiTabs .tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.wtab-pane').forEach(p => { p.style.display = 'none'; });
      const pane = document.getElementById(btn.dataset.wtab);
      if (pane) pane.style.display = 'block';
    });
  });

  // --- MODAL AWANSU ---
  const toastModal = document.getElementById('toastModal');
  function showToastModal(title, htmlBody) {
    document.getElementById('toastModalTitle').innerText = title;
    document.getElementById('toastModalBody').innerHTML = htmlBody;
    toastModal.style.display = 'flex';
  }
  document.getElementById('btnCloseToastModal').addEventListener('click', () => { toastModal.style.display = 'none'; });
  document.getElementById('btnOkToastModal').addEventListener('click', () => { toastModal.style.display = 'none'; });

  // --- AKCJE GÓRNEGO PASKA ---
  const btnZoomOut = document.getElementById('btnZoomOut');
  const btnZoomIn = document.getElementById('btnZoomIn');
  if (btnZoomOut) btnZoomOut.addEventListener('click', () => stepZoom(0.84));
  if (btnZoomIn) btnZoomIn.addEventListener('click', () => stepZoom(1.18));

  const btnToggleLabels = document.getElementById('btnToggleLabels');
  btnToggleLabels.addEventListener('click', () => {
    state.showMapLabels = !state.showMapLabels;
    btnToggleLabels.style.opacity = state.showMapLabels ? '1' : '0.45';
    saveGame();
  });

  const btnAudioToggle = document.getElementById('btnAudioToggle');
  btnAudioToggle.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    btnAudioToggle.innerText = state.soundEnabled ? '🔊' : '🔇';
  });

  document.getElementById('btnCenterHub').addEventListener('click', centerCameraOnHub);

  document.getElementById('btnNewMap').addEventListener('click', () => {
    if (confirm('Wygenerować nową losową planetę? Budynki znikną, ale Twój Etap, zasoby i zbadane technologie zostaną zachowane.')) {
      initInitialWorld(Math.floor(Math.random() * 1000000));
      centerCameraOnHub();
      saveGame();
      refreshAllUI();
    }
  });

  document.getElementById('btnResetSave').addEventListener('click', () => {
    if (confirm('⚠️ Czy na pewno chcesz całkowicie wyzerować postęp Fabryki i zacząć od Etapu 1?')) {
      resetGameCompletely();
      centerCameraOnHub();
      inspectorPanel.style.display = 'none';
      buildToolbar();
      selectTool('belt');
      renderTutorialCard();
      refreshAllUI();
      Audio.remove();
    }
  });

  // --- AKCJE STOCZNI ARKI ---
  const btnArkStageAdvance = document.getElementById('btnArkStageAdvance');
  const btnLaunchArk = document.getElementById('btnLaunchArk');

  btnArkStageAdvance.addEventListener('click', () => {
    if (state.arkStage > 2) return;
    const stg = ARK_STAGES[state.arkStage - 1];
    if (state.arkDelivered >= stg.requiredItems && state.steelPlates >= stg.steelCost && state.energyCells >= stg.cellsCost) {
      state.steelPlates -= stg.steelCost;
      state.energyCells -= stg.cellsCost;
      state.arkStage++;
      state.arkDelivered = 0;
      state.arkIgnitionTimer = 0;
      Audio.levelUp();
      saveGame();
      refreshAllUI();
    }
  });

  btnLaunchArk.addEventListener('click', () => {
    if (state.arkStage < 4) return;
    const pctPerCore = Math.round((PACE?.prestigeBonusPerCore || 0.20) * 100);
    if (confirm(`🌌 ARKA GOTOWA DO SKOKU MIĘDZYPLANETARNEGO!\n\nZdobędziesz +1 Rdzeń Kwantowy (+${pctPerCore}% stałej prędkości wydobycia, obróbki i zysków), zachowasz zbadane technologie i zapiszesz wynik w rankingu Huba.\n\nWystrzelić Arkę?`)) {
      state.quantumCores = (state.quantumCores || 0) + 1;
      state.prestigeCount = (state.prestigeCount || 0) + 1;
      submitFactoryScore('ark_prestige', 'win');

      state.matter = 300;
      state.steelPlates = 0;
      state.energyCells = 0;
      state.currentLvlIndex = 0;
      state.currentLvlProgress = 0;
      state.arkStage = 1;
      state.arkDelivered = 0;
      state.arkIgnitionTimer = 0;
      initInitialWorld(Math.floor(Math.random() * 1000000));
      centerCameraOnHub();
      buildToolbar();
      saveGame();
      refreshAllUI();
      showToastModal('🌌 Udany Skok Międzyplanetarny!', `<p>Dotarłeś na nowy świat! Posiadasz teraz <strong>${state.quantumCores} Rdzeni Kwantowych</strong> (+${state.quantumCores * pctPerCore}% do wydajności całego przemysłu).</p>`);
    }
  });

  // --- ODŚWIEŻANIE HUD ---
  function refreshAllUI() {
    syncFullscreenLayout();

    document.getElementById('resMatter').innerText = Math.floor(state.matter);
    document.getElementById('rateMatter').innerText = `+${state.matterPerMinute || 0}/min`;
    document.getElementById('resScience').innerText = Math.floor(state.sciencePoints);
    document.getElementById('rateScience').innerText = `+${state.sciencePerMinute || 0}/min`;
    document.getElementById('resSteel').innerText = Math.floor(state.steelPlates);
    document.getElementById('resCells').innerText = Math.floor(state.energyCells);

    const prestigePill = document.getElementById('prestigePill');
    const pctPerCore = Math.round((PACE?.prestigeBonusPerCore || 0.20) * 100);
    if (state.quantumCores > 0) {
      prestigePill.style.display = 'inline-flex';
      document.getElementById('resCores').innerText = `${state.quantumCores} (+${state.quantumCores * pctPerCore}%)`;
    } else {
      prestigePill.style.display = 'none';
    }

    const prod = state.powerProducedMW || 0;
    const dem = state.powerDemandMW || 0;
    const effPct = Math.round((state.gridEfficiency || 1) * 100);
    document.getElementById('powerText').innerText = `${dem} / ${prod} MW`;
    const effBadge = document.getElementById('powerEffBadge');
    effBadge.innerText = dem > 0 && prod === 0 ? '0%' : `${effPct}%`;
    effBadge.className = (dem > prod) ? 'eff-warn' : 'eff-ok';

    const pFill = document.getElementById('powerBarFill');
    const ratio = prod > 0 ? Math.min(100, Math.round((dem / prod) * 100)) : (dem > 0 ? 100 : 0);
    pFill.style.width = `${ratio}%`;
    pFill.classList.toggle('brownout', dem > prod);

    const goal = getActiveLevelGoal();
    document.getElementById('levelBadge').innerText = state.currentLvlIndex < LEVELS.length
      ? `ETAP ${goal.lvl} / ${LEVELS.length}`
      : `TRYB ∞ (#${goal.lvl})`;
    document.getElementById('goalTitle').innerText = goal.title;
    document.getElementById('goalSub').innerText = goal.sub;

    const recipeBox = document.getElementById('goalRecipeHint');
    if (recipeBox) {
      if (goal.recipeHint) {
        recipeBox.style.display = 'block';
        recipeBox.innerHTML = goal.recipeHint;
      } else {
        recipeBox.style.display = 'none';
      }
    }

    goalCtx.clearRect(0, 0, 54, 54);
    drawShape(goalCtx, 27, 27, goal.targetShape, 34);

    if (goal.mode === 'rate') {
      const pct = Math.min(100, ((state.rateHoldTimer || 0) / goal.holdSeconds) * 100);
      document.getElementById('goalProgressFill').style.width = `${pct}%`;
      document.getElementById('goalProgressText').innerText = `Utrzymano: ${(state.rateHoldTimer || 0).toFixed(0)}s / ${goal.holdSeconds}s`;
    } else {
      const pct = Math.min(100, (state.currentLvlProgress / goal.requiredCount) * 100);
      document.getElementById('goalProgressFill').style.width = `${pct}%`;
      document.getElementById('goalProgressText').innerText = `${state.currentLvlProgress} / ${goal.requiredCount}`;
    }
    document.getElementById('goalRateLive').innerText = `Przepływ: ${state._liveGoalRate || 0}/min`;

    const cPanel = document.getElementById('contractPanel');
    if (state.activeContract) {
      const c = state.activeContract;
      cPanel.style.display = 'block';
      const sec = Math.max(0, Math.ceil(c.timeLeft));
      document.getElementById('contractTimer').innerText = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
      document.getElementById('contractTitle').innerText = c.title;
      document.getElementById('contractFill').style.width = `${Math.min(100, (c.delivered / c.required) * 100)}%`;
      document.getElementById('contractProgressText').innerText = `${c.delivered} / ${c.required}`;
      document.getElementById('contractRewardText').innerText = `+${c.rewardMatter}🧱 +${c.rewardScience}⚙️${c.rewardSteel ? ` +${c.rewardSteel}🔩` : ''}`;
      contractCtx.clearRect(0, 0, 40, 40);
      drawShape(contractCtx, 20, 20, c.targetShape, 26);
    } else {
      cPanel.style.display = 'none';
    }

    const arkPanel = document.getElementById('arkPanel');
    let hasArkBuilt = false;
    for (const [, b] of state.grid.entries()) if (b.type === 'ark') { hasArkBuilt = true; break; }

    if (state.currentLvlIndex >= 9 || hasArkBuilt || state.arkStage > 1) {
      arkPanel.style.display = 'block';
      if (state.arkStage >= 4) {
        document.getElementById('arkStageBadge').innerText = '100% GOTOWA';
        document.getElementById('arkStageTitle').innerText = 'Arka Gotowa do Startu!';
        document.getElementById('arkStageDetails').innerText = 'Reaktor skokowy ustabilizowany. Możesz wykonać Skok Międzyplanetarny!';
        document.getElementById('arkProgressFill').style.width = '100%';
        document.getElementById('arkProgressText').innerText = 'Rozruch zakończony';
        document.getElementById('arkExtraReqText').innerText = '⚡ Stabilny';
        btnArkStageAdvance.style.display = 'none';
        btnLaunchArk.style.display = 'inline-flex';
      } else {
        const stg = ARK_STAGES[state.arkStage - 1];
        document.getElementById('arkStageBadge').innerText = `FAZA ${stg.stage} / 3`;
        document.getElementById('arkStageTitle').innerText = stg.title;
        document.getElementById('arkStageDetails').innerText = hasArkBuilt
          ? stg.desc
          : 'Wybuduj najpierw Stocznię Arki 3x3 [G] na mapie i podłącz ją do sieci ⚡!';
        arkTargetCtx.clearRect(0, 0, 44, 44);
        drawShape(arkTargetCtx, 22, 22, stg.targetShape, 28);
        btnLaunchArk.style.display = 'none';

        if (stg.mode === 'deliver') {
          const pct = Math.min(100, (state.arkDelivered / stg.requiredItems) * 100);
          document.getElementById('arkProgressFill').style.width = `${pct}%`;
          document.getElementById('arkProgressText').innerText = `Dostarczono: ${state.arkDelivered} / ${stg.requiredItems}`;
          const reqParts = [];
          if (stg.steelCost > 0) reqParts.push(`🔩 ${Math.floor(state.steelPlates)}/${stg.steelCost}`);
          if (stg.cellsCost > 0) reqParts.push(`🔋 ${Math.floor(state.energyCells)}/${stg.cellsCost}`);
          document.getElementById('arkExtraReqText').innerText = reqParts.join(' • ');
          const ready = state.arkDelivered >= stg.requiredItems && state.steelPlates >= stg.steelCost && state.energyCells >= stg.cellsCost;
          btnArkStageAdvance.style.display = ready ? 'inline-flex' : 'none';
        } else {
          const pct = Math.min(100, ((state.arkIgnitionTimer || 0) / stg.holdSeconds) * 100);
          document.getElementById('arkProgressFill').style.width = `${pct}%`;
          document.getElementById('arkProgressText').innerText = `Rozruch: ${(state.arkIgnitionTimer || 0).toFixed(0)}s / ${stg.holdSeconds}s`;
          document.getElementById('arkExtraReqText').innerText = `Paliwo: ${state._liveArkRate || 0}/${stg.requiredRate}/min`;
          btnArkStageAdvance.style.display = 'none';
        }
      }
    } else {
      arkPanel.style.display = 'none';
    }

    if (state.inspectedKey) renderInspector(state.inspectedKey);
    checkTutorialAutoAdvance();
  }

  const inputApi = setupInput(canvas, {
    onToolSelect: selectTool,
    onToggleLab: toggleLab,
    onCenterHub: centerCameraOnHub,
    onInspect: renderInspector,
    onBuild: () => checkTutorialAutoAdvance(),
    onUIUpdate: refreshAllUI
  });

  let accMatter15s = 0;
  let accScience15s = 0;
  setInterval(() => {
    state.matterPerMinute = accMatter15s * 4;
    state.sciencePerMinute = accScience15s * 4;
    accMatter15s = 0;
    accScience15s = 0;
    refreshAllUI();
  }, 15000);

  setInterval(() => saveGame(), 6000);
  window.addEventListener('beforeunload', () => saveGame());

  let lastTs = performance.now();
  let uiThrottle = 0;

  function gameLoop(now) {
    const dt = Math.min(0.08, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;

    updateSimulation(dt, {
      onResourceGain: (m, s) => {
        accMatter15s += m;
        accScience15s += s;
      },
      onUIUpdate: () => {
        if (now - uiThrottle > 120) {
          uiThrottle = now;
          refreshAllUI();
        }
      },
      onContractComplete: () => {
        Audio.levelUp();
        refreshAllUI();
      },
      onArkReady: () => {
        Audio.levelUp();
        submitFactoryScore('ark_complete', 'win');
        saveGame();
        refreshAllUI();
        showToastModal(
          '🚀 Faza III Ukończona — Arka Gotowa!',
          '<p>Reaktor skokowy wytrzymał pełne obciążenie 120 MW! Kliknij <strong>🌌 Wystrzel Arkę</strong> w lewym panelu, aby zdobyć Rdzeń Kwantowy, lub graj dalej w Trybie Nieskończonym.</p>'
        );
      },
      onLevelUp: (_, nextLvl) => {
        Audio.levelUp();
        buildToolbar();
        submitFactoryScore('campaign', 'progress');
        saveGame();
        refreshAllUI();

        const newlyUnlocked = TOOLS.filter(t => t.unlockedAtLvl === nextLvl.lvl && !t.requiresTech);
        if (newlyUnlocked.length > 0) {
          const listHtml = newlyUnlocked.map(t => `<li><strong>${t.icon} ${t.name} [${t.key.toUpperCase()}]</strong> — ${t.hint}</li>`).join('');
          showToastModal(`🎉 Awans na Etap ${nextLvl.lvl}: ${nextLvl.title}`, `<p>Odblokowano nowe konstrukcje:</p><ul>${listHtml}</ul>`);
        }
      }
    });

    renderWorld(ctx, canvas, inputApi, now);
    requestAnimationFrame(gameLoop);
  }

  buildToolbar();
  selectTool('belt');
  renderTutorialCard();
  refreshAllUI();
  requestAnimationFrame(gameLoop);
})();
