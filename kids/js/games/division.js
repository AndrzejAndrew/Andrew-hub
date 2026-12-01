(function () {
  let divisorMode = 2; // 2..5 lub 0 = mix

  function nextTask(core) {
    const divisor = divisorMode === 0
      ? (2 + Math.floor(Math.random() * 9))
      : divisorMode;
    const quotient = 1 + Math.floor(Math.random() * 10);
    const dividend = divisor * quotient;

    core.setPrompt('Oblicz dzielenie', `Ile to jest: ${dividend} podzielić przez ${divisor}?`);

    const options = new Set([quotient]);
    while (options.size < 4) {
      const cand = 1 + Math.floor(Math.random() * 10);
      if (cand !== quotient) options.add(cand);
    }

    const switches = [2, 3, 4, 5, 0].map(m => {
      const label = m === 0 ? 'Mix' : `÷${m}`;
      return `<button type="button" class="range-btn ${divisorMode === m ? 'active' : ''}" data-div="${m}">${label}</button>`;
    }).join('');

    const opts = [...options]
      .sort(() => Math.random() - 0.5)
      .map(n => `<button type="button" class="ans-btn" data-val="${n}">${n}</button>`)
      .join('');

    core.setMountHtml(`
      <div class="range-switch" id="div-switch">${switches}</div>
      <div class="math-equation">${dividend} : ${divisor} = ?</div>
      <div class="answers-row" id="div-opts">${opts}</div>
    `);

    document.querySelectorAll('#div-switch .range-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        divisorMode = Number(btn.dataset.div);
        nextTask(core);
      });
    });

    document.querySelectorAll('#div-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (Number(btn.dataset.val) === quotient) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames.division = {
    start(core) { nextTask(core); },
    nextTask
  };
})();
