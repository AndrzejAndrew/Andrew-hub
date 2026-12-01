(function () {
  const WORDS = [
    { word: 'kot', letter: 'K', icon: '🐱' },
    { word: 'dom', letter: 'D', icon: '🏠' },
    { word: 'ryba', letter: 'R', icon: '🐟' },
    { word: 'słońce', letter: 'S', icon: '☀️' },
    { word: 'auto', letter: 'A', icon: '🚗' },
    { word: 'miś', letter: 'M', icon: '🧸' },
    { word: 'jabłko', letter: 'J', icon: '🍎' },
    { word: 'żaba', letter: 'Ż', icon: '🐸' },
    { word: 'łódka', letter: 'Ł', icon: '⛵' },
    { word: 'pies', letter: 'P', icon: '🐶' }
  ];

  const EXTRA_LETTERS = ['K', 'D', 'R', 'S', 'A', 'M', 'J', 'Ż', 'Ł', 'P', 'B', 'T', 'L', 'O'];

  function nextTask(core) {
    const item = WORDS[Math.floor(Math.random() * WORDS.length)];
    core.setPrompt(
      `Pierwsza litera: ${item.word.toUpperCase()}`,
      `Na jaką literę zaczyna się słowo ${item.word}?`
    );

    const choices = new Set([item.letter]);
    while (choices.size < 3) {
      const cand = EXTRA_LETTERS[Math.floor(Math.random() * EXTRA_LETTERS.length)];
      choices.add(cand);
    }

    const buttonsHtml = [...choices]
      .sort(() => Math.random() - 0.5)
      .map(ch => `<button type="button" class="ans-btn" data-let="${ch}">${ch}</button>`)
      .join('');

    core.setMountHtml(`
      <div class="items-meadow" style="flex-direction:column;gap:6px;min-height:155px;">
        <span style="font-size:4rem;line-height:1.1;">${item.icon}</span>
        <span style="font-size:1.35rem;font-weight:800;color:#0f172a;letter-spacing:2px;">
          _ ${item.word.slice(1).toUpperCase()}
        </span>
      </div>
      <div class="answers-row" id="letter-opts">${buttonsHtml}</div>
    `);

    document.querySelectorAll('#letter-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.let === item.letter) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames['first-letter'] = {
    start(core) {
      nextTask(core);
    },
    nextTask
  };
})();
