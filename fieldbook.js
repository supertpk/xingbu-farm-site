(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const logKey = 'xingbu-fieldbook-v1';
  const refresh = '先确认田形、完成覆盖标记，再生成最新排布。';
  const goals = { king: '梦幻果王', balanced: '丰硕奇异兼顾', balance: '双重配平', large: '丰硕', odd: '奇异' };
  const fertilizers = { quality: '优先提质', speed: '优先催熟', yield: '优先增产' };
  const make = (tag, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
  const action = (label, fn) => Object.assign(make('button', label, 'secondary-button'), { type: 'button', onclick: fn });
  const validInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

  // Only the inputs travel in a link. Replaying them uses the planner's fixed random seed.
  function encode(config) {
    const bytes = new TextEncoder().encode(JSON.stringify(config));
    return '#farm1=' + btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  }

  function decode(hash) {
    if (hash.length > 9500 || !/^#farm1=[\w-]+$/.test(hash)) throw Error();
    const bytes = Uint8Array.from(atob(hash.slice(7).replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    const { rows, cols, plots, scarecrow, coverage, goal, kingBalance, fertilizerGoal, target, kingUnlocked, active, observedCoverage, crops } = data;
    const mask = a => a === null || (Array.isArray(a) && a.length === rows * cols && a.every(v => typeof v === 'boolean'));
    if (!validInt(rows, 1, 9) || !validInt(cols, 1, 10) || !validInt(plots, 1, rows * cols)
      || !validInt(coverage, 1, 30) || typeof scarecrow !== 'boolean' || typeof kingUnlocked !== 'boolean'
      || !Object.keys(goals).includes(goal) || !Object.keys(fertilizers).includes(fertilizerGoal)
      || !['counts', 'variants', 'inventory'].includes(kingBalance)
      || !mask(active) || (active && active.filter(Boolean).length !== plots)
      || !mask(observedCoverage) || (observedCoverage && observedCoverage.filter(Boolean).length > 30)
      || !Array.isArray(crops) || !validInt(crops.length, 1, 26)) throw Error();
    const names = new Set();
    const clean = crops.map(({ id, name, seeds, large, odd, days }, i) => {
      if (typeof name !== 'string' || !name.trim() || name.length > 30 || /[\x00-\x1f]/.test(name)
        || id !== String.fromCharCode(65 + i) || !validInt(large, 0, 1000000) || !validInt(odd, 0, 1000000)
        || (seeds !== null && !validInt(seeds, 0, 1000000)) || (days !== null && !validInt(days, 1, 365))) throw Error();
      name = name.trim();
      name = FarmData.crops.find(c => c.aliases.includes(name))?.name || name;
      if (names.has(name.toLocaleLowerCase())) throw Error();
      names.add(name.toLocaleLowerCase());
      return { id, name, seeds, large, odd, days };
    });
    if (target !== null && !clean.some(c => c.id === target)) throw Error();
    return { rows, cols, plots, scarecrow, coverage, goal, kingBalance, fertilizerGoal, target, kingUnlocked, active, observedCoverage, crops: clean };
  }

  function trial(fertilizerGoal) {
    return { rows: 8, cols: 9, plots: 65, scarecrow: true, coverage: 30, goal: 'king', kingBalance: 'inventory',
      kingUnlocked: true, fertilizerGoal, crops: [
        { name: '辣椒', large: 2, odd: 2 }, { name: '小麦', large: 0, odd: 3 }, { name: '玉米', large: 4, odd: 0 }
      ] };
  }

  function draw({ config, result, palette, position, fertilizer }) {
    const { rows, cols, crops } = config;
    const canvas = document.createElement('canvas');
    const step = Math.min(122, Math.floor(1000 / cols));
    const left = (1200 - step * cols) / 2;
    const base = 260 + step * rows;
    canvas.width = 1800;
    canvas.height = Math.ceil((base + 199 + Math.ceil(crops.length / 2) * 62) * 1.5);
    const ctx = canvas.getContext('2d');
    ctx.scale(1.5, 1.5);
    const green = '#254332';
    function box(x, y, width, height, color, radius = 12) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, radius);
      ctx.fill();
    }
    function label(str, x, y, size, color = green, align = 'center', limit = 1100) {
      ctx.fillStyle = color;
      ctx.font = 'bold ' + size + 'px "Microsoft YaHei", "PingFang SC", sans-serif';
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(str, x, y, limit);
    }
    box(0, 0, 1200, canvas.height, '#faf7ee', 0);
    box(0, 0, 1200, 166, green, 0);
    label('谷地种植簿   /   播种与施肥图', 54, 55, 40, '#fff9eb', 'left');
    label(goals[config.goal] + '   ·   ' + fertilizers[config.fertilizerGoal], 1146, 55, 26, '#f6d28c', 'right');
    label(rows + ' × ' + cols + ' 田地    /    已种 ' + result.used + ' 格    /    果王候选 ' + result.projects.length +
      ' 处，互不重叠 ' + result.metrics.kingIndependent + ' 处', 54, 119, 26, '#ecf3df', 'left');
    for (let col = 0; col < cols; col++) label(col + 1, left + (col + .5) * step, 204, 26);
    for (let row = 0; row < rows; row++) label(row + 1, left - 40, 232 + (row + .5) * step, 26);
    result.cells.forEach((cell, i) => {
      const x = left + i % cols * step, y = 232 + Math.floor(i / cols) * step;
      const [fill, ink] = cell ? palette[cell.cropId.charCodeAt(0) - 65] : ['#eae7de', '#757e70'];
      box(x + 3, y + 3, step - 6, step - 6, fill);
      if (result.kingCells[i]) { ctx.lineWidth = 4; ctx.strokeStyle = '#925122'; ctx.stroke(); }
      if (result.covered[i]) box(x + step - 24, y + 11, 12, 12, green, 6);
      const mid = x + step / 2;
      if (cell) {
        label(cell.cropId, mid, y + step * .38, 39, ink);
        label(({ large: '丰硕', odd: '奇异' })[cell.kind] || '苗·' + fertilizer[i], mid, y + step * .75, 21, ink);
      } else label(result.active[i] ? '空' : '·', mid, y + step / 2, 31, ink);
    });
    label('稻草人  ' + position + '     /     绿点为估算覆盖     /     棕框为果王候选区', 60, base + 6, 24, green, 'left');
    label('苗旁肥料    星  精品提质肥     芽  速生促根肥     果  硕果累累肥     ·  未解锁     空  可种空位', 60, base + 54, 23, '#626951', 'left');
    crops.forEach((crop, i) => {
      const x = 58 + i % 2 * 555, y = base + 118 + Math.floor(i / 2) * 62;
      const counts = result.counts[crop.id];
      box(x, y - 23, 48, 46, palette[i][0]);
      label(crop.id, x + 24, y, 25, palette[i][1]);
      label(crop.name, x + 64, y, 25, green, 'left', 205);
      label('苗 ' + counts.seed + '   丰 ' + counts.large + '   奇 ' + counts.odd, x + 283, y, 23, green, 'left', 230);
    });
    label('《星布谷地》玩家工具    ·    候选数量不代表实际产量', 600, canvas.height / 1.5 - 42, 22, '#627159');
    return canvas;
  }

  function download(plan) {
    draw(plan).toBlob(blob => {
      if (!blob) { $('plan-feedback').textContent = '图片生成失败，请重试。'; return; }
      const a = make('a');
      a.href = URL.createObjectURL(blob);
      a.download = '谷地种植簿-' + plan.config.plots + '格播种图.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    });
  }
  async function thumbnail(file) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) throw Error();
    const img = await createImageBitmap(file);
    const c = document.createElement('canvas');
    const factor = Math.min(1, 900 / Math.max(img.width, img.height));
    c.width = Math.max(1, Math.round(img.width * factor));
    c.height = Math.max(1, Math.round(img.height * factor));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    img.close();
    return c.toDataURL('image/jpeg', .78);
  }

  function journal(current, preview) {
    const feedback = $('log-feedback');
    let entries = [];
    try {
      const saved = JSON.parse(localStorage.getItem(logKey));
      if (Array.isArray(saved)) entries = saved.filter(e => e?.config?.crops?.length && e?.forecast?.length && e?.actual);
    } catch { /* The planner can run without storage. */ }
    function save() {
      try {
        localStorage.setItem(logKey, JSON.stringify(entries));
        feedback.textContent = '已保存到当前浏览器。';
        return true;
      } catch {
        feedback.textContent = '浏览器存储空间不足或不可用，变更未保存。请先下载播种图。';
        return false;
      }
    }

    function card(entry) {
      const { config, forecast, actual } = entry;
      const panel = make('details', '', 'entry');
      panel.open = true;
      const heading = make('summary', entry.date + '　' + config.plots + ' 格 · ' + goals[config.goal] + ' · ' + fertilizers[config.fertilizerGoal]);
      const grid = make('div', '', 'record-grid');
      panel.append(heading, make('p', '填采收后可用于下一茬的整株总数，含原有余量。估值按邻株机会折算，实际出率未知。', 'panel-copy'), grid);
      forecast.forEach((c, i) => {
        const row = make('div', '', 'record-row');
        const title = make('div');
        title.append(make('strong', c.name), make('p', '播前丰 ' + c.largeInventory + ' / 奇 ' + c.oddInventory +
          '　明日估值丰 ' + c.projectedLarge + ' / 奇 ' + c.projectedOdd, 'plan-help'));
        const outcome = make('strong', '', 'comparison');
        const compare = () => {
          if (row.querySelector('input:invalid')) { outcome.textContent = '请检查库存数量'; return; }
          const [large, odd] = actual[i];
          const gap = large - odd;
          outcome.textContent = large === null || odd === null ? '待采收'
            : (gap ? '还差 ' + Math.abs(gap) + ' 株' + (gap > 0 ? '奇异' : '丰硕') : '已配平') +
              ' · 可配 ' + Math.min(large, odd) + ' 对';
        };
        row.append(title);
        ['实有丰硕', '实有奇异'].forEach((key, j) => {
          const label = make('label', key, 'field');
          const input = Object.assign(make('input'), { type: 'number', min: 0, max: 1000090, step: 1, placeholder: '待填', value: actual[i][j] ?? '' });
          input.setAttribute('aria-label', c.name + key);
          input.oninput = () => {
            if (!input.validity.valid) {
              outcome.textContent = '请填有效的非负整数';
              return;
            }
            actual[i][j] = input.value === '' ? null : input.valueAsNumber;
            compare();
            save();
          };
          label.append(input);
          row.append(label);
        });
        compare();
        row.append(outcome);
        grid.append(row);
      });
      const actions = make('div', '', 'plan-actions');
      const file = Object.assign(make('input'), { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true });
      const photo = Object.assign(make('img'), { alt: '本次实际收获截图', hidden: !entry.photo });
      if (entry.photo) photo.src = entry.photo;
      const remove = action('移除截图', () => {
        delete entry.photo;
        photo.hidden = remove.hidden = true;
        save();
      });
      remove.hidden = !entry.photo;
      file.onchange = async () => {
        if (!file.files.length) return;
        try {
          entry.photo = await thumbnail(file.files[0]);
          photo.src = entry.photo;
          photo.hidden = remove.hidden = false;
          save();
        } catch { feedback.textContent = '请选一张有效的 JPG、PNG 或 WebP 图片，最大 20 MB。'; }
        file.value = '';
      };
      actions.append(action('回看播种图', () => preview(config, '种植记录预览')), file,
        action('添加收获截图', () => file.click()), remove,
        action('删除记录', () => {
          if (!confirm('删除本次记录和附带的截图？')) return;
          entries = entries.filter(e => e !== entry);
          panel.remove();
          save();
        }));
      panel.append(actions, photo);
      return panel;
    }
    entries.forEach(entry => {
      const panel = card(entry);
      panel.open = false;
      $('entries').append(panel);
    });
    $('record-plan').onclick = () => {
      const state = current();
      if (!state) { feedback.textContent = refresh; return; }
      if (entries.length >= 10) { feedback.textContent = '已保存 10 茬，请先删除不需要的记录。'; return; }
      const entry = {
        date: new Date().toLocaleString('zh-CN', { hour12: false }),
        config: structuredClone(state.config), forecast: state.result.metrics.balanceForecast.crops,
        actual: state.config.crops.map(() => [null, null])
      };
      entries.unshift(entry);
      $('entries').prepend(card(entry));
      save();
    };
  }

  function start(current, preview) {
    const message = $('plan-feedback');
    const form = $('link-form');
    const input = $('link-input');
    const showHash = hash => {
      try {
        if (hash === '#trial-75') {
          return preview({ ...trial('quality'), rows: 9, plots: 75, crops: [
            { name: '小麦', large: 3, odd: 5 }, { name: '番茄' }, { name: '胡萝卜' }
          ] }, '75 格示例 · 果王后双重配平');
        }
        if (hash === '#trial-quality' || hash === '#trial-speed') {
          const mode = hash.slice(7);
          return preview(trial(mode), '65 格实验 · ' + fertilizers[mode]);
        }
        if (!hash.startsWith('#farm')) return false;
        return preview(decode(hash), '好友方案预览');
      } catch {
        message.textContent = '无法读取方案，请复制完整链接再试。';
        return false;
      }
    };
    $('copy-plan').onclick = async () => {
      const state = current();
      if (!state) { message.textContent = refresh; return; }
      const base = location.protocol === 'file:' ? 'https://supertpk.github.io/xingbu-farm-site/' : location.origin + location.pathname;
      const link = base + encode(state.config);
      try {
        await navigator.clipboard.writeText(link);
        message.textContent = '方案链接已复制，朋友打开即可预览。';
      } catch {
        form.hidden = false;
        input.value = link;
        input.select();
        message.textContent = '浏览器未允许自动复制，请手动复制选中的链接。';
      }
    };
    $('png-plan').onclick = () => {
      const plan = current();
      if (!plan) { message.textContent = refresh; return; }
      download(plan);
    };
    $('open-plan').onclick = () => {
      form.hidden = !form.hidden;
      if (!form.hidden) { input.value = ''; input.focus(); }
    };
    form.onsubmit = event => {
      event.preventDefault();
      const value = input.value.trim();
      if (showHash(value.slice(value.indexOf('#')))) form.hidden = true;
      else message.textContent = '无法导入，请确认链接完整并等待排布完成。';
    };
    journal(current, preview);
    window.addEventListener('hashchange', () => showHash(location.hash));
    if (!showHash(location.hash) && location.hash.startsWith('#farm')) {
      const warning = make('p', '方案链接无效，已保留原设置。请检查链接是否完整。', 'preview-strip');
      warning.setAttribute('role', 'alert');
      $('preview-strip').before(warning);
      warning.scrollIntoView();
    }
  }
  globalThis.FieldBook = { start };
})();
