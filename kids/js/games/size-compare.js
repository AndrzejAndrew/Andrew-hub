(function () {
  const PAIRS = [
    { bigIcon: '🐘', smallIcon: '🐭', name: 'zwierzątko' },
    { bigIcon: '⚽', smallIcon: '🔴', name: 'piłkę' },
    { bigIcon: '🌳', smallIcon: '🌱', name: 'roślinkę' },
    { bigIcon: '🏠', smallIcon: '⛺', name: 'domek' },
    { bigIcon: '🚂', smallIcon: '🧸', name: 'zabawkę' }
  ];

  function nextTask(core) {
    const pair = PAIRS[Math.floor(Math.random() * PAIRS.length)];
    const askBig = Math.random() < 0.5;
    const targetSide = askBig ? 'big' : 'small';

    core.setPrompt(
      askBig ? 'Wskaż DUŻY obrazek' : 'Wskaż MAŁY obrazek',
      askBig ? 'Który obrazek jest duży?' : 'Który obrazek jest mały?'
    );

    const sides = [
      { side: 'big', icon: pair.bigIcon, sizePx: '5.2rem', label: 'Duży' },
      { side: 'small', icon: pair.smallIcon, sizePx: '2.1rem', label: 'Mały' }
    ].sort(() => Math.random() - 0.5);

    const cardsHtml = sides.map(item => `
      <button type="button" class="ans-btn" data-side="${item.side}" style="width:190px;height:175px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;">
        <span style="font-size:${item.sizePx};line-height:1;">${item.icon}</span>
      </button>
    `).join('');

    core.setMountHtml(`
      <div class="items-meadow" style="min-height:95px;background:#fdf2f8;border-color:#f9a8d4;">
        <span style="font-size:1.25rem;font-weight:800;color:#9d174d;">
          ${askBig ? '🔍 Szukamy dużego!' : '🔍 Szukamy małego!'}
        </span>
      </div>
      <div class="answers-row" id="size-opts">${cardsHtml}</div>
    `);

    document.querySelectorAll('#size-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.side === targetSide) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames['size-compare'] = {
    start(core) {
      nextTask(core);
    },
    nextTask
  };
})();
