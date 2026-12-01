(function () {
  let level = 'easy'; // easy | medium | hard

  const MONTHS = [
    { num: 1, name: 'Styczeń', days: '31', season: 'Zima' },
    { num: 2, name: 'Luty', days: '28 lub 29', season: 'Zima' },
    { num: 3, name: 'Marzec', days: '31', season: 'Wiosna' },
    { num: 4, name: 'Kwiecień', days: '30', season: 'Wiosna' },
    { num: 5, name: 'Maj', days: '31', season: 'Wiosna' },
    { num: 6, name: 'Czerwiec', days: '30', season: 'Lato' },
    { num: 7, name: 'Lipiec', days: '31', season: 'Lato' },
    { num: 8, name: 'Sierpień', days: '31', season: 'Lato' },
    { num: 9, name: 'Wrzesień', days: '30', season: 'Jesień' },
    { num: 10, name: 'Październik', days: '31', season: 'Jesień' },
    { num: 11, name: 'Listopad', days: '30', season: 'Jesień' },
    { num: 12, name: 'Grudzień', days: '31', season: 'Zima' }
  ];

  function nextTask(core) {
    let promptTxt, speechTxt, cardHeadline, cardSub, correct, options;

    if (level === 'easy') {
      const m = MONTHS[Math.floor(Math.random() * MONTHS.length)];
      promptTxt = `Jaka pora roku to: ${m.name}?`;
      speechTxt = `Do jakiej pory roku należy ${m.name}?`;
      cardHeadline = `📅 ${m.name}`;
      cardSub = 'Wybierz porę roku';
      correct = m.season;
      options = ['Wiosna', 'Lato', 'Jesień', 'Zima'];
    } else if (level === 'medium') {
      const askNext = Math.random() < 0.55;
      const idx = askNext
        ? Math.floor(Math.random() * (MONTHS.length - 1))
        : (1 + Math.floor(Math.random() * (MONTHS.length - 1)));
      const baseM = MONTHS[idx];
      const targetM = askNext ? MONTHS[idx + 1] : MONTHS[idx - 1];

      promptTxt = askNext
        ? `Jaki miesiąc jest PO miesiącu ${baseM.name}?`
        : `Jaki miesiąc jest PRZED miesiącem ${baseM.name}?`;
      speechTxt = promptTxt;
      cardHeadline = askNext ? `${baseM.name} ➔ ?` : `? ➔ ${baseM.name}`;
      cardSub = askNext ? 'Następny miesiąc' : 'Poprzedni miesiąc';
      correct = targetM.name;

      const set = new Set([correct]);
      while (set.size < 4) {
        set.add(MONTHS[Math.floor(Math.random() * MONTHS.length)].name);
      }
      options = [...set].sort(() => Math.random() - 0.5);
    } else {
      const m = MONTHS[Math.floor(Math.random() * MONTHS.length)];
      promptTxt = `Ile dni ma: ${m.name}?`;
      speechTxt = `Ile dni ma ${m.name}?`;
      cardHeadline = `📅 ${m.name}`;
      cardSub = 'Liczba dni w miesiącu';
      correct = m.days;
      options = ['28 lub 29', '30', '31'];
    }

    core.setPrompt(promptTxt, speechTxt);

    const lvlBtns = [
      { id: 'easy', label: 'Łatwy' },
      { id: 'medium', label: 'Średni' },
      { id: 'hard', label: 'Trudny' }
    ].map(l =>
      `<button type="button" class="range-btn ${level === l.id ? 'active' : ''}" data-lvl="${l.id}">${l.label}</button>`
    ).join('');

    const optsHtml = options.map(opt =>
      `<button type="button" class="ans-btn" data-val="${opt}" style="min-width:140px;font-size:1.35rem;padding:14px 18px;">${opt}</button>`
    ).join('');

    core.setMountHtml(`
      <div class="range-switch" id="cal-lvl-switch">${lvlBtns}</div>
      <div class="items-meadow" style="flex-direction:column;gap:6px;background:#fefce8;border-color:#fde047;">
        <div style="font-size:2.1rem;font-weight:900;color:#1e293b;">${cardHeadline}</div>
        <div style="font-size:0.95rem;font-weight:700;color:#64748b;">${cardSub}</div>
      </div>
      <div class="answers-row" id="cal-opts">${optsHtml}</div>
    `);

    document.querySelectorAll('#cal-lvl-switch .range-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        level = btn.dataset.lvl;
        nextTask(core);
      });
    });

    document.querySelectorAll('#cal-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.val === correct) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames.calendar = {
    start(core) { nextTask(core); },
    nextTask
  };
})();
