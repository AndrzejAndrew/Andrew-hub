(function () {
  const SETS = [
    ['🍎', '⭐', '🍓', '🌈'],
    ['🐶', '🐱', '🦊', '🐢'],
    ['🚗', '🚂', '⛵', '🚀'],
    ['🌻', '🐞', '🦋', '🐝']
  ];

  function nextTask(core) {
    const palette = SETS[Math.floor(Math.random() * SETS.length)].sort(() => Math.random() - 0.5);
    const a = palette[0];
    const b = palette[1];
    const patternType = Math.random() < 0.65 ? 'ABAB' : 'AAB';

    let sequence, answer;
    if (patternType === 'ABAB') {
      sequence = [a, b, a, b];
      answer = a;
    } else {
      sequence = [a, a, b, a, a];
      answer = b;
    }

    core.setPrompt('Dokończ wzorek!', 'Co powinno być na końcu tego wzorku?');

    const distractors = [a, b, palette[2], palette[3]].filter((v, idx, arr) => v !== answer && arr.indexOf(v) === idx);
    const options = [answer, ...distractors.slice(0, 2)].sort(() => Math.random() - 0.5);

    const seqHtml = sequence.map(sym => `<span class="count-item" style="font-size:2.6rem;">${sym}</span>`).join('') +
      `<span class="count-item" style="font-size:2.4rem;padding:4px 12px;border-radius:14px;background:#fef08a;border:2px solid #facc15;">?</span>`;

    const optsHtml = options.map(opt =>
      `<button type="button" class="ans-btn" data-pat="${opt}" style="font-size:2.4rem;padding:14px 22px;">${opt}</button>`
    ).join('');

    core.setMountHtml(`
      <div class="items-meadow" style="background:#fefce8;border-color:#fde047;">${seqHtml}</div>
      <div class="answers-row" id="pattern-opts">${optsHtml}</div>
    `);

    document.querySelectorAll('#pattern-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.pat === answer) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames.pattern = {
    start(core) {
      nextTask(core);
    },
    nextTask
  };
})();
