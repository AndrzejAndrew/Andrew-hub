(function () {
  let maxTarget = 20;

  function nextTask(core) {
    const isAdd = Math.random() < 0.6;
    let eqDisplay, speech, missing;

    if (isAdd) {
      const total = 6 + Math.floor(Math.random() * (maxTarget - 6));
      const known = 1 + Math.floor(Math.random() * (total - 2));
      missing = total - known;
      eqDisplay = `${known} + [ ? ] = ${total}`;
      speech = `${known} plus ile równa się ${total}?`;
    } else {
      const start = 6 + Math.floor(Math.random() * (maxTarget - 6));
      missing = 1 + Math.floor(Math.random() * (start - 2));
      const res = start - missing;
      eqDisplay = `${start} − [ ? ] = ${res}`;
      speech = `Od ${start} odejmujemy ile, żeby zostało ${res}?`;
    }

    core.setPrompt('Uzupełnij brakującą liczbę', speech);

    const options = new Set([missing]);
    while (options.size < 4) {
      const delta = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 4));
      const cand = missing + delta;
      if (cand >= 1 && cand < maxTarget) options.add(cand);
    }

    const ansHtml = [...options]
      .sort(() => Math.random() - 0.5)
      .map(n => `<button type="button" class="ans-btn" data-num="${n}">${n}</button>`)
      .join('');

    core.setMountHtml(`
      <div class="range-switch">
        <button type="button" class="range-btn ${maxTarget === 20 ? 'active' : ''}" id="miss-20">Do 20</button>
        <button type="button" class="range-btn ${maxTarget === 50 ? 'active' : ''}" id="miss-50">Do 50</button>
      </div>
      <div class="math-equation" style="font-size:2.35rem;">${eqDisplay}</div>
      <div class="answers-row" id="miss-opts">${ansHtml}</div>
    `);

    document.getElementById('miss-20')?.addEventListener('click', () => {
      maxTarget = 20;
      nextTask(core);
    });
    document.getElementById('miss-50')?.addEventListener('click', () => {
      maxTarget = 50;
      nextTask(core);
    });

    document.querySelectorAll('#miss-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (Number(btn.dataset.num) === missing) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames['missing-num'] = {
    start(core) {
      nextTask(core);
    },
    nextTask
  };
})();
