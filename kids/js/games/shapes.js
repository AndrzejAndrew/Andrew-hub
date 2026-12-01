(function () {
  const SHAPES = [
    { id: 'circle', name: 'koło', svg: '<circle cx="42" cy="42" r="28" fill="#ef4444"/>' },
    { id: 'square', name: 'kwadrat', svg: '<rect x="16" y="16" width="52" height="52" rx="8" fill="#3b82f6"/>' },
    { id: 'triangle', name: 'trójkąt', svg: '<polygon points="42,14 70,64 14,64" fill="#22c55e"/>' },
    { id: 'star', name: 'gwiazdkę', svg: '<polygon points="42,10 50,31 73,31 54,45 61,67 42,54 23,67 30,45 11,31 34,31" fill="#f59e0b"/>' }
  ];

  function renderShapeSvg(shape, shadowMode = false) {
    const fillOverride = shadowMode ? ' fill="#94a3b8" opacity="0.45"' : '';
    const inner = shape.svg.replace(/fill="[^"]*"/g, fillOverride || 'fill="currentColor"');
    return `<svg viewBox="0 0 84 84" width="76" height="76">${inner}</svg>`;
  }

  function nextTask(core) {
    const pool = [...SHAPES].sort(() => Math.random() - 0.5).slice(0, 3);
    const target = pool[Math.floor(Math.random() * pool.length)];

    core.setPrompt(`Wskaż ${target.name}`);

    const optionsHtml = [...pool]
      .sort(() => Math.random() - 0.5)
      .map(s => `
        <button type="button" class="ans-btn" data-shape="${s.id}" style="min-width:120px;padding:14px 20px;">
          ${renderShapeSvg(s, false)}
        </button>
      `).join('');

    core.setMountHtml(`
      <div class="items-meadow" style="flex-direction:column;gap:8px;min-height:150px;">
        <div style="font-size:0.95rem;font-weight:800;color:#475569;">Szukamy kształtu:</div>
        <div>${renderShapeSvg(target, true)}</div>
      </div>
      <div class="answers-row" id="shapes-opts">${optionsHtml}</div>
    `);

    document.querySelectorAll('#shapes-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.shape === target.id) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames.shapes = {
    start(core) {
      nextTask(core);
    },
    nextTask
  };
})();
