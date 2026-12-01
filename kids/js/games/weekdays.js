(function () {
  const DAYS = [
    'Poniedziałek',
    'Wtorek',
    'Środa',
    'Czwartek',
    'Piątek',
    'Sobota',
    'Niedziela'
  ];

  function nextTask(core) {
    const mode = Math.random() < 0.75 ? 'seq' : 'weekend';
    let promptTxt, speechTxt, headline, correct, options;

    if (mode === 'seq') {
      const askNext = Math.random() < 0.6;
      const idx = askNext
        ? Math.floor(Math.random() * (DAYS.length - 1))
        : (1 + Math.floor(Math.random() * (DAYS.length - 1)));
      const given = DAYS[idx];
      const target = askNext ? DAYS[idx + 1] : DAYS[idx - 1];

      promptTxt = askNext ? `Co jest PO dniu: ${given}?` : `Co jest PRZED dniem: ${given}?`;
      speechTxt = promptTxt;
      headline = askNext ? `${given} ➔ ?` : `? ➔ ${given}`;
      correct = target;

      const set = new Set([correct]);
      while (set.size < 4) {
        set.add(DAYS[Math.floor(Math.random() * DAYS.length)]);
      }
      options = [...set].sort(() => Math.random() - 0.5);
    } else {
      const idx = Math.floor(Math.random() * DAYS.length);
      const day = DAYS[idx];
      const isWeekend = idx >= 5;
      promptTxt = `Czy ${day} to dzień weekendu?`;
      speechTxt = promptTxt;
      headline = `🗓️ ${day}`;
      correct = isWeekend ? 'Tak (weekend)' : 'Nie (tydzień)';
      options = ['Tak (weekend)', 'Nie (tydzień)'];
    }

    core.setPrompt(promptTxt, speechTxt);

    const optsHtml = options.map(opt =>
      `<button type="button" class="ans-btn day-pill-btn" data-day="${opt}">${opt}</button>`
    ).join('');

    core.setMountHtml(`
      <div class="items-meadow" style="background:#f0f9ff;border-color:#7dd3fc;min-height:130px;">
        <div style="font-size:2rem;font-weight:900;color:#0c4a6e;">${headline}</div>
      </div>
      <div class="answers-row" id="days-opts">${optsHtml}</div>
    `);

    document.querySelectorAll('#days-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.day === correct) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames.weekdays = {
    start(core) { nextTask(core); },
    nextTask
  };
})();
