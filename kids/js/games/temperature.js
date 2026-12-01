(function () {
  function getTempTheme(deg) {
    if (deg <= 0) {
      return {
        label: 'Mróz / Śnieg',
        emoji: '❄️☃️',
        bg: 'linear-gradient(180deg, #e0f2fe 0%, #bae6fd 100%)',
        border: '#7dd3fc',
        color: '#0284c7',
        effectNote: '❄️ Pada delikatny śnieg — ubierz ciepłą czapkę!'
      };
    }
    if (deg < 15) {
      return {
        label: 'Chłodno',
        emoji: '🌬️🧥',
        bg: 'linear-gradient(180deg, #f0f9ff 0%, #dcfce7 100%)',
        border: '#86efac',
        color: '#0d9488',
        effectNote: '🍃 Rześkie powietrze — przyda się bluza.'
      };
    }
    if (deg < 25) {
      return {
        label: 'Ciepło i słonecznie',
        emoji: '🌤️🌼',
        bg: 'linear-gradient(180deg, #fefce8 0%, #fef08a 100%)',
        border: '#facc15',
        color: '#eab308',
        effectNote: '☀️ Przyjemne słońce — idealnie na spacer!'
      };
    }
    return {
      label: 'Upał',
      emoji: '☀️🔥',
      bg: 'linear-gradient(180deg, #fff7ed 0%, #fed7aa 100%)',
      border: '#fb923c',
      color: '#ea580c',
      effectNote: '🌞 Gorąco — pamiętaj o wodzie i kapeluszu!'
    };
  }

  function nextTask(core) {
    const temps = [-10, -5, 0, 5, 10, 15, 20, 25, 30];
    const target = temps[Math.floor(Math.random() * temps.length)];
    const theme = getTempTheme(target);

    core.setPrompt('Odczytaj temperaturę z termometru', `Jaka temperatura jest na termometrze? ${target} stopni Celsjusza.`);

    const choices = new Set([target]);
    while (choices.size < 4) {
      choices.add(temps[Math.floor(Math.random() * temps.length)]);
    }

    // Skala od -15 do +35 (zakres 50 stopni)
    const pct = Math.max(6, Math.min(100, ((target + 15) / 50) * 100));

    const optsHtml = [...choices]
      .sort((a, b) => a - b)
      .map(t => `<button type="button" class="ans-btn" data-t="${t}" style="font-size:1.45rem;padding:14px 18px;">${t > 0 ? `+${t}°C` : `${t}°C`}</button>`)
      .join('');

    core.setMountHtml(`
      <div class="items-meadow" style="flex-direction:column;gap:10px;background:${theme.bg};border-color:${theme.border};min-height:220px;">
        <div class="effect-banner" style="background:rgba(255,255,255,0.75);color:#0f172a;">
          ${theme.emoji} ${theme.effectNote}
        </div>
        <div style="display:flex;align-items:center;gap:20px;">
          <div class="thermo-track">
            <div class="thermo-fill" style="height:${pct}%;background:${theme.color};"></div>
          </div>
          <div style="text-align:left;font-weight:800;color:#334155;">
            <div style="font-size:1.2rem;">${theme.label}</div>
            <div style="font-size:0.88rem;color:#64748b;">Skala: −15°C do +35°C</div>
          </div>
        </div>
      </div>
      <div class="answers-row" id="temp-opts">${optsHtml}</div>
    `);

    document.querySelectorAll('#temp-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (Number(btn.dataset.t) === target) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames.temperature = {
    start(core) { nextTask(core); },
    nextTask
  };
})();
