(function () {
  function nextTask(core) {
    const icons = ['🐞', '🦋', '🍎', '🍓', '🐝', '🐢', '🌻', '🐥'];
    const icon = icons[Math.floor(Math.random() * icons.length)];
    const count = 1 + Math.floor(Math.random() * 9);

    core.setPrompt('Policz ile ich jest!');

    const itemsHtml = Array.from({ length: count }, () =>
      `<span class="count-item">${icon}</span>`
    ).join('');

    const options = new Set([count]);
    while (options.size < 3) {
      const delta = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 3));
      const cand = count + delta;
      if (cand >= 1 && cand <= 10) options.add(cand);
    }

    const buttonsHtml = [...options]
      .sort(() => Math.random() - 0.5)
      .map(num => `<button type="button" class="ans-btn" data-val="${num}">${num}</button>`)
      .join('');

    core.setMountHtml(`
      <div class="items-meadow">${itemsHtml}</div>
      <div class="answers-row" id="counting-opts">${buttonsHtml}</div>
    `);

    document.querySelectorAll('#counting-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.val);
        if (val === count) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames.counting = {
    start(core) {
      nextTask(core);
    },
    nextTask
  };
})();
