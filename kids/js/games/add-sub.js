(function () {
  let maxRange = 20;

  function nextTask(core) {
    const isAdd = Math.random() < 0.55;
    let a, b, correct, eqText, speech;

    if (isAdd) {
      correct = 4 + Math.floor(Math.random() * (maxRange - 4));
      a = 1 + Math.floor(Math.random() * (correct - 1));
      b = correct - a;
      eqText = `${a} + ${b} = ?`;
      speech = `Ile to jest: ${a} plus ${b}?`;
    } else {
      a = 5 + Math.floor(Math.random() * (maxRange - 5));
      b = 1 + Math.floor(Math.random() * (a - 1));
      correct = a - b;
      eqText = `${a} − ${b} = ?`;
      speech = `Ile to jest: ${a} minus ${b}?`;
    }

    core.setPrompt('Oblicz wynik działania', speech);

    const options = new Set([correct]);
    while (options.size < 4) {
      const offset = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 5));
      const cand = correct + offset;
      if (cand >= 0 && cand <= maxRange) options.add(cand);
    }

    const buttonsHtml = [...options]
      .sort(() => Math.random() - 0.5)
      .map(num => `<button type="button" class="ans-btn" data-val="${num}">${num}</button>`)
      .join('');

    core.setMountHtml(`
      <div class="range-switch">
        <button type="button" class="range-btn ${maxRange === 20 ? 'active' : ''}" id="math-rng-20">Do 20</button>
        <button type="button" class="range-btn ${maxRange === 100 ? 'active' : ''}" id="math-rng-100">Do 100</button>
      </div>
      <div class="math-equation">${eqText}</div>
      <div class="answers-row" id="math-opts">${buttonsHtml}</div>
    `);

    document.getElementById('math-rng-20')?.addEventListener('click', () => {
      maxRange = 20;
      nextTask(core);
    });
    document.getElementById('math-rng-100')?.addEventListener('click', () => {
      maxRange = 100;
      nextTask(core);
    });

    document.querySelectorAll('#math-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.val);
        if (val === correct) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames['add-sub'] = {
    start(core) {
      nextTask(core);
    },
    nextTask
  };
})();
