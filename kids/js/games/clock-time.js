(function () {
  let stepMode = 'full'; // full | half | quarter

  function formatTime(h, m) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function formatSpeech(h, m) {
    if (m === 0) return `Która to godzina? ${h} zero zero`;
    if (m === 30) {
      const nextH = h === 12 ? 1 : h + 1;
      return `Która to godzina? W pół do ${nextH}`;
    }
    if (m === 15) return `Która to godzina? ${h} piętnaście`;
    return `Która to godzina? ${h} czterdzieści pięć`;
  }

  function drawAnalog(canvas, h, m) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const cx = w / 2;
    const cy = w / 2;
    const r = w / 2 - 12;

    ctx.clearRect(0, 0, w, w);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#0284c7';
    ctx.stroke();

    ctx.font = '800 17px sans-serif';
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let n = 1; n <= 12; n++) {
      const ang = (n * Math.PI) / 6 - Math.PI / 2;
      ctx.fillText(String(n), cx + Math.cos(ang) * (r - 22), cy + Math.sin(ang) * (r - 22));
    }

    const hourVal = (h % 12) + m / 60;
    const hAng = (hourVal * Math.PI) / 6 - Math.PI / 2;
    const mAng = (m * Math.PI) / 30 - Math.PI / 2;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(hAng) * (r * 0.48), cy + Math.sin(hAng) * (r * 0.48));
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(mAng) * (r * 0.74), cy + Math.sin(mAng) * (r * 0.74));
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0284c7';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#ef4444';
    ctx.fill();
  }

  function pickMinutes() {
    if (stepMode === 'full') return 0;
    if (stepMode === 'half') return 30;
    const q = [0, 15, 30, 45];
    return q[Math.floor(Math.random() * q.length)];
  }

  function nextTask(core) {
    const h = 1 + Math.floor(Math.random() * 12);
    const m = pickMinutes();
    const correct = formatTime(h, m);

    core.setPrompt('Która godzina jest na zegarze?', formatSpeech(h, m));

    const choices = new Set([correct]);
    while (choices.size < 4) {
      const rh = 1 + Math.floor(Math.random() * 12);
      const rm = pickMinutes();
      choices.add(formatTime(rh, rm));
    }

    const modes = [
      { id: 'full', label: 'Pełne (:00)' },
      { id: 'half', label: 'Wpół do (:30)' },
      { id: 'quarter', label: 'Kwadranse' }
    ].map(md =>
      `<button type="button" class="range-btn ${stepMode === md.id ? 'active' : ''}" data-md="${md.id}">${md.label}</button>`
    ).join('');

    const opts = [...choices]
      .sort(() => Math.random() - 0.5)
      .map(t => `<button type="button" class="ans-btn" data-t="${t}" style="font-size:1.55rem;padding:14px 20px;">${t}</button>`)
      .join('');

    core.setMountHtml(`
      <div class="range-switch" id="clktime-switch">${modes}</div>
      <div class="items-meadow" style="background:#f0f9ff;border-color:#7dd3fc;min-height:215px;">
        <canvas id="clock-time-canvas" width="200" height="200"></canvas>
      </div>
      <div class="answers-row" id="clock-time-opts">${opts}</div>
    `);

    const c = document.getElementById('clock-time-canvas');
    if (c) drawAnalog(c, h, m);

    document.querySelectorAll('#clktime-switch .range-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        stepMode = btn.dataset.md;
        nextTask(core);
      });
    });

    document.querySelectorAll('#clock-time-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.t === correct) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames['clock-time'] = {
    start(core) { nextTask(core); },
    nextTask
  };
})();
