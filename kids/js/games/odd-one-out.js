(function () {
  const GROUPS = [
    {
      name: 'owoce',
      items: ['🍎', '🍌', '🍓', '🍇', '🍐'],
      outsiders: ['🚗', '🧸', '⚽', '🚂']
    },
    {
      name: 'pojazdy',
      items: ['🚗', '🚂', '⛵', '🚀', '🚌'],
      outsiders: ['🍎', '🐸', '🌻', '🍓']
    },
    {
      name: 'zwierzęta',
      items: ['🐶', '🐱', '🦊', '🐸', '🐢'],
      outsiders: ['🚗', '🍎', '⭐', '🚂']
    },
    {
      name: 'przyroda i pogoda',
      items: ['☀️', '🌈', '🌻', '🌸', '🍀'],
      outsiders: ['🐱', '🚂', '⚽', '🧸']
    }
  ];

  function nextTask(core) {
    const group = GROUPS[Math.floor(Math.random() * GROUPS.length)];
    const sameThree = [...group.items].sort(() => Math.random() - 0.5).slice(0, 3);
    const intruder = group.outsiders[Math.floor(Math.random() * group.outsiders.length)];

    core.setPrompt('Co tu nie pasuje?', 'Który obrazek nie pasuje do reszty?');

    const cards = [
      ...sameThree.map((icon, idx) => ({ id: `ok-${idx}`, icon, isIntruder: false })),
      { id: 'intruder', icon: intruder, isIntruder: true }
    ].sort(() => Math.random() - 0.5);

    const optsHtml = cards.map(c => `
      <button type="button" class="ans-btn" data-intruder="${c.isIntruder ? '1' : '0'}" style="min-width:125px;padding:18px 22px;font-size:3rem;">
        ${c.icon}
      </button>
    `).join('');

    core.setMountHtml(`
      <div class="items-meadow" style="min-height:95px;background:#f0fdf4;border-color:#86efac;">
        <span style="font-size:1.2rem;font-weight:800;color:#166534;">
          Wskaż element z innej grupy
        </span>
      </div>
      <div class="answers-row" id="odd-opts">${optsHtml}</div>
    `);

    document.querySelectorAll('#odd-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.intruder === '1') {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames['odd-one-out'] = {
    start(core) {
      nextTask(core);
    },
    nextTask
  };
})();
