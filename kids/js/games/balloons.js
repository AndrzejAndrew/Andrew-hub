(function () {
  let rafId = null;

  function stopFloat() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function nextTask(core) {
    stopFloat();
    const palette = [
      { id: 'red', name: 'czerwony', hex: '#ef4444', icon: '🍎' },
      { id: 'blue', name: 'niebieski', hex: '#3b82f6', icon: '🐳' },
      { id: 'yellow', name: 'żółty', hex: '#facc15', icon: '🌟' },
      { id: 'green', name: 'zielony', hex: '#22c55e', icon: '🐸' }
    ];
    const chosen = [...palette].sort(() => Math.random() - 0.5).slice(0, 3);
    const target = chosen[Math.floor(Math.random() * chosen.length)];

    core.setPrompt(`Dotknij ${target.name} balon`);
    core.setMountHtml('<div class="balloon-arena" id="kids-balloon-arena"></div>');

    const arena = document.getElementById('kids-balloon-arena');
    const arenaW = arena.clientWidth || 560;

    const nodes = chosen.map((col, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'balloon-btn';
      btn.style.background = col.hex;
      btn.textContent = col.icon;

      const x = Math.max(20, Math.min(arenaW - 115, ((idx + 0.5) * (arenaW / chosen.length)) - 47));
      const baseY = 125 + idx * 32;
      btn.style.left = `${x}px`;
      btn.style.top = `${baseY}px`;

      btn.addEventListener('click', () => {
        if (col.id === target.id) {
          stopFloat();
          btn.style.transform = 'scale(1.35)';
          btn.style.opacity = '0';
          core.completeTask();
        } else {
          core.playChime(false);
          btn.style.opacity = '0.35';
          btn.style.pointerEvents = 'none';
        }
      });

      arena.appendChild(btn);
      return { el: btn, baseY, phase: idx * 1.7 };
    });

    function tick(ts) {
      nodes.forEach(n => {
        n.el.style.top = `${n.baseY + Math.sin(ts / 550 + n.phase) * 20}px`;
      });
      rafId = requestAnimationFrame(tick);
    }
    rafId = requestAnimationFrame(tick);
  }

  window.KidsGames.balloons = {
    start(core) {
      core.onCleanup(stopFloat);
      nextTask(core);
    },
    nextTask
  };
})();
