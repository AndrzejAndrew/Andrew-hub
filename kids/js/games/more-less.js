(function () {
  const EMOJIS = ['🍓', '🌟', '🐸', '🚗', '🍬', '🐢'];

  function nextTask(core) {
    const iconA = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
    let iconB = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
    if (iconB === iconA) iconB = '🎈';

    const countA = 1 + Math.floor(Math.random() * 9);
    let countB = 1 + Math.floor(Math.random() * 9);
    if (countB === countA) countB = countA < 9 ? countA + 1 : countA - 1;

    const correctSide = countA > countB ? 'A' : 'B';

    core.setPrompt('W którym zbiorze jest WIĘCEJ?', 'W którym zbiorze jest więcej elementów?');

    const renderGroup = (count, icon) =>
      Array.from({ length: count }, () => `<span style="font-size:2rem;">${icon}</span>`).join('');

    core.setMountHtml(`
      <div class="answers-row" id="more-opts" style="gap:18px;">
        <button type="button" class="ans-btn" data-side="A" style="flex:1 1 240px;max-width:340px;min-height:175px;padding:16px;font-size:1rem;">
          <div style="font-size:0.9rem;color:#64748b;margin-bottom:8px;">Zbiór 1</div>
          <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:6px;">${renderGroup(countA, iconA)}</div>
        </button>
        <button type="button" class="ans-btn" data-side="B" style="flex:1 1 240px;max-width:340px;min-height:175px;padding:16px;font-size:1rem;">
          <div style="font-size:0.9rem;color:#64748b;margin-bottom:8px;">Zbiór 2</div>
          <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:6px;">${renderGroup(countB, iconB)}</div>
        </button>
      </div>
    `);

    document.querySelectorAll('#more-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.side === correctSide) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames['more-less'] = {
    start(core) { nextTask(core); },
    nextTask
  };
})();
