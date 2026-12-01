(function () {
  let allowHalfHour = false;

  function formatDigital(hour, half) {
    const hStr = String(hour).padStart(2, '0');
    return half ? `${hStr}:30` : `${hStr}:00`;
  }

  function formatSpeech(hour, half) {
    if (!half) return `Która to godzina? ${hour} zero zero`;
    const nextH = hour === 12 ? 1 : hour + 1;
    return `Która to godzina? W pół do ${nextH}`;
  }

  function drawClockCanvas(canvas, hour, half) {
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2 - 10;

    ctx.clearRect(0, 0, size, size);

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#3b82f6';
    ctx.stroke();

    ctx.font = '800 18px sans-serif';
    ctx.fillStyle = '#1e293b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let n = 1; n <= 12; n++) {
      const ang = (n * Math.PI) / 6 - Math.PI / 2;
      const tx = cx + Math.cos(ang) * (r - 22);
      const ty = cy + Math.sin(ang) * (r - 22);
      ctx.fillText(String(n), tx, ty);
    }

    const hourVal = (hour % 12) + (half ? 0.5 : 0);
    const hourAng = (hourVal * Math.PI) / 6 - Math.PI / 2;
    const minVal = half ? 30 : 0;
    const minAng = (minVal * Math.PI) / 30 - Math.PI / 2;

    // Wskazówka godzinowa (krótsza, grubsza)
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(hourAng) * (r * 0.48), cy + Math.sin(hourAng) * (r * 0.48));
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    // Wskazówka minutowa (dłuższa)
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(minAng) * (r * 0.72), cy + Math.sin(minAng) * (r * 0.72));
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2563eb';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#ef4444';
    ctx.fill();
  }

  function nextTask(core) {
    const hour = 1 + Math.floor(Math.random() * 12);
    const half = allowHalfHour && Math.random() < 0.5;
    const correct = formatDigital(hour, half);

    core.setPrompt('Która to godzina na zegarze?', formatSpeech(hour, half));

    const choices = new Set([correct]);
    while (choices.size < 4) {
      const randH = 1 + Math.floor(Math.random() * 12);
      const randHalf = allowHalfHour && Math.random() < 0.5;
      choices.add(formatDigital(randH, randHalf));
    }

    const optsHtml = [...choices]
      .sort(() => Math.random() - 0.5)
      .map(label => `<button type="button" class="ans-btn" data-time="${label}" style="font-size:1.55rem;padding:14px 20px;">${label}</button>`)
      .join('');

    core.setMountHtml(`
      <div class="range-switch">
        <button type="button" class="range-btn ${!allowHalfHour ? 'active' : ''}" id="clk-full">Pełne godziny</button>
        <button type="button" class="range-btn ${allowHalfHour ? 'active' : ''}" id="clk-half">Z wpół do (:30)</button>
      </div>
      <div class="items-meadow" style="background:#eff6ff;border-color:#93c5fd;min-height:215px;">
        <canvas id="kids-clock-canvas" width="200" height="200"></canvas>
      </div>
      <div class="answers-row" id="clock-opts">${optsHtml}</div>
    `);

    const canvas = document.getElementById('kids-clock-canvas');
    if (canvas) drawClockCanvas(canvas, hour, half);

    document.getElementById('clk-full')?.addEventListener('click', () => {
      allowHalfHour = false;
      nextTask(core);
    });
    document.getElementById('clk-half')?.addEventListener('click', () => {
      allowHalfHour = true;
      nextTask(core);
    });

    document.querySelectorAll('#clock-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.time === correct) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames.clock = {
    start(core) {
      nextTask(core);
    },
    nextTask
  };
})();
