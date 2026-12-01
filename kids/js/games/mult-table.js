(function () {
  let factorMode = 2; // 2..5 lub 0 = mix 2..10

  function nextTask(core) {
    const a = factorMode === 0
      ? (2 + Math.floor(Math.random() * 9))
      : factorMode;
    const b = 1 + Math.floor(Math.random() * 10);
    const swap = Math.random() < 0.5;
    const left = swap ? b : a;
    const right = swap ? a : b;
    const correct = left * right;

    core.setPrompt('Oblicz mnożenie', `Ile to jest: ${left} razy ${right}?`);

    const options = new Set([correct]);
    while (options.size < 4) {
      const altA = factorMode === 0 ? (2 + Math.floor(Math.random() * 9)) : a;
      const altB = 1 + Math.floor(Math.random() * 10);
      const cand = altA * altB;
      if (cand !== correct) options.add(cand);
    }

    const switchButtons = [2, 3, 4, 5, 0].map(m => {
      const label = m === 0 ? 'Mix (2–10)' : `×${m}`;
      const active = factorMode === m ? 'active' : '';
      return `<button type="button" class="range-btn ${active}" data-fac="${m}">${label}</button>`;
    }).join('');

    const ansButtons = [...options]
      .sort(() => Math.random() - 0.5)
      .map(num => `<button type="button" class="ans-btn" data-val="${num}">${num}</button>`)
      .join('');

    core.setMountHtml(`
      <div class="range-switch" id="mult-fac-switch">${switchButtons}</div>
      <div class="math-equation">${left} × ${right} = ?</div>
      <div class="answers-row" id="mult-opts">${ansButtons}</div>
    `);

    document.querySelectorAll('#mult-fac-switch .range-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        factorMode = Number(btn.dataset.fac);
        nextTask(core);
      });
    });

    document.querySelectorAll('#mult-opts .ans-btn').forEach(btn => {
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

  window.KidsGames['mult-table'] = {
    start(core) {
      nextTask(core);
    },
    nextTask
  };
})();
