// Menedżer trybów gry (Szybki Bieg, Turniej Grand Prix, Kariera Ekstraligi), Warsztatu oraz mostka Andrew Hub
(function () {
  const SAVE_KEY = 'andrew_hub_speedway_career_v1';
  const BEST_KEY = 'andrew_hub_speedway_best_pts';

  // Stan trwały Kariery gracza (zapisywany w localStorage oraz przez __hubBridge)
  let career = loadCareerState();

  // Aktywna sesja bieżącego wydarzenia:
  // mode: 'quick' | 'tournament' | 'career_match'
  let session = {
    mode: 'quick',
    quickOpts: {
      stadiumId: 'municipal_classic',
      surfaceId: 'grippy_granite',
      weatherId: 'sunny',
      gate: 0,
      difficulty: 'normal' // 'easy' | 'normal' | 'pro'
    },
    tournament: null,
    leagueMatch: null,
    sharedRenderCtx: null // przechowuje { trackLayer, gripGrid, crowd } między biegami tego samego meczu/turnieju!
  };

  let uiRefreshHandler = null;

  function createDefaultCareer(playerName = 'Twój Żużlowiec', teamId = 'golebie_wisla') {
    const D = window.SpeedwayData;
    const teams = D.LEAGUE_TEAMS;

    // Tabela ligowa 8 klubów Ekstraligi
    const standings = {};
    teams.forEach(t => {
      standings[t.id] = {
        teamId: t.id,
        played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        matchPts: 0,   // 2 za wygraną, 1 za remis (+1 bonus za dwumecz w rewanżach)
        smallPtsFor: 0,
        smallPtsAgainst: 0
      };
    });

    // Terminarz 14 kolejek (każdy z każdym: 7 rund + 7 rewanżów metodą kołową Bergera)
    const teamIds = teams.map(t => t.id);
    const schedule = generateRoundRobinSchedule(teamIds);

    return {
      season: 1,
      roundIdx: 0,           // 0..13 (14 kolejek)
      seasonFinished: false,
      playerName,
      teamId,
      cash: 950,             // zł na start w parku maszyn
      payPerPoint: 320,      // stawka za 1 pkt biegowy w lidze
      winTeamBonus: 600,     // premia za zwycięstwo drużyny w meczu
      reputation: 12,
      careerPointsTotal: 0,
      careerHeatsTotal: 0,
      ownedBikes: ['bike_school'],
      equippedBikeId: 'bike_school',
      upgrades: { engine: 0, clutch: 0, sprocket: 0, tires: 0 }, // poziomy 0..4
      standings,
      schedule,
      history: [
        `Podpisano kontrakt na Sezon 1 w klubie ${D.getTeamById(teamId).name}. Sprawdź sprzęt w Warsztacie i ruszaj na 1. kolejkę!`
      ]
    };
  }

  // Algorytm kołowy dla 8 drużyn (14 kolejek po 4 mecze)
  function generateRoundRobinSchedule(ids) {
    const n = ids.length; // 8
    const rounds = [];
    const arr = [...ids];

    for (let r = 0; r < n - 1; r++) {
      const pairs = [];
      for (let i = 0; i < n / 2; i++) {
        const tA = arr[i];
        const tB = arr[n - 1 - i];
        pairs.push(r % 2 === 0 ? { home: tA, away: tB } : { home: tB, away: tA });
      }
      rounds.push(pairs);
      // Obrót elementów poza pierwszym
      const last = arr.pop();
      arr.splice(1, 0, last);
    }

    // Runda rewanżowa (kolejki 8..14) z odwróconymi gospodarzami
    const secondHalf = rounds.map(pairs => pairs.map(p => ({ home: p.away, away: p.home })));
    return [...rounds, ...secondHalf];
  }

  function loadCareerState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultCareer();
      const parsed = JSON.parse(raw);
      const def = createDefaultCareer(parsed.playerName, parsed.teamId);
      return {
        ...def,
        ...parsed,
        upgrades: { ...def.upgrades, ...(parsed.upgrades || {}) }
      };
    } catch (_) {
      return createDefaultCareer();
    }
  }

  function saveCareerState() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(career));
    } catch (_) {}
  }

  function getBestScore() {
    return Number(localStorage.getItem(BEST_KEY) || 0);
  }

  async function submitHubScore(modeTag, resultTag, scoreVal, extraMeta = {}) {
    if (scoreVal > getBestScore()) {
      localStorage.setItem(BEST_KEY, String(scoreVal));
    }
    if (scoreVal > 0 && window.parent && typeof window.parent.saveGameScore === 'function') {
      try {
        await window.parent.saveGameScore('speedway', modeTag, resultTag, Math.round(scoreVal), extraMeta);
      } catch (_) {}
    }
  }

  function addCareerLog(msg) {
    career.history.unshift(msg);
    if (career.history.length > 35) career.history.pop();
    saveCareerState();
  }

  // Wyliczenie łącznych parametrów motocykla gracza w Karierze (rama bazowa + ulepszenia z Warsztatu)
  function getPlayerCareerBikeStats() {
    const base = window.SpeedwayData.getBikeById(career.equippedBikeId);
    const u = career.upgrades;
    return {
      accel: Number((base.accel + u.sprocket * 0.032 + u.engine * 0.015).toFixed(3)),
      topSpeed: Number((base.topSpeed + u.engine * 0.034).toFixed(3)),
      clutchReaction: Number((base.clutchReaction + u.clutch * 0.04).toFixed(3)),
      cornerStability: Number((base.cornerStability + u.tires * 0.035).toFixed(3))
    };
  }

  // =========================================================================
  // WARSZTAT: ZAKUP MOTOCYKLI, TUNING CZĘŚCI I ZMIANA KONTRAKTU/NAZWISKA
  // =========================================================================
  function buyOrEquipBike(bikeId) {
    const bike = window.SpeedwayData.getBikeById(bikeId);
    if (!bike) return { ok: false, msg: 'Nieznany model motocykla.' };

    if (career.ownedBikes.includes(bikeId)) {
      career.equippedBikeId = bikeId;
      saveCareerState();
      notifyUi();
      return { ok: true, msg: `Wybrano motocykl: ${bike.name}.` };
    }

    if (career.cash < bike.price) {
      return { ok: false, msg: `Brakuje gotówki (${bike.price} zł). Zdobywaj punkty na torze!` };
    }

    career.cash -= bike.price;
    career.ownedBikes.push(bikeId);
    career.equippedBikeId = bikeId;
    addCareerLog(`🏍️ Zakupiono nowy motocykl w parku maszyn: ${bike.name} (-${bike.price} zł)!`);
    notifyUi();
    return { ok: true, msg: `Zakupiono i przygotowano do startu: ${bike.name}!` };
  }

  function buyPartUpgrade(partId) {
    const part = window.SpeedwayData.UPGRADE_PARTS.find(p => p.id === partId);
    if (!part) return { ok: false, msg: 'Nieznana część.' };

    const curLvl = career.upgrades[partId] || 0;
    if (curLvl >= 4) return { ok: false, msg: 'Osiągnięto maksymalny poziom tuningu tej części (4/4).' };

    const cost = Math.round(part.baseCost * (1 + curLvl * 0.65));
    if (career.cash < cost) return { ok: false, msg: `Potrzebujesz ${cost} zł na ten etap tuningu.` };

    career.cash -= cost;
    career.upgrades[partId] = curLvl + 1;
    addCareerLog(`🔧 Warsztat: ulepszono "${part.name}" na poziom ${curLvl + 1}/4 (-${cost} zł).`);
    notifyUi();
    return { ok: true, msg: `Ulepszono ${part.name} (Poziom ${curLvl + 1}/4)!` };
  }

  function startNewCareer(playerName, teamId) {
    const cleanName = (playerName || '').trim() || 'Twój Żużlowiec';
    career = createDefaultCareer(cleanName, teamId || 'golebie_wisla');
    session.leagueMatch = null;
    session.sharedRenderCtx = null;
    saveCareerState();
    notifyUi();
  }

  function startNextCareerSeason(newTeamId) {
    const chosenTeam = newTeamId || career.teamId;
    const prevSeason = career.season;
    const prevBikes = [...career.ownedBikes];
    const prevEquipped = career.equippedBikeId;
    const prevUpgrades = { ...career.upgrades };
    const prevCash = career.cash;
    const prevRep = career.reputation;
    const prevPts = career.careerPointsTotal;
    const prevHeats = career.careerHeatsTotal;
    const pName = career.playerName;

    career = createDefaultCareer(pName, chosenTeam);
    career.season = prevSeason + 1;
    career.ownedBikes = prevBikes;
    career.equippedBikeId = prevEquipped;
    career.upgrades = prevUpgrades;
    career.cash = prevCash + 800; // bonus za podpis pod nowy sezon
    career.reputation = prevRep;
    career.careerPointsTotal = prevPts;
    career.careerHeatsTotal = prevHeats;
    // Wyższa stawka punktowa w kolejnych sezonach
    career.payPerPoint = 320 + Math.min(280, (career.season - 1) * 45);
    career.history = [
      `Rozpoczęto Sezon ${career.season} w barwach ${window.SpeedwayData.getTeamById(chosenTeam).name} (+800 zł za podpis, stawka ${career.payPerPoint} zł/pkt)!`
    ];

    session.leagueMatch = null;
    saveCareerState();
    notifyUi();
  }

  // =========================================================================
  // TRYB 1: SZYBKI BIEG (DOWOLNY STADION Z 11, NAWIERZCHNIA, POGODA, KASK)
  // =========================================================================
  function launchQuickHeat(opts, onFinishModal) {
    const D = window.SpeedwayData;
    session.mode = 'quick';
    session.quickOpts = { ...session.quickOpts, ...(opts || {}) };
    const qo = session.quickOpts;

    const stadium = D.getStadiumById(qo.stadiumId);
    const surfaceId = stadium.forcedSurface || qo.surfaceId || stadium.defaultSurface;
    const homeTeam = D.LEAGUE_TEAMS[0];
    const awayTeam = D.LEAGUE_TEAMS[1];

    const diffSkillMap = { easy: 0.78, normal: 0.90, pro: 1.01 };
    const baseAi = diffSkillMap[qo.difficulty] || 0.90;

    const botPool = ['B. Zmarzły', 'A. Łagutow', 'E. Sajfutdin', 'M. Vaculikowski', 'L. Madseniak', 'R. Lambercik'];
    const playerGate = Number(qo.gate ?? 0);

    const riders = [0, 1, 2, 3].map((gateIdx) => {
      const isPlayer = gateIdx === playerGate;
      const isHome = gateIdx === 0 || gateIdx === 1;
      const t = isHome ? homeTeam : awayTeam;
      return {
        name: isPlayer ? (career.playerName || 'Ty') : botPool[(gateIdx + Math.floor(Math.random() * 3)) % botPool.length],
        isPlayer,
        gate: gateIdx,
        helmetColorIdx: gateIdx,
        teamId: t.id,
        teamShort: t.short,
        teamColor: t.primaryColor,
        teamAccent: t.secondaryColor,
        bikeStats: { accel: 1.0, topSpeed: 1.0, clutchReaction: 1.0, cornerStability: 1.0 },
        aiSkill: baseAi + (Math.random() - 0.5) * 0.08
      };
    });

    session.sharedRenderCtx = window.SpeedwayEngine.startHeat({
      heatNumber: 1,
      modeLabel: 'Szybki Bieg',
      scoreBanner: `${stadium.tierLabel.toUpperCase()} • ${stadium.lengthMeters}M`,
      stadiumId: stadium.id,
      surfaceId,
      weatherId: qo.weatherId,
      homeTeam,
      awayTeam,
      riders
    }, async (summary) => {
      const pRes = summary.results.find(r => r.isPlayer);
      if (pRes && pRes.points > 0) {
        const quickScore = pRes.points * 100 + (summary.bestTimeSec ? Math.max(0, Math.round((75 - summary.bestTimeSec) * 4)) : 0);
        await submitHubScore('quick_heat', pRes.place === 1 ? 'win' : 'finish', quickScore, {
          stadium: stadium.name,
          place: pRes.place
        });
      }
      if (onFinishModal) onFinishModal(summary, { type: 'quick' });
    });
  }

  // =========================================================================
  // TRYB 2: TURNIEJ GRAND PRIX (8 ZAWODNIKÓW, 8 BIEGÓW ZASADNICZYCH + FINAŁ!)
  // =========================================================================
  function startTournament(opts, onReadyUI) {
    const D = window.SpeedwayData;
    const stadium = D.getStadiumById(opts?.stadiumId || 'national_colossus');
    const surfaceId = stadium.forcedSurface || opts?.surfaceId || stadium.defaultSurface;
    const weatherId = opts?.weatherId || 'floodlights';
    const diff = opts?.difficulty || 'normal';
    const baseAi = diff === 'easy' ? 0.80 : (diff === 'pro' ? 1.01 : 0.91);

    // 8 uczestników Grand Prix (Gracz pod nr 1 + 7 gwiazd z różnych klubów)
    const roster = [
      { idx: 0, name: career.playerName || 'Ty (Wildcard)', isPlayer: true, points: 0, wins: 0, heats: 0, teamColor: '#dc2626', teamAccent: '#ffffff', aiSkill: 1.0 }
    ];
    for (let i = 1; i < 8; i++) {
      const t = D.LEAGUE_TEAMS[(i - 1) % D.LEAGUE_TEAMS.length];
      roster.push({
        idx: i,
        name: t.riders[0],
        isPlayer: false,
        points: 0,
        wins: 0,
        heats: 0,
        teamColor: t.primaryColor,
        teamAccent: t.secondaryColor,
        aiSkill: baseAi + ((8 - i) * 0.012)
      });
    }

    session.mode = 'tournament';
    session.sharedRenderCtx = null;
    session.tournament = {
      stadiumId: stadium.id,
      surfaceId,
      weatherId,
      difficulty: diff,
      heatIndex: 0, // 0..7 biegi zasadnicze, 8 = WIELKI FINAŁ TOP 4!
      isFinalNext: false,
      finished: false,
      roster,
      heatLog: []
    };

    notifyUi();
    if (onReadyUI) onReadyUI(session.tournament);
  }

  // Rozgrywa kolejny bieg Turnieju:
  // - Jeśli w biegu jedzie Gracz -> uruchamia silnik Canvas 2D!
  // - Jeśli to bieg samych botów -> symuluje go błyskawicznie (i lekko zużywa siatkę toru) albo od razu przechodzi do biegu gracza!
  function playNextTournamentStep(onHeatEndModal) {
    const T = session.tournament;
    const D = window.SpeedwayData;
    if (!T || T.finished) return;

    // Co 3 biegi ciągnik równa tor (resetuje wizualne koleiny, jak prawdziwa przerwa na kosmetykę nawierzchni!)
    if (T.heatIndex > 0 && T.heatIndex % 3 === 0 && session.sharedRenderCtx?.trackLayer) {
      session.sharedRenderCtx.trackLayer.resetSurface();
    }

    // Symuluj biegi bez udziału gracza aż trafimy na bieg z graczem lub Finał!
    while (T.heatIndex < D.INDIVIDUAL_TOURNAMENT_HEATS.length) {
      const lineupIdxs = D.INDIVIDUAL_TOURNAMENT_HEATS[T.heatIndex];
      if (lineupIdxs.includes(0)) {
        // Bieg z udziałem gracza!
        launchTournamentHeatOnTrack(T, T.heatIndex + 1, lineupIdxs, false, onHeatEndModal);
        return;
      } else {
        // Szybka symulacja biegu rywali w tle
        simulateAiTournamentHeat(T, T.heatIndex + 1, lineupIdxs);
        T.heatIndex++;
      }
    }

    // Po 8 biegach zasadniczych wyłaniamy TOP 4 do Wielkiego Finału Grand Prix!
    const sorted = getTournamentStandings();
    const top4 = sorted.slice(0, 4);
    const playerInFinal = top4.some(r => r.isPlayer);

    if (!T.finalPlayed) {
      T.finalPlayed = true;
      if (playerInFinal) {
        launchTournamentHeatOnTrack(T, 9, top4.map(r => r.idx), true, onHeatEndModal);
        return;
      } else {
        // Gracz odpadł przed finałem — symulujemy Wielki Finał TOP 4 i zamykamy turniej
        simulateAiTournamentHeat(T, 9, top4.map(r => r.idx), true);
        T.finished = true;
        finishTournamentScore(T);
        notifyUi();
        if (onHeatEndModal) {
          onHeatEndModal(null, { type: 'tournament_eliminated', standings: getTournamentStandings() });
        }
        return;
      }
    }
  }

  function simulateAiTournamentHeat(T, heatNo, riderIdxs, isFinal = false) {
    const participants = riderIdxs.map(idx => T.roster[idx]);
    const scored = participants
      .map(p => ({ p, roll: p.aiSkill * 100 + Math.random() * 24 }))
      .sort((a, b) => b.roll - a.roll);

    const pts = [3, 2, 1, 0];
    const summaryLine = [];
    scored.forEach((entry, rank) => {
      const add = pts[rank];
      entry.p.points += add;
      entry.p.heats += 1;
      if (rank === 0) entry.p.wins += 1;
      summaryLine.push(`${rank + 1}. ${entry.p.name} (${add})`);
    });

    T.heatLog.unshift(`${isFinal ? '🏆 FINAŁ GP' : `Bieg ${heatNo}`} (sym.): ${summaryLine.join(' • ')}`);
  }

  function launchTournamentHeatOnTrack(T, heatNo, riderIdxs, isFinal, onHeatEndModal) {
    const D = window.SpeedwayData;
    const stadium = D.getStadiumById(T.stadiumId);

    const riders = riderIdxs.map((rIdx, gate) => {
      const p = T.roster[rIdx];
      return {
        rosterIdx: rIdx,
        name: p.name,
        isPlayer: p.isPlayer,
        gate,
        helmetColorIdx: gate,
        teamId: 'gp',
        teamShort: 'GP',
        teamColor: p.teamColor,
        teamAccent: p.teamAccent,
        bikeStats: { accel: 1.03, topSpeed: 1.03, clutchReaction: 1.02, cornerStability: 1.01 },
        aiSkill: p.aiSkill
      };
    });

    const ctxObj = window.SpeedwayEngine.startHeat({
      heatNumber: heatNo,
      modeLabel: isFinal ? 'WIELKI FINAŁ GRAND PRIX' : 'Turniej Grand Prix',
      scoreBanner: isFinal ? 'WIELKI FINAŁ GRAND PRIX!' : `GRAND PRIX • BIEG ${heatNo}/9`,
      stadiumId: T.stadiumId,
      surfaceId: T.surfaceId,
      weatherId: T.weatherId,
      homeTeam: D.LEAGUE_TEAMS[0],
      awayTeam: D.LEAGUE_TEAMS[2],
      persistentTrackLayer: session.sharedRenderCtx?.trackLayer || null,
      persistentGripGrid: session.sharedRenderCtx?.gripGrid || null,
      persistentCrowd: session.sharedRenderCtx?.crowd || null,
      riders
    }, async (summary) => {
      // Dopisz punkty z toru do tabeli turniejowej
      summary.results.forEach((res) => {
        const participant = T.roster.find(x => x.name === res.name && x.isPlayer === res.isPlayer);
        if (participant) {
          participant.points += res.points;
          participant.heats += 1;
          if (res.points === 3) participant.wins += 1;
        }
      });

      const line = summary.results.map(r => `${r.place}. ${r.name} (${r.excluded ? r.excludeCode : r.points})`).join(' • ');
      T.heatLog.unshift(`${isFinal ? '🏆 FINAŁ GP' : `Bieg ${heatNo}`}: ${line}`);

      if (isFinal) {
        T.finished = true;
        await finishTournamentScore(T);
      } else {
        T.heatIndex++;
      }

      notifyUi();
      if (onHeatEndModal) {
        onHeatEndModal(summary, {
          type: isFinal ? 'tournament_finished' : 'tournament_step',
          standings: getTournamentStandings()
        });
      }
    });

    session.sharedRenderCtx = ctxObj;
  }

  function getTournamentStandings() {
    if (!session.tournament) return [];
    return [...session.tournament.roster].sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      return b.wins - a.wins;
    });
  }

  async function finishTournamentScore(T) {
    const standings = getTournamentStandings();
    const pRank = standings.findIndex(r => r.isPlayer) + 1;
    const pObj = standings.find(r => r.isPlayer);
    if (pObj) {
      const gpScore = pObj.points * 120 + (pRank === 1 ? 600 : (pRank === 2 ? 350 : (pRank === 3 ? 200 : 0)));
      await submitHubScore('grand_prix', pRank <= 3 ? 'win' : 'finish', gpScore, {
        place: pRank,
        points: pObj.points
      });
    }
  }

  // =========================================================================
  // TRYB 3: KARIERA LIGOWA (FIKCYJNA EKSTRALIGA — MECZE 15-BIEGOWE DO 90 PKT)
  // =========================================================================
  function getCurrentLeagueFixture() {
    if (career.seasonFinished || career.roundIdx >= career.schedule.length) return null;
    const pairs = career.schedule[career.roundIdx];
    return pairs.find(p => p.home === career.teamId || p.away === career.teamId) || null;
  }

  // Rozpoczęcie meczu bieżącej kolejki Ekstraligi
  function beginCareerLeagueMatch() {
    const D = window.SpeedwayData;
    const fixture = getCurrentLeagueFixture();
    if (!fixture) return null;

    const homeTeam = D.getTeamById(fixture.home);
    const awayTeam = D.getTeamById(fixture.away);
    const stadium = D.getStadiumById(homeTeam.homeStadiumId);
    const weathers = ['sunny', 'floodlights', 'overcast_wind', 'sunny', 'floodlights'];
    const weatherId = weathers[(career.roundIdx + career.season) % weathers.length];

    session.mode = 'career_match';
    session.sharedRenderCtx = null;

    // Gracz jedzie w meczu 5 biegów: Bieg 1, Bieg 5, Bieg 8, Bieg 12 oraz Bieg Nominowany 15!
    session.leagueMatch = {
      roundNo: career.roundIdx + 1,
      homeTeamId: homeTeam.id,
      awayTeamId: awayTeam.id,
      stadiumId: stadium.id,
      surfaceId: stadium.forcedSurface || stadium.defaultSurface,
      weatherId,
      currentHeatNo: 1, // 1..15
      playerHeatsSchedule: [1, 5, 8, 12, 15],
      homePts: 0,
      awayPts: 0,
      playerMatchPts: 0,
      playerHeatsRidden: 0,
      finished: false,
      heatLogs: []
    };

    notifyUi();
    return session.leagueMatch;
  }

  function playNextCareerMatchHeat(onHeatEndModal) {
    const M = session.leagueMatch;
    const D = window.SpeedwayData;
    if (!M || M.finished) return;

    const homeTeam = D.getTeamById(M.homeTeamId);
    const awayTeam = D.getTeamById(M.awayTeamId);
    const playerIsHome = career.teamId === homeTeam.id;

    // Symuluj biegi kolegów z drużyny aż do kolejnego startu Gracza (1, 5, 8, 12, 15)!
    while (M.currentHeatNo <= 15 && !M.playerHeatsSchedule.includes(M.currentHeatNo)) {
      simulateTeammateLeagueHeat(M, homeTeam, awayTeam);
      M.currentHeatNo++;
    }

    if (M.currentHeatNo > 15) {
      finalizeCareerMatch(M);
      notifyUi();
      return;
    }

    // Równanie toru ciągnikiem po 4., 7., 10. i 13. biegu!
    if (M.currentHeatNo > 1 && session.sharedRenderCtx?.trackLayer) {
      session.sharedRenderCtx.trackLayer.resetSurface();
    }

    // Zbuduj obsadę 4 zawodników na bieg ligowy:
    // Gospodarze jadą w kaskach Czerwonym (0) i Niebieskim (1), Goście w Białym (2) i Żółtym (3)!
    // Pola startowe (gates 0..3) rotują między seriami jak w prawdziwej tabeli biegowej Ekstraligi!
    const rot = (M.currentHeatNo + career.roundIdx) % 2;
    const homeGates = rot === 0 ? [0, 2] : [1, 3];
    const awayGates = rot === 0 ? [1, 3] : [0, 2];

    const myTeam = playerIsHome ? homeTeam : awayTeam;
    const oppTeam = playerIsHome ? awayTeam : homeTeam;

    const myTeammateName = myTeam.riders[(M.currentHeatNo + 1) % myTeam.riders.length];
    const oppRider1 = oppTeam.riders[M.currentHeatNo % oppTeam.riders.length];
    const oppRider2 = oppTeam.riders[(M.currentHeatNo + 2) % oppTeam.riders.length];

    const pStats = getPlayerCareerBikeStats();
    const mateSkill = 0.72 + (myTeam.strength / 100) * 0.25;
    const oppSkillBase = 0.72 + (oppTeam.strength / 100) * 0.27;

    const riders = [];

    if (playerIsHome) {
      // Gracz (Czerwony kask), Kolega z pary (Niebieski kask), 2 Gości (Biały, Żółty)
      riders.push({
        name: career.playerName, isPlayer: true, gate: homeGates[0], helmetColorIdx: 0,
        teamId: homeTeam.id, teamShort: homeTeam.short, teamColor: homeTeam.primaryColor, teamAccent: homeTeam.secondaryColor,
        bikeStats: pStats, aiSkill: 1.0
      });
      riders.push({
        name: myTeammateName, isPlayer: false, gate: homeGates[1], helmetColorIdx: 1,
        teamId: homeTeam.id, teamShort: homeTeam.short, teamColor: homeTeam.primaryColor, teamAccent: homeTeam.secondaryColor,
        bikeStats: { accel: 0.98, topSpeed: 0.98, clutchReaction: 0.97, cornerStability: 0.98 }, aiSkill: mateSkill
      });
      riders.push({
        name: oppRider1, isPlayer: false, gate: awayGates[0], helmetColorIdx: 2,
        teamId: awayTeam.id, teamShort: awayTeam.short, teamColor: awayTeam.primaryColor, teamAccent: awayTeam.secondaryColor,
        bikeStats: { accel: 1.0, topSpeed: 1.0, clutchReaction: 0.99, cornerStability: 0.99 }, aiSkill: oppSkillBase + 0.03
      });
      riders.push({
        name: oppRider2, isPlayer: false, gate: awayGates[1], helmetColorIdx: 3,
        teamId: awayTeam.id, teamShort: awayTeam.short, teamColor: awayTeam.primaryColor, teamAccent: awayTeam.secondaryColor,
        bikeStats: { accel: 0.97, topSpeed: 0.97, clutchReaction: 0.96, cornerStability: 0.98 }, aiSkill: oppSkillBase - 0.02
      });
    } else {
      // Gospodarze (Czerwony, Niebieski), Gracz jako Gość (Biały kask), Kolega z pary (Żółty kask)
      riders.push({
        name: oppRider1, isPlayer: false, gate: homeGates[0], helmetColorIdx: 0,
        teamId: homeTeam.id, teamShort: homeTeam.short, teamColor: homeTeam.primaryColor, teamAccent: homeTeam.secondaryColor,
        bikeStats: { accel: 1.01, topSpeed: 1.01, clutchReaction: 1.0, cornerStability: 1.0 }, aiSkill: oppSkillBase + 0.04 // atut własnego toru!
      });
      riders.push({
        name: oppRider2, isPlayer: false, gate: homeGates[1], helmetColorIdx: 1,
        teamId: homeTeam.id, teamShort: homeTeam.short, teamColor: homeTeam.primaryColor, teamAccent: homeTeam.secondaryColor,
        bikeStats: { accel: 0.98, topSpeed: 0.98, clutchReaction: 0.97, cornerStability: 0.98 }, aiSkill: oppSkillBase - 0.01
      });
      riders.push({
        name: career.playerName, isPlayer: true, gate: awayGates[0], helmetColorIdx: 2,
        teamId: awayTeam.id, teamShort: awayTeam.short, teamColor: awayTeam.primaryColor, teamAccent: awayTeam.secondaryColor,
        bikeStats: pStats, aiSkill: 1.0
      });
      riders.push({
        name: myTeammateName, isPlayer: false, gate: awayGates[1], helmetColorIdx: 3,
        teamId: awayTeam.id, teamShort: awayTeam.short, teamColor: awayTeam.primaryColor, teamAccent: awayTeam.secondaryColor,
        bikeStats: { accel: 0.97, topSpeed: 0.97, clutchReaction: 0.97, cornerStability: 0.98 }, aiSkill: mateSkill
      });
    }

    riders.sort((a, b) => a.gate - b.gate);

    const ctxObj = window.SpeedwayEngine.startHeat({
      heatNumber: M.currentHeatNo,
      modeLabel: `Ekstraliga • Kolejka ${M.roundNo}/14`,
      scoreBanner: `${homeTeam.short} ${M.homePts} : ${M.awayPts} ${awayTeam.short}`,
      stadiumId: M.stadiumId,
      surfaceId: M.surfaceId,
      weatherId: M.weatherId,
      homeTeam,
      awayTeam,
      persistentTrackLayer: session.sharedRenderCtx?.trackLayer || null,
      persistentGripGrid: session.sharedRenderCtx?.gripGrid || null,
      persistentCrowd: session.sharedRenderCtx?.crowd || null,
      riders
    }, async (summary) => {
      let heatHome = 0;
      let heatAway = 0;
      let pEarnedPts = 0;

      summary.results.forEach((r) => {
        if (r.teamId === M.homeTeamId) heatHome += r.points;
        else heatAway += r.points;
        if (r.isPlayer) pEarnedPts = r.points;
      });

      M.homePts += heatHome;
      M.awayPts += heatAway;
      M.playerMatchPts += pEarnedPts;
      M.playerHeatsRidden += 1;
      career.careerPointsTotal += pEarnedPts;
      career.careerHeatsTotal += 1;

      // Wypłata za punkty od razu do budżetu warsztatowego
      const heatPay = pEarnedPts * career.payPerPoint;
      career.cash += heatPay;
      career.reputation += pEarnedPts;

      M.heatLogs.unshift(
        `Bieg ${M.currentHeatNo}: ${homeTeam.short} ${heatHome}:${heatAway} ${awayTeam.short} (Ty: ${pEarnedPts} pkt, +${heatPay} zł)`
      );

      M.currentHeatNo++;
      if (M.currentHeatNo > 15) {
        await finalizeCareerMatch(M);
      } else {
        saveCareerState();
      }

      notifyUi();
      if (onHeatEndModal) {
        onHeatEndModal(summary, {
          type: M.finished ? 'career_match_finished' : 'career_heat_step',
          match: M,
          heatHome,
          heatAway,
          heatPay
        });
      }
    });

    session.sharedRenderCtx = ctxObj;
  }

  function simulateTeammateLeagueHeat(M, homeTeam, awayTeam) {
    // Atut własnego toru (+3 do siły gospodarzy)
    const hPow = homeTeam.strength + 3 + (Math.random() - 0.5) * 22;
    const aPow = awayTeam.strength + (Math.random() - 0.5) * 22;
    const diff = hPow - aPow;

    let hPts = 3, aPts = 3;
    if (diff > 11) { hPts = 5; aPts = 1; }
    else if (diff > 3.5) { hPts = 4; aPts = 2; }
    else if (diff < -11) { hPts = 1; aPts = 5; }
    else if (diff < -3.5) { hPts = 2; aPts = 4; }

    M.homePts += hPts;
    M.awayPts += aPts;
    M.heatLogs.unshift(`Bieg ${M.currentHeatNo} (koledzy): ${homeTeam.short} ${hPts}:${aPts} ${awayTeam.short}`);
  }

  async function finalizeCareerMatch(M) {
    if (M.finished) return;
    M.finished = true;

    const D = window.SpeedwayData;
    const homeTeam = D.getTeamById(M.homeTeamId);
    const awayTeam = D.getTeamById(M.awayTeamId);

    // 1. Zapisz wynik naszego meczu w tabeli Ekstraligi
    recordMatchInStandings(M.homeTeamId, M.awayTeamId, M.homePts, M.awayPts);

    // 2. Rozlicz pozostałe 3 mecze tej kolejki Ekstraligi w tle!
    const roundPairs = career.schedule[career.roundIdx] || [];
    roundPairs.forEach((pair) => {
      if (pair.home === M.homeTeamId && pair.away === M.awayTeamId) return;
      const tH = D.getTeamById(pair.home);
      const tA = D.getTeamById(pair.away);
      const diff = (tH.strength + 3 - tA.strength) * 0.45 + (Math.random() - 0.5) * 14;
      const hScore = Math.max(28, Math.min(62, Math.round(45 + diff)));
      const aScore = 90 - hScore;
      recordMatchInStandings(tH.id, tA.id, hScore, aScore);
    });

    // Premia za zwycięstwo drużyny gracza
    const playerIsHome = career.teamId === M.homeTeamId;
    const myScore = playerIsHome ? M.homePts : M.awayPts;
    const oppScore = playerIsHome ? M.awayPts : M.homePts;
    let bonusMsg = '';

    if (myScore > oppScore) {
      career.cash += career.winTeamBonus;
      career.reputation += 5;
      bonusMsg = ` Zwycięstwo drużyny (+${career.winTeamBonus} zł premii)!`;
    } else if (myScore === oppScore) {
      const halfBonus = Math.round(career.winTeamBonus * 0.5);
      career.cash += halfBonus;
      bonusMsg = ` Remis meczowy (+${halfBonus} zł premii).`;
    }

    addCareerLog(
      `Kolejka ${M.roundNo}/14: ${homeTeam.name} ${M.homePts}:${M.awayPts} ${awayTeam.name} — Twój dorobek: ${M.playerMatchPts} pkt (${M.playerHeatsRidden} startów).${bonusMsg}`
    );

    career.roundIdx += 1;

    // Sprawdź koniec 14-rundowego sezonu zasadniczego Ekstraligi!
    if (career.roundIdx >= career.schedule.length) {
      career.seasonFinished = true;
      const table = getSortedLeagueStandings();
      const myPlace = table.findIndex(row => row.teamId === career.teamId) + 1;
      const medalPrize = myPlace === 1 ? 3500 : (myPlace === 2 ? 2200 : (myPlace === 3 ? 1400 : 500));
      career.cash += medalPrize;

      addCareerLog(
        `🏆 KONIEC SEZONU ${career.season}! Twój klub kończy Ekstraligę na ${myPlace}. miejscu (+${medalPrize} zł nagrody sezonowej)!`
      );

      const seasonScore = career.careerPointsTotal * 45 + (9 - myPlace) * 250 + career.reputation * 8;
      await submitHubScore('ekstraliga_career', myPlace <= 3 ? 'win' : 'finish', seasonScore, {
        season: career.season,
        teamPlace: myPlace,
        careerPoints: career.careerPointsTotal
      });
    } else {
      // Zapis cząstkowego rekordu kariery do rankingu po dobrym meczu (np. komplet 15 pkt!)
      const matchRating = M.playerMatchPts * 110 + (myScore > oppScore ? 250 : 0);
      await submitHubScore('ekstraliga_match', myScore > oppScore ? 'win' : 'finish', matchRating, {
        round: M.roundNo,
        points: M.playerMatchPts
      });
    }

    saveCareerState();
  }

  function recordMatchInStandings(homeId, awayId, homePts, awayPts) {
    const sH = career.standings[homeId];
    const sA = career.standings[awayId];
    if (!sH || !sA) return;

    sH.played += 1;
    sA.played += 1;
    sH.smallPtsFor += homePts;
    sH.smallPtsAgainst += awayPts;
    sA.smallPtsFor += awayPts;
    sA.smallPtsAgainst += homePts;

    if (homePts > awayPts) {
      sH.wins += 1;
      sH.matchPts += 2;
      sA.losses += 1;
    } else if (awayPts > homePts) {
      sA.wins += 1;
      sA.matchPts += 2;
      sH.losses += 1;
    } else {
      sH.draws += 1;
      sA.draws += 1;
      sH.matchPts += 1;
      sA.matchPts += 1;
    }
  }

  function getSortedLeagueStandings() {
    const D = window.SpeedwayData;
    return Object.values(career.standings)
      .map(row => ({
        ...row,
        team: D.getTeamById(row.teamId),
        diff: row.smallPtsFor - row.smallPtsAgainst
      }))
      .sort((a, b) => {
        if (b.matchPts !== a.matchPts) return b.matchPts - a.matchPts;
        if (b.diff !== a.diff) return b.diff - a.diff;
        return b.smallPtsFor - a.smallPtsFor;
      });
  }

  function getAveragePerHeat() {
    if (!career.careerHeatsTotal) return '0.00';
    return (career.careerPointsTotal / career.careerHeatsTotal).toFixed(2);
  }

  function onUiUpdate(fn) {
    uiRefreshHandler = fn;
  }

  function notifyUi() {
    if (typeof uiRefreshHandler === 'function') uiRefreshHandler();
  }

  // =========================================================================
  // 1. WYSTAWIENIE GLOBALNEGO API `window.SpeedwayCareer`
  // =========================================================================
  window.SpeedwayCareer = {
    getCareer: () => career,
    getSession: () => session,
    getBestScore,
    getPlayerCareerBikeStats,
    getAveragePerHeat,
    getSortedLeagueStandings,
    getCurrentLeagueFixture,
    getTournamentStandings,
    buyOrEquipBike,
    buyPartUpgrade,
    startNewCareer,
    startNextCareerSeason,
    launchQuickHeat,
    startTournament,
    playNextTournamentStep,
    beginCareerLeagueMatch,
    playNextCareerMatchHeat,
    onUiUpdate
  };

  // =========================================================================
  // 2. MOSTEK INTEGRACYJNY ANDREW HUB (`window.__hubBridge`)
  // =========================================================================
  window.__hubBridge = {
    read: function () {
      const team = window.SpeedwayData.getTeamById(career.teamId);
      return {
        finished: false,
        active: career.careerHeatsTotal > 0 || career.roundIdx > 0 || career.cash !== 950,
        summary: `Sezon ${career.season} (${team.short}) • Kolejka ${Math.min(14, career.roundIdx + 1)}/14 • Śr. ${getAveragePerHeat()} pkt/bieg • ${career.cash} zł`,
        payload: {
          career
        }
      };
    },
    restore: function (_, data) {
      if (!data || !data.career) return false;
      const def = createDefaultCareer(data.career.playerName, data.career.teamId);
      career = {
        ...def,
        ...data.career,
        upgrades: { ...def.upgrades, ...(data.career.upgrades || {}) }
      };
      session.leagueMatch = null;
      session.tournament = null;
      saveCareerState();
      notifyUi();
      return true;
    }
  };
})();
