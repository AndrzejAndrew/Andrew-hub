(function () {
  const ANIMALS = [
    { id: 'cat', name: 'kotek', promptName: 'kotka', icon: '🐱', sound: 'miau, miau' },
    { id: 'dog', name: 'piesek', promptName: 'pieska', icon: '🐶', sound: 'hau, hau' },
    { id: 'cow', name: 'krówka', promptName: 'krówkę', icon: '🐮', sound: 'muuu' },
    { id: 'frog', name: 'żabka', promptName: 'żabkę', icon: '🐸', sound: 'kum, kum' },
    { id: 'owl', name: 'sówka', promptName: 'sówkę', icon: '🦉', sound: 'huuu, huuu' },
    { id: 'duck', name: 'kaczuszka', promptName: 'kaczuszkę', icon: '🦆', sound: 'kwa, kwa' }
  ];

  function nextTask(core) {
    const choices = [...ANIMALS].sort(() => Math.random() - 0.5).slice(0, 3);
    const target = choices[Math.floor(Math.random() * choices.length)];

    core.setPrompt(
      `Wskaż ${target.promptName} (${target.sound})`,
      `Kto robi ${target.sound}? Wskaż ${target.promptName}!`
    );

    const cardsHtml = choices.map(a => `
      <button type="button" class="ans-btn" data-animal="${a.id}" style="min-width:130px;padding:18px 22px;display:flex;flex-direction:column;align-items:center;gap:6px;">
        <span style="font-size:3.2rem;line-height:1;">${a.icon}</span>
        <span style="font-size:1.05rem;font-weight:800;color:#334155;">${a.name}</span>
      </button>
    `).join('');

    core.setMountHtml(`
      <div class="items-meadow" style="min-height:110px;background:#fdf2f8;border-color:#f9a8d4;">
        <span style="font-size:2.4rem;">🔊</span>
        <span style="font-size:1.25rem;font-weight:800;color:#9d174d;">„${target.sound}!”</span>
      </div>
      <div class="answers-row" id="animals-opts">${cardsHtml}</div>
    `);

    document.querySelectorAll('#animals-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.animal === target.id) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames.animals = {
    start(core) {
      nextTask(core);
    },
    nextTask
  };
})();
