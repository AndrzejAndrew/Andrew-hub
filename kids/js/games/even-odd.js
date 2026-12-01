(function () {
  let maxRange = 50;

  function nextTask(core) {
    const num = 1 + Math.floor(Math.random() * maxRange);
    const isEven = num % 2 === 0;
    const correct = isEven ? 'Parzysta' : 'Nieparzysta';

    core.setPrompt(`Czy ${num} to liczba parzysta czy nieparzysta?`, `Czy liczba ${num} jest parzysta czy nieparzysta?`);

    core.setMountHtml(`
      <div class="range-switch">
        <button type="button" class="range-btn ${maxRange === 20 ? 'active' : ''}" id="eo-20">Do 20</button>
        <button type="button" class="range-btn ${maxRange === 50 ? 'active' : ''}" id="eo-50">Do 50</button>
        <button type="button" class="range-btn ${maxRange === 100 ? 'active' : ''}" id="eo-100">Do 100</button>
      </div>
      <div class="math-equation" style="background:#f0fdf4;border-color:#86efac;color:#166534;">${num}</div>
      <div class="answers-row" id="eo-opts">
        <button type="button" class="ans-btn" data-ans="Parzysta" style="font-size:1.5rem;padding:16px 24px;">Parzysta</button>
        <button type="button" class="ans-btn" data-ans="Nieparzysta" style="font-size:1.5rem;padding:16px 24px;">Nieparzysta</button>
      </div>
    `);

    [20, 50, 100].forEach(r => {
      document.getElementById(`eo-${r}`)?.addEventListener('click', () => {
        maxRange = r;
        nextTask(core);
      });
    });

    document.querySelectorAll('#eo-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.ans === correct) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames['even-odd'] = {
    start(core) { nextTask(core); },
    nextTask
  };
})();
