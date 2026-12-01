(function () {
  let maxVal = 20;

  function nextTask(core) {
    const nums = [];
    const used = new Set();
    while (nums.length < 4) {
      const n = 1 + Math.floor(Math.random() * maxVal);
      if (!used.has(n)) {
        used.add(n);
        nums.push(n);
      }
    }

    const sorted = [...nums].sort((a, b) => a - b);
    const shuffled = [...nums].sort(() => Math.random() - 0.5);
    let pickedOrder = [];

    core.setPrompt('Ułóż liczby rosnąco (od najmniejszej)', 'Wskaż liczby od najmniejszej do największej');

    function renderBoard() {
      const slotsHtml = [0, 1, 2, 3].map(idx => {
        const val = pickedOrder[idx];
        return `
          <span class="info-chip" style="min-width:64px;text-align:center;font-size:1.35rem;background:${val !== undefined ? '#dcfce7' : '#f8fafc'};border-color:${val !== undefined ? '#22c55e' : '#cbd5e1'};">
            ${val !== undefined ? val : '?'}
          </span>
        `;
      }).join(' ➔ ');

      const tilesHtml = shuffled.map(n => {
        const already = pickedOrder.includes(n);
        return `
          <button type="button" class="ans-btn ${already ? 'dimmed' : ''}" data-n="${n}" style="font-size:1.6rem;padding:14px 20px;">
            ${n}
          </button>
        `;
      }).join('');

      core.setMountHtml(`
        <div class="range-switch">
          <button type="button" class="range-btn ${maxVal === 20 ? 'active' : ''}" id="asc-20">Do 20</button>
          <button type="button" class="range-btn ${maxVal === 100 ? 'active' : ''}" id="asc-100">Do 100</button>
        </div>
        <div class="items-meadow" style="background:#eff6ff;border-color:#93c5fd;min-height:115px;">
          ${slotsHtml}
        </div>
        <div class="answers-row" id="asc-tiles">${tilesHtml}</div>
      `);

      document.getElementById('asc-20')?.addEventListener('click', () => {
        maxVal = 20;
        nextTask(core);
      });
      document.getElementById('asc-100')?.addEventListener('click', () => {
        maxVal = 100;
        nextTask(core);
      });

      document.querySelectorAll('#asc-tiles .ans-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const val = Number(btn.dataset.n);
          const expected = sorted[pickedOrder.length];
          if (val === expected) {
            pickedOrder.push(val);
            core.playChime(true);
            if (pickedOrder.length === sorted.length) {
              core.completeTask();
            } else {
              renderBoard();
            }
          } else {
            core.playChime(false);
            btn.classList.add('dimmed');
          }
        });
      });
    }

    renderBoard();
  }

  window.KidsGames.ascending = {
    start(core) { nextTask(core); },
    nextTask
  };
})();
