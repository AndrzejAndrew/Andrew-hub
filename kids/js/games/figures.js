(function () {
  const FIGURES = [
    { id: 'circle', name: 'koło', svg: '<circle cx="55" cy="55" r="38" fill="#38bdf8" stroke="#0284c7" stroke-width="4"/>' },
    { id: 'square', name: 'kwadrat', svg: '<rect x="20" y="20" width="70" height="70" rx="6" fill="#34d399" stroke="#059669" stroke-width="4"/>' },
    { id: 'rect', name: 'prostokąt', svg: '<rect x="12" y="28" width="86" height="54" rx="6" fill="#a78bfa" stroke="#7c3aed" stroke-width="4"/>' },
    { id: 'triangle', name: 'trójkąt', svg: '<polygon points="55,16 94,86 16,86" fill="#fbbf24" stroke="#d97706" stroke-width="4" stroke-linejoin="round"/>' },
    { id: 'pentagon', name: 'pięciokąt', svg: '<polygon points="55,14 93,42 79,86 31,86 17,42" fill="#fb7185" stroke="#e11d48" stroke-width="4" stroke-linejoin="round"/>' },
    { id: 'rhombus', name: 'romb', svg: '<polygon points="55,14 92,55 55,96 18,55" fill="#2dd4bf" stroke="#0d9488" stroke-width="4" stroke-linejoin="round"/>' }
  ];

  function nextTask(core) {
    const target = FIGURES[Math.floor(Math.random() * FIGURES.length)];
    core.setPrompt('Co to za figura?', `Jak nazywa się ta figura?`);

    const choices = new Set([target]);
    while (choices.size < 4) {
      const cand = FIGURES[Math.floor(Math.random() * FIGURES.length)];
      choices.add(cand);
    }

    const opts = [...choices]
      .sort(() => Math.random() - 0.5)
      .map(fig => `
        <button type="button" class="ans-btn" data-fig="${fig.id}" style="min-width:150px;padding:14px 18px;font-size:1.3rem;">
          ${fig.name}
        </button>
      `).join('');

    core.setMountHtml(`
      <div class="items-meadow" style="background:#f8fafc;border-color:#93c5fd;min-height:165px;">
        <svg viewBox="0 0 110 110" width="125" height="125">${target.svg}</svg>
      </div>
      <div class="answers-row" id="fig-opts">${opts}</div>
    `);

    document.querySelectorAll('#fig-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.fig === target.id) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames.figures = {
    start(core) { nextTask(core); },
    nextTask
  };
})();
