(function () {
  let mode = 'recognize'; // recognize | count

  const ITEMS = [
    { val: 1, label: '1 zł', kind: 'coin', bg: '#fef08a', border: '#eab308' },
    { val: 2, label: '2 zł', kind: 'coin', bg: '#fde68a', border: '#d97706' },
    { val: 5, label: '5 zł', kind: 'coin', bg: '#e2e8f0', border: '#64748b' },
    { val: 10, label: '10 zł', kind: 'bill', bg: '#bbf7d0', border: '#16a34a' },
    { val: 20, label: '20 zł', kind: 'bill', bg: '#fbcfe8', border: '#db2777' },
    { val: 50, label: '50 zł', kind: 'bill', bg: '#bae6fd', border: '#0284c7' }
  ];

  function renderMoneyVisual(item) {
    if (item.kind === 'coin') {
      return `
        <span style="display:inline-flex;align-items:center;justify-content:center;width:78px;height:78px;border-radius:50%;background:${item.bg};border:4px solid ${item.border};font-weight:900;font-size:1.25rem;color:#0f172a;box-shadow:0 4px 0 rgba(0,0,0,0.12);">
          ${item.label}
        </span>
      `;
    }
    return `
      <span style="display:inline-flex;align-items:center;justify-content:center;min-width:122px;height:68px;padding:0 12px;border-radius:14px;background:${item.bg};border:4px solid ${item.border};font-weight:900;font-size:1.35rem;color:#0f172a;box-shadow:0 4px 0 rgba(0,0,0,0.12);">
        💵 ${item.label}
      </span>
    `;
  }

  function nextTask(core) {
    let promptTxt, speechTxt, visualHtml, correct, options;

    if (mode === 'recognize') {
      const target = ITEMS[Math.floor(Math.random() * ITEMS.length)];
      promptTxt = `Wskaż nominał: ${target.label}`;
      speechTxt = `Który to nominał: ${target.label}?`;
      correct = target.label;

      visualHtml = `
        <div style="font-size:1.3rem;font-weight:800;color:#0f172a;">
          Znajdź: <span style="color:#0369a1;">${target.label}</span>
        </div>
      `;

      const set = new Set([correct]);
      while (set.size < 4) {
        set.add(ITEMS[Math.floor(Math.random() * ITEMS.length)].label);
      }
      options = [...set].sort(() => Math.random() - 0.5).map(lbl => {
        const found = ITEMS.find(i => i.label === lbl) || ITEMS[0];
        return { value: lbl, html: renderMoneyVisual(found), isVisual: true };
      });
    } else {
      const count = 2 + Math.floor(Math.random() * 2); // 2 lub 3 elementy
      const picked = Array.from({ length: count }, () => ITEMS[Math.floor(Math.random() * ITEMS.length)]);
      const sum = picked.reduce((acc, it) => acc + it.val, 0);
      correct = `${sum} zł`;

      promptTxt = 'Policz ile jest razem pieniędzy';
      speechTxt = 'Policz ile razem jest złotych na ekranie';
      visualHtml = picked.map(renderMoneyVisual).join('');

      const numSet = new Set([sum]);
      while (numSet.size < 4) {
        const delta = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 6));
        const cand = sum + delta;
        if (cand >= 2) numSet.add(cand);
      }
      options = [...numSet].sort((a, b) => a - b).map(n => ({
        value: `${n} zł`,
        html: `${n} zł`,
        isVisual: false
      }));
    }

    core.setPrompt(promptTxt, speechTxt);

    const modeBtns = [
      { id: 'recognize', label: 'Rozpoznawanie' },
      { id: 'count', label: 'Liczenie sumy' }
    ].map(m =>
      `<button type="button" class="range-btn ${mode === m.id ? 'active' : ''}" data-m="${m.id}">${m.label}</button>`
    ).join('');

    const optsHtml = options.map(o =>
      `<button type="button" class="ans-btn" data-val="${o.value}" style="${o.isVisual ? 'padding:12px;min-width:130px;' : 'font-size:1.5rem;padding:14px 20px;'}">${o.html}</button>`
    ).join('');

    core.setMountHtml(`
      <div class="range-switch" id="money-mode-switch">${modeBtns}</div>
      <div class="items-meadow" style="background:#f0fdf4;border-color:#86efac;min-height:145px;">${visualHtml}</div>
      <div class="answers-row" id="money-opts">${optsHtml}</div>
    `);

    document.querySelectorAll('#money-mode-switch .range-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.m;
        nextTask(core);
      });
    });

    document.querySelectorAll('#money-opts .ans-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.val === correct) {
          btn.classList.add('correct-flash');
          core.completeTask();
        } else {
          core.playChime(false);
          btn.classList.add('dimmed');
        }
      });
    });
  }

  window.KidsGames.money = {
    start(core) { nextTask(core); },
    nextTask
  };
})();
