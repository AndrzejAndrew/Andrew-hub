(function () {
  let maxRange = 20;

  function nextTask(core) {
    const a = 4 + Math.floor(Math.random() * (maxRange - 3));
    const b = 1 + Math.floor(Math.random() * (a - 1));
    const correct = a - b;

    core.setPrompt('Oblicz odejmowanie', `Ile to jest: ${a} minus ${b}?`);

    const options = new Set([correct]);
    while (options.size < 4) {
      const delta = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * Math.max(3, Math.floor(maxRange / 8))));
      const cand = correct + delta;
      if (cand >= 0 && cand <= maxRange) options.add(cand);
    }

    const ranges = [10, 20, 100].map(r =>
      `<button type="button" class="range-btn ${maxRange === r ? 'active' : ''}" data-rng="${r}">Do ${r}</button>`
    ).join('');

    const opts = [...options]
      .sort(() => Math.random() - 0.5)
      .map(n => `<button type="button" class="ans-btn" data-val="${n}">${n}</button>`)
      .join('');

    core.setMountHtml(`
      <div class="range-switch" id="sub-rng-switch">${ranges}</div>
      <div class="math-equation">${a} − ${b} = ?</div>
      <div class="answers-row" id="sub-opts">${opts}</div>
    `);

    document.querySelectorAll('#sub-rng-switch .range-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        maxRange = Number(btn.dataset.rng);
        nextTask(core);
      });
    });

    document.querySelectorAll('#sub-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (Number(btn.dataset.val) === correct) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames.subtraction = {
    start(core) { nextTask(core); },
    nextTask
  };
})();
