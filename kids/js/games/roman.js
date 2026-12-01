(function () {
  const ROMAN_MAP = [
    [1, 'I'], [2, 'II'], [3, 'III'], [4, 'IV'], [5, 'V'],
    [6, 'VI'], [7, 'VII'], [8, 'VIII'], [9, 'IX'], [10, 'X'],
    [11, 'XI'], [12, 'XII'], [14, 'XIV'], [15, 'XV'], [19, 'XIX'], [20, 'XX']
  ];

  function nextTask(core) {
    const [num, roman] = ROMAN_MAP[Math.floor(Math.random() * ROMAN_MAP.length)];
    const askArab = Math.random() < 0.6;

    const headline = askArab ? roman : String(num);
    const correct = askArab ? String(num) : roman;

    core.setPrompt(
      askArab ? `Ile to: ${roman} (rzymska)?` : `Zapisz rzymską liczbą: ${num}`,
      askArab ? `Jaka to liczba? ${roman}` : `Który zapis rzymski oznacza ${num}?`
    );

    const set = new Set([correct]);
    while (set.size < 4) {
      const [rNum, rStr] = ROMAN_MAP[Math.floor(Math.random() * ROMAN_MAP.length)];
      set.add(askArab ? String(rNum) : rStr);
    }

    const optsHtml = [...set]
      .sort(() => Math.random() - 0.5)
      .map(val => `<button type="button" class="ans-btn" data-val="${val}" style="font-size:1.65rem;padding:14px 20px;">${val}</button>`)
      .join('');

    core.setMountHtml(`
      <div class="math-equation" style="background:#fefce8;border-color:#fde047;color:#854d0e;">${headline}</div>
      <div class="answers-row" id="roman-opts">${optsHtml}</div>
    `);

    document.querySelectorAll('#roman-opts .ans-btn').forEach(btn => {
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

  window.KidsGames.roman = {
    start(core) { nextTask(core); },
    nextTask
  };
})();
