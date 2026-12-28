(function() {
  const {
    GRID_SIZE, TOOLS, TOOL_MAP, TECH_TREE, LEVELS, ARK_STAGES,
    state, initInitialWorld, rebuildHub, saveGame, loadGame, clearGameSave,
    serializeGameState, deserializeGameState, isToolUnlocked,
    updateSimulation, getActiveLevelGoal, renderWorld, drawShape, setupInput, Audio
  } = window.Factory;

  let activeLabBranch = 'logistics';

  // 1. NATYWNY MOSTEK ZAPISU CHMUROWEGO ANDREW HUB (`window.__hubBridge`)
  window.__hubBridge = {
    read: function() {
      const goal = getActiveLevelGoal();
      return {
        finished: false,
        active: state.grid.size > 4 || state.sciencePoints > 0 || state.currentLvlIndex > 0 || state.prestigeCount > 0,
        summary: `Etap ${goal.lvl} • ${Math.floor(state.matter)} 🧱 • ${Math.floor(state.sciencePoints)} ⚙️ • Arka: Faza ${Math.min(3, state.arkStage)}/3`,
        payload: serializeGameState()
      };
    },
    restore: function(_, payload) {
      if (!payload) return false;
      const ok = deserializeGameState(payload);
      if (ok) {
        saveGame();
        centerCameraOnHub();
        buildToolbar();
        refreshAllUI();
      }
      return ok;
    }
  };

  // Wysyłka wyniku do tabeli rankingowej Andrew Hub (`saveGameScore`)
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
  }
  window.addEventListener('resize', resize);
  resize();

  function centerCameraOnHub() {
    state.camera.x = Math.round(canvas.width / 2 - GRID_SIZE);
    state.camera.y = Math.round(canvas.height / 2 - GRID_SIZE);
  }

  // Inicjalizacja świata i odczyt postępu offline
  if (!loadGame()) {
    initInitialWorld();
  }
  rebuildHub();
  centerCameraOnHub();

  (function applyOfflineProgress() {
    const now = Date.now();
    const diffMin = Math.floor((now - (state.lastSaveTime || now)) / 60000);
    if (diffMin >= 2 && (state.matterPerMinute > 0 || state.sciencePerMinute > 0)) {
      const capped = Math.min(diffMin, 12 * 60);
      state.matter += Math.round(capped * state.matterPerMinute * 0.5);
      state.sciencePoints += Math.round(capped * state.sciencePerMinute * 0.5);
    }
    state.lastSaveTime = now;
  })();

  // --- GENEROWANIE PASKA NARZĘDZI Z KATEGORIAMI ---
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

      const lockTag = unlocked
        ? `[${t.key.toUpperCase()}]`
        : (t.requiresTech ? '🔬Lab' : `Et.${t.unlockedAtLvl}`);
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
      const pwrPart = def.powerMW > 0 ? ` • ⚡ ${def.powerMW} MW` : (def.powerMW < 0 ? ` • ⚡ +${Math.abs(def.powerMW)} MW` : '');
      const badge = costParts.length
        ? `<strong style="color:#4ade80;">[${costParts.join(' + ')} | ${def.size}${pwrPart}]</strong> `
        : '';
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

  // --- INSPEKTOR KLIKNIĘTEGO BUDYNKU ---
  const inspectorPanel = document.getElementById('inspectorPanel');
  const inspTitle = document.getElementById('inspTitle');
  const inspBody = document.getElementById('inspBody');
  document.getElementById('btnCloseInspector').addEventListener('click', () => {
    state.inspectedKey = null;
    inspectorPanel.style.display = 'none';
  });

  function renderInspector(key) {
    if (!key) {
      inspectorPanel.style.display = 'none';
      return;
    }
    const b = state.grid.get(key);
    if (!b) {
      inspectorPanel.style.display = 'none';
      return;
    }
    const def = TOOL_MAP[b.type];
    inspTitle.innerText = `${def ? def.icon : '🏭'} ${def ? def.name : b.type} (${b.x}, ${b.y})`;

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
        <div>Zasilanie: <strong style="color:${b.isPowered ? '#4ade80' : '#f87171'}">${b.isPowered ? 'Podłączona ⚡' : 'Brak prądu!'}</strong></div>
        <div>Bufor Hybryd (→ 🔩 Stal): <strong>${b.foundryHybrids || 0} / 3</strong></div>
        <div>Bufor Gwiazd ⭐: <strong>${b.foundryStars || 0} / 3</strong></div>
        <div>Bufor Kryształów 💎: <strong>${b.foundryCrystals || 0} / 3</strong></div>
        ${state.tech.slagRecycling > 0 ? `<div>Bufor Recyklingu ☣️: <strong>${b.foundryWasteIn || 0} / 4</strong></div>` : ''}
        <small>Wskazówka: Zielona kropka na krawędzi Kuźni oznacza port wylotu Żużla ☣️ (obróć klawiszem R przed budową).</small>
      `;
    } else if (b.type === 'landfill') {
      inspBody.innerHTML = `
        <div>Zapełnienie Żużlem: <strong>${b.storedWaste || 0} / 100 ☣️</strong></div>
        <div>${b.storedWaste >= 100 ? '<span style="color:#f87171;">⚠️ Przepełnienie! Skażenie spowalnia sąsiednie maszyny o 50%!</span>' : 'Podłącz taśmę do strzałki wylotowej, by wypompować odpad do Spalarni.'}</div>
      `;
    } else {
      inspBody.innerHTML = `
        <div>Status sieci: <strong>${b.isPowered ? 'W zasięgu ⚡' : 'Poza siecią'}</strong></div>
        ${b.fuelTimer > 0 ? `<div>Pozostały czas paliwa: <strong>${b.fuelTimer.toFixed(1)} s</strong></div>` : ''}
        ${b.bufferQueue ? `<div>Zmagazynowano: <strong>${b.bufferQueue.length} / 40 szt.</strong></div>` : ''}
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

  // --- MODAL POWIADOMIEŃ ---
  const toastModal = document.getElementById('toastModal');
  function showToastModal(title, htmlBody) {
    document.getElementById('toastModalTitle').innerText = title;
    document.getElementById('toastModalBody').innerHTML = htmlBody;
    toastModal.style.display = 'flex';
  }
  document.getElementById('btnCloseToastModal').addEventListener('click', () => { toastModal.style.display = 'none'; });
  document.getElementById('btnOkToastModal').addEventListener('click', () => { toastModal.style.display = 'none'; });

  // --- AKCJE GÓRNEGO PASKA ---
  const btnAudioToggle = document.getElementById('btnAudioToggle');
  btnAudioToggle.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    btnAudioToggle.innerText = state.soundEnabled ? '🔊' : '🔇';
  });

  document.getElementById('btnCenterHub').addEventListener('click', centerCameraOnHub);

  document.getElementById('btnNewMap').addEventListener('click', () => {
    if (confirm('Wygenerować nową planetę? Budynki znikną, ale wszystkie zbadane technologie i zasoby zostaną zachowane.')) {
      initInitialWorld(Math.floor(Math.random() * 1000000));
      centerCameraOnHub();
      saveGame();
      refreshAllUI();
    }
  });

  document.getElementById('btnResetSave').addEventListener('click', () => {
    if (confirm('⚠️ Czy na pewno chcesz całkowicie wyzerować postęp Fabryki?')) {
      clearGameSave();
    }
  });

  // --- AKCJE 3-ETAPOWEJ STOCZNI ARKI ---
  const btnArkStageAdvance = document.getElementById('btnArkStageAdvance');
  const btnLaunchArk = document.getElementById('btnLaunchArk');

  btnArkStageAdvance.addEventListener('click', () => {
    if (state.arkStage > 2) return;
    const stg = ARK_STAGES[state.arkStage - 1];
    if (
      state.arkDelivered >= stg.requiredItems &&
      state.steelPlates >= stg.steelCost &&
      state.energyCells >= stg.cellsCost
    ) {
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
    if (confirm('🌌 ARKA GOTOWA DO SKOKU MIĘDZYPLANETARNEGO!\n\nSkok przeniesie Cię na nową, nieodkrytą planetę z premią +1 Rdzenia Kwantowego (+25% stałej prędkości wydobycia, maszyn i zysków) oraz zapisze wynik w rankingu Huba.\n\nWystrzelić Arkę? (Anuluj, jeśli wolisz grać dalej tutaj w Trybie Nieskończonym).')) {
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
      showToastModal('🌌 Udany Skok Międzyplanetarny!', `<p>Dotarłeś na nowy świat! Posiadasz teraz <strong>${state.quantumCores} Rdzeni Kwantowych</strong> (+${state.quantumCores * 25}% do wydajności całego przemysłu) oraz zachowałeś swoją wiedzę inżynieryjną.</p>`);
    }
  });

  // --- ODŚWIEŻANIE INTERFEJSU HUD ---
  function refreshAllUI() {
    document.getElementById('resMatter').innerText = Math.floor(state.matter);
    document.getElementById('rateMatter').innerText = `+${state.matterPerMinute || 0}/min`;
    document.getElementById('resScience').innerText = Math.floor(state.sciencePoints);
    document.getElementById('rateScience').innerText = `+${state.sciencePerMinute || 0}/min`;
    document.getElementById('resSteel').innerText = Math.floor(state.steelPlates);
    document.getElementById('resCells').innerText = Math.floor(state.energyCells);

    const prestigePill = document.getElementById('prestigePill');
    if (state.quantumCores > 0) {
      prestigePill.style.display = 'inline-flex';
      document.getElementById('resCores').innerText = `${state.quantumCores} (+${state.quantumCores * 25}%)`;
    } else {
      prestigePill.style.display = 'none';
    }

    // Widżet mocy MW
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

    // Główny Cel Rdzenia
    const goal = getActiveLevelGoal();
    document.getElementById('levelBadge').innerText = state.currentLvlIndex < LEVELS.length
      ? `ETAP ${goal.lvl} / ${LEVELS.length}`
      : `TRYB ∞ (#${goal.lvl})`;
    document.getElementById('goalTitle').innerText = goal.title;
    document.getElementById('goalSub').innerText = goal.sub;

    goalCtx.clearRect(0, 0, 52, 52);
    drawShape(goalCtx, 26, 26, goal.targetShape, 34);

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

    // Kontrakt Orbitalny
    const cPanel = document.getElementById('contractPanel');
    if (state.activeContract) {
      const c = state.activeContract;
      cPanel.style.display = 'block';
      const sec = Math.max(0, Math.ceil(c.timeLeft));
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      document.getElementById('contractTimer').innerText = `${mm}:${ss}`;
      document.getElementById('contractTitle').innerText = c.title;
      document.getElementById('contractFill').style.width = `${Math.min(100, (c.delivered / c.required) * 100)}%`;
      document.getElementById('contractProgressText').innerText = `${c.delivered} / ${c.required}`;
      document.getElementById('contractRewardText').innerText = `+${c.rewardMatter}🧱 +${c.rewardScience}⚙️${c.rewardSteel ? ` +${c.rewardSteel}🔩` : ''}`;
      contractCtx.clearRect(0, 0, 40, 40);
      drawShape(contractCtx, 20, 20, c.targetShape, 26);
    } else {
      cPanel.style.display = 'none';
    }

    // Panel 3-etapowej Stoczni Arki
    const arkPanel = document.getElementById('arkPanel');
    let hasArkBuilt = false;
    for (const [, b] of state.grid.entries()) {
      if (b.type === 'ark') { hasArkBuilt = true; break; }
    }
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

          const readyToAdvance = state.arkDelivered >= stg.requiredItems &&
            state.steelPlates >= stg.steelCost &&
            state.energyCells >= stg.cellsCost;
          btnArkStageAdvance.style.display = readyToAdvance ? 'inline-flex' : 'none';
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
  }

  // Konfiguracja wejścia (mysz, dotyk, klawiatura)
  const inputApi = setupInput(canvas, {
    onToolSelect: selectTool,
    onToggleLab: toggleLab,
    onCenterHub: centerCameraOnHub,
    onInspect: renderInspector,
    onUIUpdate: refreshAllUI
  });

  // Liczniki przyrostu zasobów na minutę (odświeżane co 15 sekund dla lepszej responsywności)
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

  // Główna pętla czasu rzeczywistego (deltaTime)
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
      onContractComplete: (c) => {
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
          '<p>Reaktor skokowy wytrzymał pełne obciążenie 120 MW! Kliknij przycisk <strong>🌌 Wystrzel Arkę</strong> w lewym panelu, aby zdobyć Rdzeń Kwantowy, lub buduj dalej rekord w Trybie Nieskończonym.</p>'
        );
      },
      onLevelUp: (finishedLvl, nextLvl) => {
        Audio.levelUp();
        buildToolbar();
        submitFactoryScore('campaign', 'progress');
        saveGame();
        refreshAllUI();

        const newlyUnlocked = TOOLS.filter(t => t.unlockedAtLvl === nextLvl.lvl && !t.requiresTech);
        if (newlyUnlocked.length > 0) {
          const listHtml = newlyUnlocked
            .map(t => `<li><strong>${t.icon} ${t.name} [${t.key.toUpperCase()}]</strong> — ${t.hint}</li>`)
            .join('');
          showToastModal(
            `🎉 Awans na Etap ${nextLvl.lvl}: ${nextLvl.title}`,
            `<p>Odblokowano nowe konstrukcje inżynieryjne:</p><ul>${listHtml}</ul>`
          );
        }
      }
    });

    renderWorld(ctx, canvas, inputApi, now);
    requestAnimationFrame(gameLoop);
  }

  buildToolbar();
  selectTool('belt');
  refreshAllUI();
  requestAnimationFrame(gameLoop);
})();
