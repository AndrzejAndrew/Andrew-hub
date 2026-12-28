// Fabryka grafiki 2D Canvas, warstwy śladów na torze, żywych trybun, podprowadzających, flag oraz dźwięku WebAudio
window.SpeedwayModels = (function () {
  // =========================================================================
  // 1. SYNTEZATOR DŹWIĘKU WEBAUDIO (warkot 500ccm, szpryca, taśma, wrzava kibiców)
  // =========================================================================
  let audioCtx = null;
  let soundEnabled = true;
  let engineNode = null;
  let engineGain = null;
  let crowdNoiseNode = null;
  let crowdGain = null;

  function ensureAudio() {
    if (!soundEnabled) return null;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function setSoundEnabled(on) {
    soundEnabled = !!on;
    if (!soundEnabled && engineGain && audioCtx) {
      engineGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.05);
    }
    if (!soundEnabled && crowdGain && audioCtx) {
      crowdGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.08);
    }
    return soundEnabled;
  }

  function isSoundEnabled() {
    return soundEnabled;
  }

  // Ciągły syntezator silnika żużlowego (modulowany obrotami i uślizgiem koła) + szum stadionu
  function startContinuousAudio() {
    const ctx = ensureAudio();
    if (!ctx) return;

    if (!engineNode) {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.value = 62;
      osc2.frequency.value = 124;

      filter.type = 'lowpass';
      filter.frequency.value = 420;
      filter.Q.value = 3.2;

      gain.gain.value = 0.0001;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc1.start();
      osc2.start();
      engineNode = { osc1, osc2, filter };
      engineGain = gain;
    }

    if (!crowdNoiseNode) {
      const bufSize = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.5;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 680;
      band.Q.value = 0.85;

      const gain = ctx.createGain();
      gain.gain.value = 0.0001;

      src.connect(band);
      band.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      crowdNoiseNode = { src, band };
      crowdGain = gain;
    }
  }

  function updateContinuousAudio(active, rpmNorm, slideNorm, crowdExcitement) {
    if (!audioCtx || !engineNode || !engineGain) return;
    const now = audioCtx.currentTime;

    if (!soundEnabled || !active) {
      engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
      if (crowdGain) crowdGain.gain.setTargetAtTime(0.0001, now, 0.12);
      return;
    }

    // Charakterystyczny gardłowy warkot 500ccm na metanolu
    const baseFreq = 54 + rpmNorm * 112 + Math.sin(now * 44) * (2.5 + slideNorm * 4);
    engineNode.osc1.frequency.setTargetAtTime(baseFreq, now, 0.03);
    engineNode.osc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.03);
    engineNode.filter.frequency.setTargetAtTime(340 + rpmNorm * 950 + slideNorm * 320, now, 0.04);
    engineGain.gain.setTargetAtTime(0.022 + rpmNorm * 0.028, now, 0.04);

    if (crowdGain && crowdNoiseNode) {
      const exc = Math.max(0, Math.min(1.5, crowdExcitement || 0.2));
      crowdNoiseNode.band.frequency.setTargetAtTime(520 + exc * 460, now, 0.12);
      crowdGain.gain.setTargetAtTime(0.007 + exc * 0.026, now, 0.12);
    }
  }

  function playSfx(kind) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (kind === 'siren') {
      // Syrena w parku maszyn / 2 minuty
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(440, now);
      o.frequency.linearRampToValueAtTime(680, now + 0.32);
      o.frequency.linearRampToValueAtTime(520, now + 0.62);
      g.gain.setValueAtTime(0.04, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      o.connect(g); g.connect(ctx.destination);
      o.start(now); o.stop(now + 0.67);
    } else if (kind === 'green_light') {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(520, now);
      g.gain.setValueAtTime(0.04, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      o.connect(g); g.connect(ctx.destination);
      o.start(now); o.stop(now + 0.2);
    } else if (kind === 'tape_up') {
      // Strzał zamka maszyny startowej!
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(880, now);
      o.frequency.exponentialRampToValueAtTime(1320, now + 0.12);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      o.connect(g); g.connect(ctx.destination);
      o.start(now); o.stop(now + 0.18);
    } else if (kind === 'tape_break' || kind === 'exclusion') {
      // Alarm wykluczenia (taśma / przekroczenie kredy / upadek)
      for (let i = 0; i < 2; i++) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(240 - i * 45, now + i * 0.16);
        g.gain.setValueAtTime(0.05, now + i * 0.16);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.15);
        o.connect(g); g.connect(ctx.destination);
        o.start(now + i * 0.16); o.stop(now + i * 0.16 + 0.16);
      }
    } else if (kind === 'fence_hit' || kind === 'bike_clash') {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(kind === 'fence_hit' ? 125 : 185, now);
      o.frequency.exponentialRampToValueAtTime(55, now + 0.12);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      o.connect(g); g.connect(ctx.destination);
      o.start(now); o.stop(now + 0.15);
    } else if (kind === 'finish_flag') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, now + idx * 0.08);
        g.gain.setValueAtTime(0.045, now + idx * 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.22);
        o.connect(g); g.connect(ctx.destination);
        o.start(now + idx * 0.08); o.stop(now + idx * 0.08 + 0.24);
      });
    }
  }

  // =========================================================================
  // 2. OFFSCREEN CANVAS TORU I TRWAŁYCH ŚLADÓW OPON (KOLEINY + ODSYP / RYSY LODU)
  // =========================================================================
  function buildContourPath(ctx, points) {
    if (!points || !points.length) return;
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.closePath();
  }

  function createTrackLayer(geo, surface) {
    // Rozmiar bufora offscreenowego obejmuje sam pas owalu z lekkim marginesem
    const pad = 28;
    const maxR = Math.max(geo.radiusLeft, geo.radiusRight) + geo.trackWidth + pad;
    const halfW = geo.straightHalf + maxR;
    const halfH = maxR;

    const scale = 1.5; // wyższa ostrość śladów opon przy zoomie
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(halfW * 2 * scale);
    canvas.height = Math.ceil(halfH * 2 * scale);

    const ctx = canvas.getContext('2d');

    function worldToLayer(wx, wy) {
      return {
        x: (wx + halfW) * scale,
        y: (wy + halfH) * scale
      };
    }

    // Inicjalne malowanie świeżo równanej nawierzchni (po ciągniku z broną!)
    function resetSurface() {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.translate(halfW * scale, halfH * scale);
      ctx.scale(scale, scale);

      // Przycięcie (clip) ściśle do pierścienia toru (między kredą a bandą) — reguła evenodd
      ctx.beginPath();
      buildContourPath(ctx, geo.outerContour);
      buildContourPath(ctx, geo.innerContour);
      ctx.clip('evenodd');

      // Kolor bazowy nawierzchni
      ctx.fillStyle = surface.colorBase;
      ctx.fillRect(-halfW, -halfH, halfW * 2, halfH * 2);

      // Delikatnie jaśniejszy/luźniejszy pas odsypu pod samą zewnętrzną bandą („szeroka”)
      ctx.strokeStyle = surface.colorCushion;
      ctx.lineWidth = 13;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      buildContourPath(ctx, geo.outerContour);
      ctx.stroke();

      // Ślady po równaniu toru ciągnikiem (równoległe kręgi wzdłuż owalu)
      ctx.globalAlpha = surface.isIce ? 0.22 : 0.16;
      for (let f = 0.12; f < 0.95; f += 0.14) {
        ctx.strokeStyle = f % 0.28 < 0.14 ? surface.colorGroove : surface.colorCushion;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let s = 0; s <= 120; s++) {
          const pt = geo.getPointAtProgress(s / 120, f);
          if (s === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath();
        ctx.stroke();
      }

      // Ziarnistość żużla (granit/sjenit/kopa) albo połysk tafli lodowej
      const grainCount = surface.isIce ? 900 : 4200;
      for (let i = 0; i < grainCount; i++) {
        const gx = (Math.random() * 2 - 1) * (geo.straightHalf + maxR - pad);
        const gy = (Math.random() * 2 - 1) * (maxR - pad);
        if (surface.isIce) {
          ctx.fillStyle = Math.random() > 0.4 ? 'rgba(255,255,255,0.35)' : 'rgba(125,211,252,0.28)';
          ctx.fillRect(gx, gy, 3.5, 1.2);
        } else {
          ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(255,245,230,0.12)';
          ctx.fillRect(gx, gy, 1.8, 1.8);
        }
      }

      // 4 pola startowe namalowane kredą przed taśmą
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.2;
      for (let gate = 1; gate <= 3; gate++) {
        const frac = gate / 4;
        const pA = geo.sampleAtOffset('bottom', 0.34, geo.trackWidth * frac);
        const pB = geo.sampleAtOffset('bottom', 0.27, geo.trackWidth * frac);
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();
      }

      ctx.restore();
    }

    // Wypalanie trwałego śladu tylnego i przedniego koła w każdym kroku fizyki!
    function stampTireMark(prevX, prevY, currX, currY, rearWheelAngle, slideIntensity, wearMult = 1) {
      ctx.save();
      ctx.translate(halfW * scale, halfH * scale);
      ctx.scale(scale, scale);

      // Główna ciemna koleina (lub biała rysa od kolców na lodzie!)
      const alpha = Math.min(0.42, (0.09 + slideIntensity * 0.19) * surface.wearRate * wearMult);
      ctx.strokeStyle = surface.colorGroove;
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.lineWidth = 2.6 + slideIntensity * 3.4;

      ctx.beginPath();
      ctx.moveTo(prevX, prevY);
      ctx.lineTo(currX, currY);
      ctx.stroke();

      // Wyrzucany na zewnątrz łuku odsyp (luźna „kopa” / śnieżny pył) przy jeździe ślizgiem!
      if (slideIntensity > 0.22 && Math.random() < 0.65) {
        const outX = currX - Math.cos(rearWheelAngle) * (3.5 + Math.random() * 5);
        const outY = currY - Math.sin(rearWheelAngle) * (3.5 + Math.random() * 5);
        ctx.fillStyle = surface.isIce ? '#ffffff' : surface.colorCushion;
        ctx.globalAlpha = Math.min(0.35, slideIntensity * 0.25);
        ctx.beginPath();
        ctx.arc(outX, outY, 1.3 + Math.random() * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    resetSurface();

    return {
      canvas,
      halfW,
      halfH,
      scale,
      worldToLayer,
      resetSurface,
      stampTireMark
    };
  }

  // =========================================================================
  // 3. GENERATOR ŻYWEJ PUBLICZNOŚCI NA TRYBUNACH (DOPASOWANY DO 11 STADIONÓW)
  // =========================================================================
  function buildCrowd(geo, homeTeam, awayTeam) {
    const st = geo.stadium;
    const style = st.standsStyle;
    const fans = [];
    const flags = [];

    // Liczba renderowanych sylwetek kibiców przeskalowana tak, by utrzymać płynne 60-144 FPS
    const visualCount =
      style === 'national_double_deck' ? 920 :
      style === 'club_full_oval' ? 620 :
      style === 'club_modern_roof' ? 560 :
      style === 'winter_snow_stands' ? 340 :
      style === 'municipal_bowl' ? 360 :
      style === 'municipal_single_roof' ? 250 :
      style === 'wooden_benches' ? 120 : 75;

    const homeColors = [homeTeam.primaryColor, homeTeam.secondaryColor, '#e2e8f0', '#334155'];
    const awayColors = [awayTeam.primaryColor, awayTeam.secondaryColor, '#f8fafc'];

    // Klatka gości znajduje się tradycyjnie na wyjściu z 2. łuku (progress ~ 0.80..0.90)
    for (let i = 0; i < visualCount; i++) {
      let prog = Math.random();

      // Na torach podwórkowych i miejskich z 1 trybuną grupujemy kibiców głównie wzdłuż prostych!
      if (style === 'embankment_cars') {
        prog = Math.random() < 0.72 ? (Math.random() * 0.24 - 0.08 + 1) % 1 : (0.42 + Math.random() * 0.22);
      } else if (style === 'wooden_benches' || style === 'municipal_single_roof') {
        const r = Math.random();
        if (r < 0.58) prog = (0.90 + Math.random() * 0.22) % 1; // trybuna główna na prostej startowej
        else if (r < 0.88) prog = 0.40 + Math.random() * 0.24;  // przeciwległa prosta
        else prog = Math.random();
      }

      const pt = geo.getPointAtProgress(prog, 1.0);
      const pr = geo.projectPoint(pt.x, pt.y);

      const maxRows =
        style === 'national_double_deck' ? 9 :
        (style === 'club_full_oval' || style === 'club_modern_roof') ? 6 :
        (style === 'municipal_bowl' || style === 'winter_snow_stands') ? 4 :
        style === 'municipal_single_roof' ? 4 : 2;

      const row = Math.floor(Math.random() * maxRows);
      // Na Stadionie Narodowym przerwa (promenada) między 1. a 2. piętrem trybun
      const deckGap = (style === 'national_double_deck' && row >= 5) ? 14 : 0;
      const distFromFence = 14 + row * 7.2 + deckGap + (Math.random() - 0.5) * 2.2;

      const fx = pt.x + pr.normalX * distFromFence;
      const fy = pt.y + pr.normalY * distFromFence;

      const isAwaySector = prog >= 0.78 && prog <= 0.89;
      const palette = isAwaySector ? awayColors : homeColors;
      const shirtColor = palette[Math.floor(Math.random() * palette.length)];
      const hasScarf = Math.random() < (style.startsWith('backyard') ? 0.2 : 0.48);

      fans.push({
        x: fx,
        y: fy,
        prog,
        nx: pr.normalX,
        ny: pr.normalY,
        shirt: shirtColor,
        scarf: isAwaySector ? awayTeam.primaryColor : homeTeam.primaryColor,
        hasScarf,
        phase: Math.random() * Math.PI * 2,
        jumpSpeed: 5.5 + Math.random() * 4.5
      });

      // Co kilkudziesięciu kibiców dajemy dużą flagę sektorową na kiju
      if (Math.random() < (style === 'national_double_deck' || style.startsWith('club') ? 0.045 : 0.025)) {
        flags.push({
          x: fx,
          y: fy,
          c1: isAwaySector ? awayTeam.primaryColor : homeTeam.primaryColor,
          c2: isAwaySector ? awayTeam.secondaryColor : homeTeam.secondaryColor,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    return { fans, flags };
  }

  // =========================================================================
  // 4. RYSOWANIE STADIONU, TRYBUN, TELEBIMÓW, MURAWY, BAND I KIBICÓW
  // =========================================================================
  function drawExpandedContour(ctx, geo, extraOffset, steps = 36) {
    const W = geo.trackWidth + extraOffset;
    ctx.beginPath();
    const p0 = geo.sampleAtOffset('bottom', 0, W);
    ctx.moveTo(p0.x, p0.y);
    const p1 = geo.sampleAtOffset('bottom', 1, W);
    ctx.lineTo(p1.x, p1.y);
    for (let i = 1; i <= steps; i++) {
      const p = geo.sampleAtOffset('left_turn', i / steps, W);
      ctx.lineTo(p.x, p.y);
    }
    const p2 = geo.sampleAtOffset('top', 1, W);
    ctx.lineTo(p2.x, p2.y);
    for (let i = 1; i <= steps; i++) {
      const p = geo.sampleAtOffset('right_turn', i / steps, W);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
  }

  function drawStadiumBase(ctx, geo, crowd, surface, weather, timeSec, crowdState, matchInfo) {
    const st = geo.stadium;
    const style = st.standsStyle;

    // 1. Tło wokół obiektu (las/żwirownia dla podwórkowych, beton miejski dla aren, śnieg dla lodu)
    ctx.save();
    const bgFill =
      st.tier === 'ice_bonus' ? '#cbd5e1' :
      st.tier === 'backyard' ? '#1e331a' :
      st.tier === 'municipal' ? '#1e293b' : '#0f172a';
    ctx.fillStyle = bgFill;
    ctx.fillRect(-geo.worldHalfW - 120, -geo.worldHalfH - 120, (geo.worldHalfW + 120) * 2, (geo.worldHalfH + 120) * 2);

    // 2. Konstrukcja trybun zależna od klasy stadionu
    if (style === 'national_double_deck') {
      // Gigantyczna dwupoziomowa korona PGE Kolosu Narodowego
      drawExpandedContour(ctx, geo, 96);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#dc2626'; // biało-czerwona elewacja
      ctx.stroke();

      drawExpandedContour(ctx, geo, 52);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#475569';
      ctx.stroke();
    } else if (style === 'club_full_oval' || style === 'club_modern_roof') {
      drawExpandedContour(ctx, geo, 64);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#334155';
      ctx.stroke();

      // Stopnie sektorów betonowych
      for (let step = 16; step <= 54; step += 12) {
        drawExpandedContour(ctx, geo, step);
        ctx.strokeStyle = 'rgba(148,163,184,0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    } else if (style === 'municipal_bowl' || style === 'winter_snow_stands') {
      drawExpandedContour(ctx, geo, 46);
      ctx.fillStyle = style === 'winter_snow_stands' ? '#e2e8f0' : '#293548';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = style === 'winter_snow_stands' ? '#94a3b8' : '#475569';
      ctx.stroke();
    } else if (style === 'municipal_single_roof') {
      // Wał ziemny dookoła + betonowa trybuna główna na dole
      drawExpandedContour(ctx, geo, 34);
      ctx.fillStyle = '#2b4225';
      ctx.fill();

      const pA = geo.sampleAtOffset('bottom', 0.05, geo.trackWidth + 10);
      const pB = geo.sampleAtOffset('bottom', 0.95, geo.trackWidth + 10);
      ctx.save();
      ctx.translate((pA.x + pB.x) * 0.5, (pA.y + pB.y) * 0.5 + 18);
      ctx.rotate(geo.alpha);
      ctx.fillStyle = '#334155';
      ctx.fillRect(-geo.straightHalf * 0.9, -16, geo.straightHalf * 1.8, 34);
      ctx.restore();
    } else {
      // Tory podwórkowe: zielono-ziemne skarpy, zaparkowane auta kibiców i drewniane ławy
      drawExpandedContour(ctx, geo, 28);
      ctx.fillStyle = '#2d4c22';
      ctx.fill();

      if (style === 'embankment_cars') {
        // Kilka zaparkowanych aut przy siatce na przeciwległej prostej (klimat treningu na żwirowni!)
        const carColors = ['#dc2626', '#2563eb', '#eab308', '#cbd5e1'];
        for (let c = 0; c < 4; c++) {
          const cp = geo.sampleAtOffset('top', 0.2 + c * 0.2, geo.trackWidth + 24);
          ctx.save();
          ctx.translate(cp.x, cp.y);
          ctx.rotate(cp.tangentAngle + 0.25);
          ctx.fillStyle = carColors[c % carColors.length];
          ctx.fillRect(-10, -5.5, 20, 11);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(-5, -4.5, 10, 9);
          ctx.restore();
        }
      }
    }

    // 3. Pas bezpieczeństwa za bandą
    drawExpandedContour(ctx, geo, 10);
    ctx.fillStyle = st.tier === 'ice_bonus' ? '#f1f5f9' : '#374151';
    ctx.fill();

    // 4. ŻYWA PUBLICZNOŚĆ (fala meksykańska, podskoki przy ataku, szaliki i flagi!)
    const excitement = crowdState?.excitement ?? 0.25; // 0..1.4
    const waveAngle = (timeSec * 1.85) % 1;            // pozycja fali meksykańskiej wokół owalu [0..1)
    const doWave = (crowdState?.waveActive || excitement > 0.65);

    if (crowd && crowd.fans) {
      for (let i = 0; i < crowd.fans.length; i++) {
        const f = crowd.fans[i];
        // Odległość kątowa kibica od grzbietu meksykańskiej fali
        let dWave = Math.abs(f.prog - waveAngle);
        if (dWave > 0.5) dWave = 1 - dWave;
        const waveBoost = doWave && dWave < 0.09 ? Math.cos((dWave / 0.09) * (Math.PI / 2)) * 4.5 : 0;

        const bounce = Math.sin(timeSec * (f.jumpSpeed + excitement * 7) + f.phase) * (0.6 + excitement * 2.4) + waveBoost;
        const fx = f.x + f.nx * Math.max(0, bounce * 0.6);
        const fy = f.y + f.ny * Math.max(0, bounce * 0.6);

        // Ramiona / koszulka kibica
        ctx.fillStyle = f.shirt;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.7 + (waveBoost > 1 ? 0.6 : 0), 0, Math.PI * 2);
        ctx.fill();

        // Głowa
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(fx, fy - 0.5, 1.35, 0, Math.PI * 2);
        ctx.fill();

        // Uniesiony szalik klubowy nad głową podczas dopingu lub fali!
        if (f.hasScarf && (excitement > 0.45 || waveBoost > 1.2)) {
          const sway = Math.sin(timeSec * 9 + f.phase) * 2.2;
          ctx.strokeStyle = f.scarf;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(fx - 3 + sway * 0.3, fy - 2.6);
          ctx.lineTo(fx + 3 + sway * 0.3, fy - 2.6);
          ctx.stroke();
        }
      }

      // Powiewające flagi klubowe na sektorach
      const wind = weather?.windStrength ?? 0.35;
      for (const fl of crowd.flags) {
        const wave = Math.sin(timeSec * (6 + wind * 6) + fl.phase) * (4 + excitement * 4);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(fl.x, fl.y);
        ctx.lineTo(fl.x + 8, fl.y - 9);
        ctx.stroke();

        ctx.fillStyle = fl.c1;
        ctx.beginPath();
        ctx.moveTo(fl.x + 8, fl.y - 9);
        ctx.lineTo(fl.x + 17 + wave * 0.5, fl.y - 7 + wave * 0.3);
        ctx.lineTo(fl.x + 15 + wave * 0.5, fl.y - 2 + wave * 0.3);
        ctx.lineTo(fl.x + 6, fl.y - 4);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = fl.c2;
        ctx.fillRect(fl.x + 9, fl.y - 7, 4, 2.5);
      }
    }

    // Półprzezroczysty dach nad trybunami dla Moto-Twierdzy, Stadionu Miejskiego (1 trybuna) i Narodowego
    if (style === 'club_modern_roof' || style === 'national_double_deck') {
      ctx.save();
      drawExpandedContour(ctx, geo, style === 'national_double_deck' ? 100 : 66);
      drawExpandedContour(ctx, geo, style === 'national_double_deck' ? 38 : 26);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.11)';
      ctx.fill('evenodd');
      ctx.restore();
    } else if (style === 'municipal_single_roof') {
      const pA = geo.sampleAtOffset('bottom', 0.08, geo.trackWidth + 24);
      const pB = geo.sampleAtOffset('bottom', 0.92, geo.trackWidth + 24);
      ctx.save();
      ctx.translate((pA.x + pB.x) * 0.5, (pA.y + pB.y) * 0.5 + 16);
      ctx.rotate(geo.alpha);
      ctx.fillStyle = 'rgba(203, 213, 225, 0.24)';
      ctx.fillRect(-geo.straightHalf * 0.85, -14, geo.straightHalf * 1.7, 28);
      ctx.restore();
    }

    // 5. MURAWA WEWNĄTRZ TORU (INFIELD)
    ctx.beginPath();
    buildContourPath(ctx, geo.innerContour);
    ctx.fillStyle = st.infieldColor;
    ctx.fill();

    // Pasy koszonej trawy na murawie (lub ślady ratraka/tafli na lodzie)
    ctx.save();
    ctx.beginPath();
    buildContourPath(ctx, geo.innerContour);
    ctx.clip();

    if (st.tier === 'ice_bonus') {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      const stripeW = 24;
      for (let sx = -geo.worldHalfW; sx < geo.worldHalfW; sx += stripeW * 2) {
        ctx.fillRect(sx, -geo.worldHalfH, stripeW, geo.worldHalfH * 2);
      }
    }

    // Duży logotyp / nazwa stadionu lub wynik meczu malowany na środku murawy (oraz telebim na Narodowym!)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (st.tier === 'national') {
      // Centralny telebim / baner LED na murawie PGE Kolosu
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-95, -34, 190, 68, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 13px Inter, system-ui, sans-serif';
      ctx.fillText('🏆 PGE KOLOS NARODOWY', 0, -14);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 18px Inter, system-ui, sans-serif';
      ctx.fillText(matchInfo?.scoreBanner || 'GRAND PRIX SPEEDWAY', 0, 10);
    } else if (st.tier !== 'backyard') {
      ctx.fillStyle = st.tier === 'ice_bonus' ? 'rgba(15,23,42,0.32)' : 'rgba(255,255,255,0.16)';
      ctx.font = 'bold 18px Inter, system-ui, sans-serif';
      ctx.fillText(st.name.toUpperCase(), 0, -8);
      if (matchInfo?.scoreBanner) {
        ctx.font = 'bold 13px Inter, system-ui, sans-serif';
        ctx.fillText(matchInfo.scoreBanner, 0, 13);
      }
    }
    ctx.restore();

    ctx.restore();
  }

  // Nakładanie warstwy nawierzchni ze śladami + białej kredy, dmuchanych band i linii startu
  function drawTrackAndFences(ctx, geo, trackLayer) {
    const st = geo.stadium;

    // 1. Offscreen Canvas z aktualnie wyjeżdżonymi śladami i koleinami!
    ctx.drawImage(
      trackLayer.canvas,
      -trackLayer.halfW,
      -trackLayer.halfH,
      trackLayer.halfW * 2,
      trackLayer.halfH * 2
    );

    // 2. Wewnętrzny krawężnik („KREDA”) — jej przekroczenie oboma kołami wyklucza!
    ctx.save();
    ctx.beginPath();
    buildContourPath(ctx, geo.innerContour);
    ctx.strokeStyle = st.tier === 'ice_bonus' ? '#ef4444' : '#f8fafc';
    ctx.lineWidth = 3.0;
    ctx.stroke();

    // Biało-czerwone znaczniki wierzchołków łuków na krawężniku
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = st.tier === 'ice_bonus' ? '#ffffff' : '#dc2626';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. Zewnętrzna banda (drewniane deski na podwórkowych vs biało-czerwone dmuchane bandy Air-Fence na łukach!)
    ctx.beginPath();
    buildContourPath(ctx, geo.outerContour);
    ctx.strokeStyle = st.airFence ? '#e2e8f0' : '#78350f';
    ctx.lineWidth = st.airFence ? 4.5 : 5.5;
    ctx.stroke();

    if (st.airFence) {
      // Dmuchane moduły Air-Fence (czerwono-białe poduszki na obu wirażach!)
      const drawAirModules = (pts) => {
        for (let i = 0; i < pts.length - 1; i++) {
          ctx.strokeStyle = i % 2 === 0 ? '#dc2626' : '#f8fafc';
          ctx.lineWidth = 6.2;
          ctx.beginPath();
          ctx.moveTo(pts[i].x, pts[i].y);
          ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
          ctx.stroke();
        }
      };
      drawAirModules(geo.airFenceLeft);
      drawAirModules(geo.airFenceRight);
    } else {
      // Stare opony na łukach toru podwórkowego
      for (const turn of ['left_turn', 'right_turn']) {
        for (let i = 0; i <= 18; i++) {
          const tp = geo.sampleAtOffset(turn, i / 18, geo.trackWidth + 3.5);
          ctx.fillStyle = '#111827';
          ctx.beginPath();
          ctx.arc(tp.x, tp.y, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 4. Biała linia startu/mety pod taśmą + szachownica na krawędzi mety
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(geo.tapeInner.x, geo.tapeInner.y);
    ctx.lineTo(geo.tapeOuter.x, geo.tapeOuter.y);
    ctx.stroke();

    // Wieża sędziowska przy linii mety (po zewnętrznej stronie prostej startowej)
    const towerX = geo.tapeOuter.x + geo.startNormal.x * 13;
    const towerY = geo.tapeOuter.y + geo.startNormal.y * 13;
    ctx.fillStyle = st.tier === 'backyard' ? '#78350f' : '#0f172a';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(towerX - 11, towerY - 7, 22, 14, 3);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  // =========================================================================
  // 5. DZIEWCZYNY PODPROWADZAJĄCE (GRID GIRLS) Z TABLICĄ NUMERU BIEGU!
  // =========================================================================
  // phaseProgress: 0 = stoją na środku toru przed motocyklami i prezentują numer biegu kibicom;
  // 0..1 = schodzą dziarsko na murawę przed zapaleniem zielonego światła!
  function drawGridGirls(ctx, geo, heatNumber, walkOffFrac, timeSec, isRaining) {
    if (walkOffFrac >= 1.0) return;

    const themes = window.SpeedwayData.GRID_GIRL_THEMES;
    const th = themes[(Math.max(1, heatNumber) - 1) % themes.length];

    // Dwie podprowadzające stoją ok. 26 jednostek przed taśmą startową (u ~ 0.44 na dolnej prostej):
    // Pierwsza (bliżej środka) trzyma wysoko tablicę z numerem biegu, druga macha do trybun (lub trzyma parasol)
    const slots = [
      { laneFrac: 0.34, hasBoard: true },
      { laneFrac: 0.68, hasBoard: false }
    ];

    slots.forEach((sl, idx) => {
      // Gdy walkOffFrac rośnie od 0 do 1, schodzą w stronę wewnętrznej murawy (laneFrac -> -0.22)
      const currLane = sl.laneFrac * (1 - walkOffFrac) + (-0.22 - idx * 0.08) * walkOffFrac;
      const basePt = geo.sampleAtOffset('bottom', 0.45, currLane * geo.trackWidth);
      const stepBob = walkOffFrac > 0.01 ? Math.sin(timeSec * 16 + idx * 2) * 1.4 : Math.sin(timeSec * 3.5 + idx) * 0.5;

      ctx.save();
      ctx.translate(basePt.x, basePt.y + stepBob);

      // Cień na żużlu
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(1, 2.5, 5.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sylwetka z góry/2.5D: strój klubowy, ramiona, włosy
      const waveArm = Math.sin(timeSec * 6.5 + idx) * 2.2;
      ctx.strokeStyle = '#fed7aa';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      if (sl.hasBoard) {
        // Obie ręce trzymają uniesioną tablicę z numerem biegu
        ctx.moveTo(-3.5, 0); ctx.lineTo(-4.2, -5.5);
        ctx.moveTo(3.5, 0);  ctx.lineTo(4.2, -5.5);
      } else {
        // Jedna ręka na biodrze, druga macha kibicom!
        ctx.moveTo(-3.5, 0); ctx.lineTo(-5, 2);
        ctx.moveTo(3.5, 0);  ctx.lineTo(6.5, -4 + waveArm);
      }
      ctx.stroke();

      // Sukienka / strój podprowadzającej w barwach serii
      ctx.fillStyle = th.outfit;
      ctx.beginPath();
      ctx.ellipse(0, 0.5, 4.6, 3.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = th.accent;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Głowa i włosy
      ctx.fillStyle = idx === 0 ? '#fde047' : '#78350f'; // blondynka i szatynka
      ctx.beginPath();
      ctx.arc(0, -0.8, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fed7aa';
      ctx.beginPath();
      ctx.arc(0, -1.3, 2.1, 0, Math.PI * 2);
      ctx.fill();

      // TABLICA Z NUMEREM BIEGU (doskonale czytelna z kamery od góry!)
      if (sl.hasBoard) {
        const tilt = Math.sin(timeSec * 3) * 0.05;
        ctx.save();
        ctx.translate(0, -12.5);
        ctx.rotate(tilt);

        ctx.fillStyle = th.boardBg;
        ctx.strokeStyle = th.accent;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-14, -8.5, 28, 15, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = th.boardText;
        ctx.font = 'bold 8.5px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`BIEG ${heatNumber}`, 0, -0.8);
        ctx.restore();
      } else if (isRaining) {
        // Parasolka żużlowa podczas deszczowego meczu
        ctx.fillStyle = 'rgba(37, 99, 235, 0.78)';
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(2, -2, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    });
  }

  // =========================================================================
  // 6. MASZYNA I TAŚMA STARTOWA (NAPIĘTA / W GÓRĘ / ZERWANA PRZY FALSTARCIE!)
  // =========================================================================
  // tapeState: { status: 'down' | 'rising' | 'up' | 'broken', lift: 0..1, brokenAtFrac: 0.5, greenLight: bool }
  function drawStartingTape(ctx, geo, tapeState, timeSec) {
    const pIn = geo.tapeInner;
    const pOut = geo.tapeOuter;

    ctx.save();

    // Słupki maszyny startowej (wewnętrzny z zielonym/czerwonym światłem sędziego i zewnętrzny)
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(pIn.x, pIn.y, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(pOut.x, pOut.y, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Lampka sygnalizacyjna pod taśmą (zielona = odliczanie 1-2s do strzału zamka, migająca czerwona = przerwany bieg!)
    const lampX = pIn.x - geo.startNormal.x * 6.5;
    const lampY = pIn.y - geo.startNormal.y * 6.5;
    if (tapeState.exclusionBlink) {
      const blink = Math.floor(timeSec * 10) % 2 === 0;
      ctx.fillStyle = blink ? '#ef4444' : '#450a0a';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = blink ? 12 : 0;
    } else if (tapeState.greenLight) {
      ctx.fillStyle = '#22c55e';
      ctx.shadowColor = '#22c55e';
      ctx.shadowBlur = 12;
    } else {
      ctx.fillStyle = '#334155';
      ctx.shadowBlur = 0;
    }
    ctx.beginPath();
    ctx.arc(lampX, lampY, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Sama taśma
    if (tapeState.status === 'down' || tapeState.status === 'rising') {
      const lift = tapeState.status === 'rising' ? tapeState.lift : 0;
      // Podczas unoszenia taśma przesuwa się pozornie w górę (cień zostaje na ziemi, a taśma grubieje i blednie nad głowami!)
      const liftOffsetY = -lift * 16;
      ctx.globalAlpha = 1 - lift * 0.85;

      // Dwie napięte wstęgi biało-czerwonej taśmy
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6 + lift * 1.5;
      ctx.beginPath();
      ctx.moveTo(pIn.x, pIn.y + liftOffsetY);
      ctx.lineTo(pOut.x, pOut.y + liftOffsetY);
      ctx.stroke();

      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 2.6 + lift * 1.5;
      ctx.beginPath();
      ctx.moveTo(pIn.x, pIn.y + liftOffsetY);
      ctx.lineTo(pOut.x, pOut.y + liftOffsetY);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (tapeState.status === 'broken') {
      // ZERWANA TAŚMA PO WJECHANIU W NIĄ MOTOCYKLEM! Dwa luźne końce furkoczą w kierunku jazdy (-X)
      const bf = tapeState.brokenAtFrac ?? 0.5;
      const midX = pIn.x + (pOut.x - pIn.x) * bf;
      const midY = pIn.y + (pOut.y - pIn.y) * bf;
      const whip = Math.sin(timeSec * 18) * 6;

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(pIn.x, pIn.y);
      ctx.quadraticCurveTo((pIn.x + midX) * 0.5 - 12, (pIn.y + midY) * 0.5 + whip, midX - 18, midY + whip * 0.6);
      ctx.moveTo(pOut.x, pOut.y);
      ctx.quadraticCurveTo((pOut.x + midX) * 0.5 - 12, (pOut.y + midY) * 0.5 - whip, midX - 18, midY - whip * 0.6);
      ctx.stroke();
    }

    ctx.restore();
  }

  // =========================================================================
  // 7. POWIEWAJĄCA FLAGA W SZACHOWNICĘ NA OSTATNIM (4.) OKRĄŻENIU I MECIE!
  // =========================================================================
  function drawCheckeredFlag(ctx, geo, showMode, timeSec) {
    if (!showMode) return; // null = ukryta, 'final_lap' = żółta/szachownica gotowa, 'waving' = pełne machanie na 4. kółku i mecie!

    // Stanowisko sędziego flagowego przy wewnętrznej lub zewnętrznej krawędzi linii mety (dajemy tuż przy wieży na prostej mety, żeby rzucała się w oczy!)
    const baseX = geo.tapeOuter.x + geo.startNormal.x * 6;
    const baseY = geo.tapeOuter.y + geo.startNormal.y * 6;

    ctx.save();
    ctx.translate(baseX, baseY);

    // Sędzia w kamizelce odblaskowej machający drzewcem
    const swing = Math.sin(timeSec * 9.5) * 0.48;
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(-Math.PI * 0.65 + swing);

    // Drzewce flagi
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(26, 0);
    ctx.stroke();

    // Płótno flagi w szachownicę 4x3 z falowaniem na wietrze!
    const cols = 4;
    const rows = 3;
    const cellW = 4.2;
    const cellH = 3.6;
    const startX = 9;

    for (let c = 0; c < cols; c++) {
      const waveY1 = Math.sin(timeSec * 15 + c * 0.9) * 1.8;
      const waveY2 = Math.sin(timeSec * 15 + (c + 1) * 0.9) * 1.8;
      for (let r = 0; r < rows; r++) {
        ctx.fillStyle = (c + r) % 2 === 0 ? '#ffffff' : '#09090b';
        const x0 = startX + c * cellW;
        const x1 = x0 + cellW;
        const y0 = r * cellH + waveY1;
        const y1 = r * cellH + waveY2;

        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x1, y1 + cellH);
        ctx.lineTo(x0, y0 + cellH);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }

  // =========================================================================
  // 8. MOTOCYKL ŻUŻLOWY Z WIDOKU Z GÓRY (KONTRA KIEROWNICY, POCHYLENIE, KASK)
  // =========================================================================
  function drawRiderBike(ctx, rider, isIce, timeSec) {
    ctx.save();
    ctx.translate(rider.x, rider.y);

    // Jeśli zawodnik zaliczył upadek, rysujemy leżący na boku motocykl
    if (rider.crashed) {
      ctx.rotate(rider.bodyAngle + 0.9);
      ctx.globalAlpha = 0.85;
    } else {
      // Kąt ramy motocykla = kierunek jazdy + kąt uślizgu tylnego koła (w żużlu przód celuje do wewnątrz, a tył wyjeżdża na zewnątrz!)
      ctx.rotate(rider.bodyAngle);
    }

    // Cień pod motocyklem (przesunięty przy złożeniu w łuk)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 2.2 + (rider.lean || 0) * 2.2, 11.5, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tylne koło (napędowe — wyrzuca szprycę!)
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = isIce ? '#e0f2fe' : '#334155'; // jasne kolce na lodzie
    ctx.lineWidth = isIce ? 1.4 : 0.8;
    ctx.beginPath();
    ctx.roundRect(-11.5, -2.1, 7.6, 4.2, 1.8);
    ctx.fill();
    ctx.stroke();

    // Tylny błotnik i rama silnika GM 500ccm (bez hamulców!)
    ctx.fillStyle = rider.teamColor || '#dc2626';
    ctx.beginPath();
    ctx.roundRect(-8.5, -2.3, 12.5, 4.6, 2);
    ctx.fill();

    // Srebrny karter silnika i długa rura wydechowa po prawej stronie
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(1, 2.4);
    ctx.lineTo(-10.5, 3.0);
    ctx.stroke();

    // PRZEDNIE KOŁO I KIEROWNICA SKRĘCONA W PRAWO (KONTRA!) PODCZAS JAZDY W LEWO!
    // steerVisual > 0 oznacza skręt kierownicy w prawo (zgodnie z istotą ślizgu żużlowego!)
    const frontSteer = rider.frontWheelSteer || 0;
    ctx.save();
    ctx.translate(7.5, 0);
    ctx.rotate(frontSteer);

    // Opona przednia
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-3.6, -1.8, 7.6, 3.6, 1.5);
    ctx.fill();
    if (isIce) {
      // Czerwona osłona przeciwkolcowa nad przednim kołem w Ice Speedway!
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // Szeroka kierownica żużlowa
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-1.2, -5.8);
    ctx.lineTo(-1.2, 5.8);
    ctx.stroke();
    ctx.restore();

    // LEWA NOGA ZAWODNIKA W STALOWYM BUCIE („ŁYŻWIE”) WYSTAWIONA DO WEWNĄTRZ ŁUKU!
    if (!rider.crashed && Math.abs(rider.slideAngle || 0) > 0.14) {
      ctx.strokeStyle = '#94a3b8'; // stalowy kapeć na lewym bucie
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-1, -2.5);
      ctx.lineTo(3.5, -6.2);
      ctx.stroke();
    }

    // Sylwetka żużlowca w kevlarze (pochylona do wewnątrz łuku, czyli ku górze/lewemu bokowi lokalnego układu motocykla)
    const leanShift = (rider.lean || 0) * -2.6;
    ctx.fillStyle = rider.kevlarColor || '#1e293b';
    ctx.strokeStyle = rider.teamAccent || '#facc15';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(-1.2, leanShift, 5.2, 4.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ramiona na kierownicy
    ctx.strokeStyle = rider.teamColor || '#3b82f6';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, leanShift - 3.6);
    ctx.lineTo(5.8, -5.0 + frontSteer * 2);
    ctx.moveTo(0, leanShift + 3.6);
    ctx.lineTo(5.8, 5.0 - frontSteer * 2);
    ctx.stroke();

    // KASK W REGULAMINOWYM KOLORZE POLA STARTOWEGO (Czerwony / Niebieski / Biały / Żółty)!
    ctx.fillStyle = rider.helmetHex;
    ctx.strokeStyle = rider.helmetStroke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(1.2, leanShift, 3.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Gogle na kasku
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(3.4, leanShift - 2.1, 1.5, 4.2);

    // Subtelny wskaźnik nad zawodnikiem gracza (strzałka + pasek balansu równowagi, gdy robi się gorąco!)
    if (rider.isPlayer && !rider.excluded) {
      ctx.rotate(-rider.bodyAngle); // wskaźnik zawsze poziomo względem ekranu!

      // Trójkącik „TY” nad kaskiem
      const pulse = Math.sin(timeSec * 8) * 1.2;
      ctx.fillStyle = rider.helmetHex;
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -13 + pulse);
      ctx.lineTo(-4.5, -19 + pulse);
      ctx.lineTo(4.5, -19 + pulse);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pasek ostrzegawczy równowagi (pojawia się zwłaszcza na Lodzie i Kopie, gdy przeginasz z kontrą lub kątem!)
      const danger = Math.abs(rider.balanceLoad || 0);
      if (danger > 0.42) {
        const bw = 24;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(-bw / 2, 14, bw, 4);
        ctx.fillStyle = danger > 0.78 ? '#ef4444' : '#facc15';
        ctx.fillRect(-bw / 2, 14, bw * Math.min(1, danger), 4);
      }
    }

    ctx.restore();
  }

  // =========================================================================
  // 9. OŚWIETLENIE JUPITERÓW, DESZCZ, ŚNIEG I SZPRYCA SPOD KÓŁ (PARTICLES)
  // =========================================================================
  function drawParticlesAndWeather(ctx, geo, particles, weather, timeSec) {
    // 1. Szpryca żużlowa (kurz, grudki granitu, iskry o bandę lub lodowy pył)
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Wieczorne jupitery (4 maszty oświetleniowe w narożnikach stadionu + stożki światła na torze!)
    if (weather?.nightLights) {
      ctx.save();
      // Przyciemnienie otoczenia poza oświetlonym owalem
      ctx.fillStyle = weather.ambientTint || 'rgba(8, 15, 34, 0.36)';
      ctx.beginPath();
      ctx.rect(-geo.worldHalfW - 100, -geo.worldHalfH - 100, (geo.worldHalfW + 100) * 2, (geo.worldHalfH + 100) * 2);
      drawExpandedContour(ctx, geo, 18);
      ctx.fill('evenodd');

      // 4 maszty jupiterów z jasną poświatą
      const mastCoords = [
        [-geo.straightHalf - geo.radiusLeft * 0.85, -geo.radiusLeft - geo.trackWidth - 28],
        [ geo.straightHalf + geo.radiusRight * 0.85, -geo.radiusRight - geo.trackWidth - 28],
        [-geo.straightHalf - geo.radiusLeft * 0.85,  geo.radiusLeft + geo.trackWidth + 28],
        [ geo.straightHalf + geo.radiusRight * 0.85,  geo.radiusRight + geo.trackWidth + 28]
      ];
      for (const [mx, my] of mastCoords) {
        const g = ctx.createRadialGradient(mx, my, 2, mx, my, 175);
        g.addColorStop(0, 'rgba(254, 249, 195, 0.42)');
        g.addColorStop(0.35, 'rgba(224, 242, 254, 0.12)');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(mx, my, 175, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(mx, my, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (weather?.ambientTint) {
      ctx.save();
      ctx.fillStyle = weather.ambientTint;
      ctx.fillRect(-geo.worldHalfW, -geo.worldHalfH, geo.worldHalfW * 2, geo.worldHalfH * 2);
      ctx.restore();
    }

    // 3. Opady deszczu lub śniegu
    if (weather?.rainIntensity > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
      ctx.lineWidth = 1.1;
      const drops = Math.floor(110 * weather.rainIntensity);
      ctx.beginPath();
      for (let i = 0; i < drops; i++) {
        const rx = ((i * 97 + timeSec * 420) % (geo.worldHalfW * 2)) - geo.worldHalfW;
        const ry = ((i * 151 + timeSec * 680) % (geo.worldHalfH * 2)) - geo.worldHalfH;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 7, ry + 13);
      }
      ctx.stroke();
      ctx.restore();
    } else if (weather?.snowIntensity > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      const flakes = Math.floor(85 * weather.snowIntensity);
      for (let i = 0; i < flakes; i++) {
        const sx = ((i * 113 + Math.sin(timeSec + i) * 24 + timeSec * 38) % (geo.worldHalfW * 2)) - geo.worldHalfW;
        const sy = ((i * 173 + timeSec * 75) % (geo.worldHalfH * 2)) - geo.worldHalfH;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  return {
    setSoundEnabled,
    isSoundEnabled,
    startContinuousAudio,
    updateContinuousAudio,
    playSfx,
    createTrackLayer,
    buildCrowd,
    drawStadiumBase,
    drawTrackAndFences,
    drawGridGirls,
    drawStartingTape,
    drawCheckeredFlag,
    drawRiderBike,
    drawParticlesAndWeather
  };
})();
