(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const form = $('planner-form');
  const colors = [
    ['#f0c88c', '#55371d'], ['#ccd998', '#303f24'], ['#e4bad4', '#592d49'],
    ['#b7d9dc', '#234950'], ['#edaa94', '#61281f'], ['#d5c8f2', '#42335b'],
    ['#e8da89', '#494016'], ['#d0dcbd', '#314230'],
  ];
  const kindLabel = { seed: '播种', large: '丰硕', odd: '奇异' };
  const initials = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const storageKey = 'xingbu-farm-settings-v2';
  const data = globalThis.FarmData;
  let result;
  let lastCrops = [];
  let view = 'planting';
  let selected = -1;
  let selectedProject = null;
  let manualLayout = null;
  let editingLayout = false;
  let observedCoverage = null;
  let coverageDraft = null;
  let coverageFeedback = '';
  let lastConfig;
  let running = false;
  let preview = false;
  let original;
  const book = globalThis.FieldBook;
  function persist(config) {
    if (preview) return;
    try { localStorage.setItem(storageKey, JSON.stringify(config)); }
    catch { $('plan-feedback').textContent = '浏览器无法保存设置，请复制链接留存。'; }
  }
  let fertilizerGoal = 'quality';

  function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function setCropColor(node, index) {
    const cycle = Math.floor(index / colors.length);
    if (cycle) {
      const hue = (index * 137.508) % 360;
      node.style.setProperty('--crop-color', `hsl(${hue} 54% 79%)`);
      node.style.setProperty('--crop-ink', `hsl(${hue} 42% 24%)`);
    } else {
      node.style.setProperty('--crop-color', colors[index][0]);
      node.style.setProperty('--crop-ink', colors[index][1]);
    }
  }

  function cropInfo(name) {
    return data.crops.find((crop) => crop.name === name || (crop.aliases || []).includes(name));
  }

  function timeLabel(days) {
    return days ? `${days} 天` : '待填写';
  }

  function inputField(label, key, value, props) {
    const wrapper = element('label', 'field', label);
    const input = Object.assign(document.createElement('input'), props);
    input.value = value ?? '';
    input.dataset.field = key;
    wrapper.append(input);
    return wrapper;
  }

  function updateMarks() {
    const cards = [...$('crop-list').children];
    cards.forEach((card, index) => {
      const marker = card.querySelector('.crop-mark');
      marker.textContent = initials[index];
      setCropColor(marker, index);
      card.querySelector('.icon-button').disabled = cards.length === 1;
    });
    $('add-crop').disabled = cards.length === 26;
    const target = $('target');
    const previous = target.selectedOptions[0]?.textContent;
    target.replaceChildren(Object.assign(element('option', '', '所有作物'), { value: '' }));
    cards.forEach((card, index) => {
      const name = card.querySelector('[data-field="name"]').value.trim();
      if (name) target.append(Object.assign(element('option', '', name), { value: initials[index] }));
    });
    const same = [...target.options].find((choice) => choice.textContent === previous);
    target.value = same?.value ?? '';
  }

  function appendCrop(crop = {}) {
    const card = element('div', 'crop-card');
    const header = element('div', 'crop-head');
    const nameField = inputField('作物名称', 'name', crop.name, {
      placeholder: '选择或输入名称', type: 'text', maxLength: 30, required: true,
      autocomplete: 'off',
    });
    const name = nameField.querySelector('input');
    name.setAttribute('list', 'crop-catalog');
    const remove = element('button', 'icon-button', '×');
    remove.type = 'button';
    remove.setAttribute('aria-label', '移除这项作物');
    remove.addEventListener('click', () => { card.remove(); updateMarks(); markDirty(); });
    header.append(element('span', 'crop-mark'), nameField, remove);

    const fields = element('div', 'crop-fields');
    const quantity = { type: 'number', min: '0', step: '1', max: '1000000' };
    fields.append(
      inputField('种子', 'seeds', crop.seeds, { ...quantity, placeholder: '不限' }),
      inputField('丰硕', 'large', crop.large ?? 0, quantity),
      inputField('奇异', 'odd', crop.odd ?? 0, quantity),
      inputField('天数', 'days', Object.hasOwn(crop, 'days') ? crop.days : cropInfo(crop.name)?.days, {
        type: 'number', min: '1', step: '1', max: '365', placeholder: '未知',
      }),
    );
    const time = fields.querySelector('[data-field="days"]');
    const hint = element('p', 'crop-hint');
    const setTimeHint = () => {
      const known = cropInfo(name.value.trim());
      hint.textContent = known?.days && Number(time.value) === known.days
        ? `图鉴 ${timeLabel(known.days)} · 可收 ${known.harvests} 轮`
        : time.value ? `自填 · ${timeLabel(Number(time.value))}` : '生长周期待填写';
    };
    name.addEventListener('change', () => {
      const value = name.value.trim();
      const current = cropInfo(value);
      const previous = cropInfo(name.dataset.previous);
      if (current) name.value = current.name;
      if (!time.value || previous?.days === Number(time.value)) time.value = current?.days ?? '';
      name.dataset.previous = name.value;
      setTimeHint();
      updateMarks();
    });
    name.dataset.previous = crop.name || '';
    time.addEventListener('input', setTimeHint);
    setTimeHint();
    card.append(header, fields, hint);
    $('crop-list').append(card);
    updateMarks();
    return name;
  }

  function limits() {
    const size = Number($('rows').value) * Number($('cols').value);
    $('plots').max = Math.max(1, Math.min(90, size || 90));
    $('coverage').disabled = !$('use-scarecrow').checked;
    $('plots').readOnly = Boolean(manualLayout);
    $('auto-layout').hidden = !manualLayout;
    for (const id of ['rows', 'cols']) $(id).readOnly = editingLayout;
    const editButton = $('edit-layout');
    editButton.textContent = editingLayout ? '确认田形' : '手动标出可种格';
    editButton.setAttribute('aria-pressed', String(editingLayout));
    const king = form.querySelector('[name="goal"]:checked')?.value === 'king';
    $('king-balance-options').hidden = !king;
    $('king-balance-options').disabled = !king;
  }

  function settings() {
    const used = new Set();
    const crops = [...$('crop-list').children].map((row, index) => {
      const inputs = Object.fromEntries([...row.querySelectorAll('input[data-field]')].map((input) => [input.dataset.field, input.value.trim()]));
      const name = cropInfo(inputs.name)?.name ?? inputs.name;
      const normalized = name.toLocaleLowerCase();
      if (!name) throw new Error('请给每项作物填一个名称。');
      if (used.has(normalized)) throw new Error(`「${name}」填了两次，请把它们的库存合在同一项。`);
      used.add(normalized);
      return {
        id: initials[index], name, seeds: inputs.seeds === '' ? null : Number(inputs.seeds),
        large: Number(inputs.large), odd: Number(inputs.odd), days: Number(inputs.days) || null,
      };
    });
    return {
      rows: Number($('rows').value), cols: Number($('cols').value), plots: Number($('plots').value),
      scarecrow: $('use-scarecrow').checked, coverage: Math.min(30, Math.max(1, Math.trunc(Number($('coverage').value)) || 30)),
      goal: form.querySelector('[name="goal"]:checked').value,
      kingBalance: form.querySelector('[name="king-balance"]:checked').value, fertilizerGoal, crops,
      target: $('target').value || null,
      kingUnlocked: $('king-unlocked').checked, active: manualLayout?.cells.slice() ?? null,
      observedCoverage: observedCoverage?.slice() ?? null,
    };
  }

  const example = {
    rows: 8, cols: 9, plots: 65, scarecrow: true, coverage: 30, goal: 'king', kingBalance: 'variants', kingUnlocked: true,
    crops: [{ name: '辣椒', large: 2, odd: 2 }, { name: '小麦' }, { name: '玉米' }],
  };

  function load(saved) {
    for (const id of ['rows', 'cols', 'plots', 'coverage']) $(id).value = saved[id];
    $('use-scarecrow').checked = saved.scarecrow;
    $('king-unlocked').checked = saved.kingUnlocked !== false;
    manualLayout = Array.isArray(saved.active) && saved.active.length === saved.rows * saved.cols && saved.active.some(Boolean)
      ? { rows: saved.rows, cols: saved.cols, cells: saved.active.map(Boolean) } : null;
    const reference = saved.observedCoverage ?? saved.scarecrowCovered;
    observedCoverage = Array.isArray(reference) && reference.length === saved.rows * saved.cols ? reference.map(Boolean) : null;
    coverageDraft = null;
    coverageFeedback = '';
    editingLayout = false;
    const goal = [...form.querySelectorAll('[name="goal"]')].find((input) => input.value === saved.goal);
    (goal || form.querySelector('[value="king"]')).checked = true;
    const balance = ['counts', 'inventory'].includes(saved.kingBalance) ? saved.kingBalance : 'variants';
    form.querySelector(`[name="king-balance"][value="${balance}"]`).checked = true;
    fertilizerGoal = ['speed', 'yield'].includes(saved.fertilizerGoal) ? saved.fertilizerGoal : 'quality';
    $('fertilizer-goal').value = fertilizerGoal;
    $('crop-list').replaceChildren();
    saved.crops.slice(0, 26).forEach(appendCrop);
    if (!$('crop-list').children.length) appendCrop();
    $('target').value = saved.target || '';
    limits();
  }

  function cropName(id) {
    return lastCrops.find((crop) => crop.id === id)?.name ?? id;
  }

  function coord(index) {
    return `${Math.floor(index / result.cols) + 1} 行 ${index % result.cols + 1} 列`;
  }

  function projectAt(row, col) {
    return result.projects.filter((project) => row >= project.row && row <= project.row + 1 && col >= project.col && col <= project.col + 1);
  }

  function scarecrowSide(scarecrow) {
    if ((scarecrow.row === -1 || scarecrow.row === result.rows) && (scarecrow.col === -1 || scarecrow.col === result.cols)) {
      const vertical = scarecrow.row === -1 ? '上' : '下';
      const horizontal = scarecrow.col === -1 ? '左' : '右';
      return `田外${horizontal}${vertical}角`;
    }
    if (scarecrow.row === -1) return `第 ${scarecrow.col + 1} 列上方`;
    if (scarecrow.row === result.rows) return `第 ${scarecrow.col + 1} 列下方`;
    if (scarecrow.col === -1) return `第 ${scarecrow.row + 1} 行左侧`;
    if (scarecrow.col === result.cols) return `第 ${scarecrow.row + 1} 行右侧`;
    return `第 ${scarecrow.row + 1} 行第 ${scarecrow.col + 1} 列的空位`;
  }

  function hasScarecrowPosition(scarecrow) {
    return Number.isInteger(scarecrow?.row) && Number.isInteger(scarecrow?.col);
  }

  function fertilizerAt(index) {
    const cell = result.cells[index];
    if (cell?.kind !== 'seed') return null;
    const row = Math.floor(index / result.cols);
    const col = index % result.cols;
    const isKingSeed = lastConfig.goal === 'king' && projectAt(row, col).length > 0;
    const days = lastCrops.find((crop) => crop.id === cell.cropId)?.days;
    if (isKingSeed) {
      return days > 1
        ? { tone: 'speed', reason: '先留好成熟配对，再给这组同日成熟的果王苗施肥，可提前一天成熟。' }
        : { tone: 'quality', reason: days ? '给一日果王苗施肥是公测攻略的建议。' : '先填写成熟天数，再判断是否改用速生促根肥。' };
    }
    if (fertilizerGoal === 'speed' && days > 1) {
      return { tone: 'speed', reason: `按图鉴周期由 ${days} 天缩短到 ${days - 1} 天。` };
    }
    if (fertilizerGoal === 'yield') return { tone: 'yield', reason: '用来争取单株多结果。' };
    const { same, different } = result.cellMetrics[index];
    const wantLarge = lastConfig.goal !== 'odd';
    const wantOdd = lastConfig.goal !== 'large';
    if ((wantLarge && same > 0) || (wantOdd && different > 0)) {
      const reason = fertilizerGoal === 'speed'
        ? days === 1 ? '一天成熟的作物已达到最短生长期，可用精品肥刷料。' : '填写成熟天数后，可判断催熟是否有效。'
        : '这里已有所选目标需要的邻株。肥料有限时，先给缺料品种的刷料苗。';
      return { tone: 'quality', reason };
    }
    return { tone: 'yield', reason: '如果打算直接收果，可用来争取单株多结果。' };
  }

  function fertilizerInfo(tone) {
    return data.fertilizers.find((item) => item.tone === tone);
  }

  function cellText(row, col) {
    const index = row * result.cols + col;
    if (!result.active[index]) return '';
    const cell = result.cells[index];
    const projects = projectAt(row, col);
    const planting = cell ? `${cropName(cell.cropId)} · ${kindLabel[cell.kind]}` : '库存不足，空置';
    const fruit = projects.length ? ` · 涉及 ${projects.length} 个果王候选` : '';
    const covered = result.covered[index] ? ' · 稻草人估算覆盖' : '';
    return `${coord(index)} · ${planting}${fruit}${covered}`;
  }

  function cellDetail(index) {
    const row = Math.floor(index / result.cols);
    const col = index % result.cols;
    const short = cellText(row, col);
    const cell = result.cells[index];
    const info = result.cellMetrics[index];
    if (!info || cell?.kind !== 'seed') {
      return view === 'fertilizer' && cell && projectAt(row, col).length ? `${short}\n保留这株成熟作物作配对材料。` : short;
    }
    let text = `${short}\n九宫格外圈 · 同种邻株 ${info.same} · 异种邻株 ${info.different}（${info.distinct} 种）`;
    if (view === 'fertilizer' || projectAt(row, col).length) {
      const recommendation = fertilizerAt(index);
      const { name } = fertilizerInfo(recommendation.tone);
      text += `\n建议用${name}。${recommendation.reason}`;
    }
    return text;
  }

  function defaultCellMessage() {
    const sc = result.scarecrow;
    if (view === 'fertilizer') return '点任何有肥料标记的苗，查看该格推荐施什么肥。';
    if (view === 'large' || view === 'odd') return `格上数字是${view === 'large' ? '同种' : '异种'}邻株数。点击查看附近的作物。`;
    if (hasScarecrowPosition(sc)) return `稻草人放在${scarecrowSide(sc)}。点选田格查看种植说明。`;
    return '点选田格查看种植说明。';
  }

  function selectCell(index) {
    selected = index;
    const chosen = $('board').querySelector(`[data-index="${index}"]`);
    const row = Math.floor(selected / result.cols);
    const col = selected % result.cols;
    for (const button of $('board').querySelectorAll('[data-index]')) {
      const point = Number(button.dataset.index);
      const dy = Math.abs(Math.floor(point / result.cols) - row);
      const dx = Math.abs(point % result.cols - col);
      button.classList.toggle('selected', button === chosen);
      button.classList.toggle('neighbor-selected', Boolean(chosen && (view === 'large' || view === 'odd') && Math.max(dx, dy) === 1));
      button.classList.toggle('candidate-selected', Boolean(selectedProject?.cells.includes(point)));
      button.setAttribute('aria-pressed', String(button === chosen));
    }
    $('cell-details').textContent = chosen ? cellDetail(selected) : defaultCellMessage();
  }

  function setProject(project) {
    selectedProject = project;
    for (const button of $('project-list').querySelectorAll('.project-row')) {
      button.setAttribute('aria-current', String(button.dataset.key === projectKey(project)));
    }
  }

  function projectKey(project) {
    return project ? `${project.row}-${project.col}` : '';
  }

  function renderLayoutEditor() {
    const { rows, cols, cells } = manualLayout;
    const board = $('board');
    board.dataset.view = 'planting';
    board.classList.add('is-layout-editor');
    board.style.setProperty('--board-cols', cols + 1);
    const nodes = [element('span', 'grid-label')];
    for (let col = 1; col <= cols; col++) nodes.push(element('span', 'grid-label', col));
    for (let row = 0; row < rows; row++) {
      nodes.push(element('span', 'grid-label', row + 1));
      for (let col = 0; col < cols; col++) {
        const index = row * cols + col;
        const button = element('button', 'tile', cells[index] ? '✓' : '·');
        button.type = 'button';
        const paint = () => {
          button.classList.toggle('locked', !cells[index]);
          button.textContent = cells[index] ? '✓' : '·';
          button.setAttribute('aria-pressed', String(cells[index]));
          button.setAttribute('aria-label', `${row + 1} 行 ${col + 1} 列 · ${cells[index] ? '可种' : '不可种'}`);
        };
        button.addEventListener('click', () => {
          cells[index] = !cells[index];
          $('plots').value = cells.filter(Boolean).length;
          paint();
        });
        paint();
        nodes.push(button);
      }
    }
    board.replaceChildren(...nodes);
    $('fertilizer-plan').hidden = true;
    $('coverage-tools').hidden = true;
    $('cell-details').textContent = '点击田格切换可种状态，再点「确认田形」。';
  }

  function toggleLayout() {
    if (coverageDraft) {
      $('form-notice').textContent = '请先在稻草人图层保存或取消覆盖标记。';
      return;
    }
    if (editingLayout) {
      if (!manualLayout.cells.some(Boolean)) { $('cell-details').textContent = '请至少标出 1 块可种田。'; return; }
      if (observedCoverage) observedCoverage = observedCoverage.map((covered, index) => covered && manualLayout.cells[index]);
      editingLayout = false;
      limits();
      calculate();
      return;
    }
    const rows = Number($('rows').value);
    const cols = Number($('cols').value);
    if (!$('rows').reportValidity() || !$('cols').reportValidity() || !$('plots').reportValidity()) return;
    if (!manualLayout) {
      const active = result?.rows === rows && result?.cols === cols && lastConfig.plots === Number($('plots').value)
        ? result.active.slice() : Array.from({ length: rows * cols }, (_, index) => index < Number($('plots').value));
      manualLayout = { rows, cols, cells: active };
    }
    editingLayout = true;
    limits();
    renderLayoutEditor();
  }

  function renderBoard() {
    const board = $('board');
    board.classList.remove('is-layout-editor');
    const nodes = [];
    board.dataset.view = view;
    board.style.setProperty('--board-cols', result.cols + 2);
    for (let row = -2; row <= result.rows; row += 1) {
      for (let col = -1; col <= result.cols; col += 1) {
        const inside = row >= 0 && row < result.rows && col >= 0 && col < result.cols;
        const index = row * result.cols + col;
        const sc = result.scarecrow;
        if (!(view === 'coverage' && coverageDraft) && hasScarecrowPosition(sc) && sc.row === row && sc.col === col) {
          const pin = element('div', 'tile scarecrow', '稻');
          if (col === -1 && row >= 0) pin.dataset.rowLabel = row + 1;
          if (inside) pin.dataset.plot = index;
          pin.title = `稻草人 · ${scarecrowSide(sc)} · 估算覆盖 ${sc.count} 格`;
          pin.setAttribute('aria-label', pin.title);
          nodes.push(pin);
        } else if (row === -2 && col >= 0 && col < result.cols) {
          nodes.push(element('span', 'grid-label', col + 1));
        } else if (col === -1 && row >= 0 && row < result.rows) {
          nodes.push(element('span', 'grid-label', row + 1));
        } else if (!inside) {
          nodes.push(element('span', 'empty-label'));
        } else if (!result.active[index]) {
          const gap = element('span', 'tile locked', '·');
          gap.dataset.plot = index;
          gap.setAttribute('aria-label', `${coord(index)} · 未解锁`);
          nodes.push(gap);
        } else {
          const cell = result.cells[index];
          const tile = element('button', 'tile');
          tile.type = 'button';
          tile.dataset.index = index;
          tile.dataset.plot = index;
          tile.setAttribute('aria-label', cellText(row, col));
          tile.title = cellText(row, col);
          if (cell) {
            setCropColor(tile, initials.indexOf(cell.cropId));
            tile.dataset.kind = cell.kind;
            tile.append(element('span', 'tile-code', cell.cropId));
            if (cell.kind !== 'seed') {
              const badge = element('span', 'tile-badge', cell.kind === 'large' ? '丰' : '奇');
              badge.dataset.kind = cell.kind;
              tile.append(badge);
            }
          } else {
            tile.classList.add('bare');
            tile.append(element('span', 'tile-code', '·'));
          }
          const projects = projectAt(row, col);
          const heat = result.cellMetrics[index];
          if (heat && cell?.kind === 'seed' && (view === 'large' || view === 'odd')) {
            const value = view === 'large' ? heat.same : heat.different;
            tile.dataset.intensity = Math.round(5 * value / result.neighbors);
            tile.append(element('span', 'tile-score', value));
          }
          if (view === 'fertilizer') {
            const recommendation = fertilizerAt(index);
            if (recommendation) {
              const { name, icon } = fertilizerInfo(recommendation.tone);
              tile.dataset.fertilizer = recommendation.tone;
              tile.append(element('span', 'tile-badge', icon));
              tile.setAttribute('aria-label', `${cellText(row, col)} · 建议${name}`);
              tile.title = tile.getAttribute('aria-label');
            }
          }
          tile.classList.toggle('covered', result.covered[index]);
          if (projects.length && view === 'planting') {
            tile.classList.add('fruit-block', 'candidate-tile');
            tile.dataset.ready = 'true';
            if (projects.some((project) => project.row === row && project.col === col)) tile.classList.add('fruit-start');
          }
          tile.addEventListener('click', () => {
            if (view === 'coverage' && coverageDraft) { toggleCoveredPlot(index); return; }
            setProject(null);
            selectCell(index);
          });
          nodes.push(tile);
        }
      }
    }
    board.replaceChildren(...nodes);
    renderFertilizerPlan();
    selectCell(selected);
    renderCoverage();
  }

  function drawCoverageBorder(tile, index, mask, className = '') {
    if (!mask?.[index]) return;
    const { rows, cols } = result;
    const row = Math.floor(index / cols), col = index % cols;
    const edge = element('span', `coverage-border ${className}`.trim());
    edge.setAttribute('aria-hidden', 'true');
    if (row === 0 || !mask[index - cols]) edge.classList.add('edge-top');
    if (col === cols - 1 || !mask[index + 1]) edge.classList.add('edge-right');
    if (row === rows - 1 || !mask[index + cols]) edge.classList.add('edge-bottom');
    if (col === 0 || !mask[index - 1]) edge.classList.add('edge-left');
    if (edge.classList.length > (className ? 2 : 1)) tile.append(edge);
  }

  function renderCoverage() {
    const beingEdited = view === 'coverage' && Boolean(coverageDraft);
    const board = $('board');
    board.classList.toggle('is-coverage-editor', beingEdited);
    const tools = $('coverage-tools');
    tools.hidden = view !== 'coverage';
    if (tools.hidden) return;
    const mask = coverageDraft || result.covered;
    for (const tile of board.querySelectorAll('[data-plot]')) {
      const index = Number(tile.dataset.plot);
      const covered = mask[index];
      tile.classList.toggle('covered', covered);
      for (const border of tile.querySelectorAll('.coverage-border')) border.remove();
      drawCoverageBorder(tile, index, mask);
      if (!beingEdited) drawCoverageBorder(tile, index, observedCoverage, 'coverage-reference');
      if (beingEdited && tile.dataset.index !== undefined) {
        tile.setAttribute('aria-pressed', String(covered));
        tile.setAttribute('aria-label', `${coord(index)} · ${covered ? '已标记覆盖' : '未标记覆盖'}`);
        tile.title = tile.getAttribute('aria-label');
      }
    }
    const count = mask.filter(Boolean).length;
    const edit = $('edit-coverage');
    edit.disabled = !lastConfig.scarecrow;
    edit.textContent = beingEdited ? '保存实测参照' : '按黄虚线标记';
    $('cancel-coverage').hidden = !beingEdited;
    $('clear-coverage-reference').hidden = beingEdited || !observedCoverage;
    const status = $('coverage-status');
    if (beingEdited) {
      status.textContent = coverageFeedback || `点选游戏黄虚线内的田格，已标 ${count} / 30 格。`;
    } else if (result.scarecrow) {
      const reference = observedCoverage ? `紫虚线是实测参照，和建议覆盖重合 ${observedCoverage.filter((cell, index) => cell && mask[index]).length} 格。` : '';
      status.textContent = `已比较 ${result.scarecrowCandidateCount} 个位置。黄虚线内为建议位置估算覆盖的 ${count} 格。${reference}`;
    } else {
      status.textContent = '在「我的田地」开启稻草人，再生成排布。';
    }
  }

  function toggleCoveredPlot(index) {
    const full = coverageDraft.filter(Boolean).length >= 30;
    if (coverageDraft[index] || !full) {
      coverageDraft[index] = !coverageDraft[index];
      coverageFeedback = '';
    } else {
      coverageFeedback = '已达到 30 格，请先取消一个标记。';
    }
    renderCoverage();
  }

  function fieldMatchesResult() {
    return Number($('rows').value) === result.rows && Number($('cols').value) === result.cols && Number($('plots').value) === lastConfig.plots;
  }

  function editCoverage() {
    if (!coverageDraft) {
      coverageDraft = (observedCoverage || result.covered).slice();
      coverageFeedback = '';
      renderBoard();
      return;
    }
    if (!fieldMatchesResult()) {
      coverageFeedback = '田形设置已修改。请取消标记，生成新田图后再标覆盖。';
      renderCoverage();
      return;
    }
    observedCoverage = coverageDraft.slice();
    coverageDraft = null;
    saveCoverageReference();
  }

  function saveCoverageReference() {
    coverageFeedback = '';
    lastConfig.observedCoverage = observedCoverage?.slice() ?? null;
    persist(lastConfig);
    renderBoard();
  }

  function renderFertilizerPlan() {
    const panel = $('fertilizer-plan');
    panel.hidden = view !== 'fertilizer';
    if (panel.hidden) return;
    const counts = { speed: 0, quality: 0, yield: 0 };
    result.cells.forEach((_, index) => {
      const recommendation = fertilizerAt(index);
      if (recommendation) counts[recommendation.tone]++;
    });
    const rows = $('fertilizer-rows');
    rows.replaceChildren(...['speed', 'quality', 'yield'].map((tone) => {
      const { name, icon } = fertilizerInfo(tone);
      const line = element('div', 'fertilizer-row');
      const mark = element('strong', 'fertilizer-key', icon);
      mark.dataset.fertilizer = tone;
      line.append(mark, element('span', '', name), element('span', '', `${counts[tone]} 格`));
      return line;
    }));
    const advice = {
      quality: '精品肥可优先给缺料品种的刷料苗。',
      speed: '催熟适用于成熟周期至少两天的作物。',
      yield: '硕果肥适合打算直接收果的田。',
    }[fertilizerGoal];
    const shortage = result.projects.length && counts.speed ? ' 速生肥不够时，可先催熟同一组果王候选里的两株苗。' : '';
    rows.append(element('p', 'panel-copy', `${advice}${shortage} 每茬选一种肥。`));
  }

  function legendItem(text, swatch, index) {
    const entry = element('span', 'legend-item');
    const sample = element('span', `legend-swatch ${swatch}`, index === undefined ? '' : initials[index]);
    if (index !== undefined) setCropColor(sample, index);
    entry.append(sample, document.createTextNode(text));
    return entry;
  }

  function renderLists() {
    const projects = [...result.projects].sort((a, b) => Number(b.independent) - Number(a.independent) || a.row - b.row || a.col - b.col);
    const projectList = $('project-list');
    projectList.replaceChildren();
    if (projects.length) {
      projectList.append(element('p', 'project-summary', `标为「互不重叠」的 ${result.metrics.kingIndependent} 处可以同时保留。其他候选与其中一些共用植株，成功一处就要重新检查邻近的候选。`));
    }
    projectList.append(...projects.map((project) => {
      const row = element('button', 'project-row');
      row.type = 'button';
      row.dataset.key = projectKey(project);
      const title = `${cropName(project.cropId)} · ${project.independent ? '互不重叠' : '重叠候选'}`;
      const location = `${project.row + 1}–${project.row + 2} 行，${project.col + 1}–${project.col + 2} 列`;
      const [first, second] = project.cells.filter((index) => result.cells[index].kind !== 'seed');
      const diagonal = Math.floor(first / result.cols) !== Math.floor(second / result.cols) && first % result.cols !== second % result.cols;
      const days = lastCrops.find((crop) => crop.id === project.cropId)?.days;
      row.append(element('strong', '', title), element('span', '', `${location} · ${diagonal ? '熟株对角' : '熟株相邻'}${days ? ` · 补种 ${timeLabel(days)}` : ''}`));
      row.addEventListener('click', () => {
        setView('planting', false);
        setProject(project);
        selectCell(project.seedCells[0] ?? project.row * result.cols + project.col);
        $('board-frame').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        $('board').querySelector('.selected')?.focus({ preventScroll: true });
      });
      return row;
    }));
    if (!projects.length) {
      const focus = lastCrops.find((crop) => crop.id === lastConfig.target);
      const pool = focus ? [focus] : lastCrops;
      const hasPair = pool.some((crop) => crop.large > 0 && crop.odd > 0);
      const empty = !lastConfig.kingUnlocked ? '等游戏解锁果王后再安排合成，先留好整株丰硕和奇异。'
        : hasPair ? '有成熟株配对。检查同种种子和四格相连的 2×2 田形是否足够。'
          : '先刷同品种的一株丰硕和一株奇异。成熟后用铲子整株挖出，添加到库存再规划。';
      projectList.append(element('p', 'empty-state', empty));
    }

    $('inventory-list').replaceChildren(...lastCrops.map((crop, index) => {
      const info = result.counts[crop.id] || { seed: 0, large: 0, odd: 0 };
      const row = element('div', 'inventory-row');
      const marker = element('span', 'crop-mark', crop.id);
      setCropColor(marker, index);
      const text = element('div', 'inventory-name');
      const eligible = [0, 0];
      result.cells.forEach((cell, cellIndex) => {
        const metric = result.cellMetrics[cellIndex];
        if (cell?.cropId === crop.id && cell.kind === 'seed' && metric) {
          eligible[0] += Number(metric.same > 0);
          eligible[1] += Number(metric.different > 0);
        }
      });
      text.append(element('strong', '', `${crop.name} · 共 ${info.seed + info.large + info.odd} 株`), element('span', '', `播种 ${info.seed}${crop.seeds === null ? '' : ` / ${crop.seeds}`} · 移栽丰硕 ${info.large} / ${crop.large} · 奇异 ${info.odd} / ${crop.odd}`));
      if (info.seed) text.append(element('span', '', `邻格符合：丰硕 ${eligible[0]} 株 / 奇异 ${eligible[1]} 株`));
      const rounds = cropInfo(crop.name)?.harvests;
      row.append(marker, text, element('span', 'inventory-time', `${timeLabel(crop.days)}${rounds ? ` · ${rounds} 轮` : ''}`));
      return row;
    }));
    renderSowingGuide();
  }

  function renderSowingGuide() {
    const byDays = new Map();
    let hasSpeed = false;
    for (const crop of lastCrops) {
      if (!crop.days || !result.counts[crop.id]?.seed) continue;
      const groups = new Set();
      result.cells.forEach((cell, index) => {
        if (cell?.cropId === crop.id && cell.kind === 'seed') groups.add(fertilizerAt(index).tone === 'speed');
      });
      for (const accelerated of groups) {
        hasSpeed ||= accelerated;
        const days = crop.days - Number(accelerated);
        if (!byDays.has(days)) byDays.set(days, []);
        const label = accelerated ? `${crop.name}（施速生肥）` : crop.name;
        byDays.get(days).push(label);
      }
    }
    const growth = [...byDays.keys()].sort((a, b) => b - a);
    const guide = $('sowing-guide');
    guide.replaceChildren();
    if (growth.length === 1 && hasSpeed) {
      guide.append(element('p', 'project-summary', `按施肥图使用速生肥后，已知周期的作物可一起播种，预计 ${growth[0]} 天成熟。`));
    } else if (growth.length > 1) {
      const phases = growth.map((days) => element('li', '', `${days === growth[0] ? '先种' : `第 ${growth[0] - days + 1} 天种`}${byDays.get(days).join('、')}`));
      const list = element('ul', 'sowing-list');
      list.append(...phases);
      guide.append(element('p', 'project-summary', hasSpeed ? '同一天成熟的播种顺序（按施肥图使用速生肥）' : '同一天成熟的播种顺序（每天浇水）'), list);
    }
  }

  function render(next, config) {
    result = next;
    lastCrops = config.crops;
    lastConfig = config;
    coverageFeedback = '';
    $('result-caption').textContent = `${next.rows} × ${next.cols} 田地 · 已种植 ${next.used} / ${config.plots} 格 · 九宫格外圈`;
    const statistics = [
      ['丰硕有同种邻株', next.metrics.largeEligible], ['奇异有异种邻株', next.metrics.oddEligible],
      ['果王 2×2 候选', next.metrics.kingCandidates], ['最多互不重叠', next.metrics.kingIndependent],
    ];
    const outside = $('outside-king');
    outside.hidden = config.goal !== 'king';
    const balanceSummary = $('balance-summary');
    const balanceEnabled = config.goal === 'balance'
      || (config.goal === 'king' && config.kingBalance === 'inventory');
    balanceSummary.hidden = !balanceEnabled;
    if (!balanceSummary.hidden) {
      const forecast = next.metrics.balanceForecast;
      const reserved = forecast.kingLargeUsed;
      const reserveText = reserved ? `已预留 ${reserved} 组果王材料 · ` : '';
      $('balance-summary-text').textContent = `${forecast.kingPriority ? '果王后双重配平' : '双重配平'} · ${reserveText}明日成熟苗 ${forecast.tomorrowMatureSeeds} 株`;
      $('balance-crop-rows').replaceChildren(...forecast.crops.map(crop => {
        const row = element('div', 'balance-crop-row');
        const stock = next.counts[crop.id];
        const total = stock.seed + stock.large + stock.odd;
        const head = element('div', 'balance-head');
        const daily = crop.dailySeeds === null ? '待填天数' : `日均 ${crop.dailySeeds} 株苗`;
        head.append(element('strong', '', `${crop.name} · ${total} 格`), element('strong', '', daily));
        const reserve = crop.kingLargeUsed ? ` · 预留 ${crop.kingLargeUsed} 组` : '';
        row.append(head,
          element('p', '', `当前丰 ${crop.largeInventory} / 奇 ${crop.oddInventory}${reserve} · 可收 ${crop.cycleSeeds} 苗`),
          element('p', '', `明日 ${crop.tomorrowMatureSeeds} 株苗，库存估值丰 ${crop.projectedLarge} / 奇 ${crop.projectedOdd}`),
          element('p', 'cycle-result', `整茬收完 · 丰 ${crop.cycleLarge} / 奇 ${crop.cycleOdd}，差 ${crop.cycleGap}`));
        return row;
      }));
      const unknown = forecast.crops.some(c => c.dailySeeds === null)
        ? ' 未填天数的作物暂按一天分田，不计入明日和日均估算。' : '';
      $('balance-note').textContent = '日均按可收苗数和施肥后的成熟天数折算。库存按本次播种及邻株机会估算，游戏实际出率未公开。' + unknown;
    }
    if (!outside.hidden) {
      const { seedCount, largeEligible, oddEligible, bothEligible, largeScore, oddScore } = next.outsideKing;
      outside.textContent = `果王区外 ${seedCount} 株苗 · ${largeEligible} 株有同种邻株 · ${oddEligible} 株有异种邻株 · ${bothEligible} 株两类都有`;
      if (seedCount && Number.isFinite(largeScore) && Number.isFinite(oddScore)) {
        outside.textContent += ` · 相对布局分（满分 100）丰硕 ${largeScore}，奇异 ${oddScore}`;
      }
    }
    $('stats').replaceChildren(...statistics.map(([label, value]) => {
      const stat = element('div', 'stat');
      stat.append(element('span', 'stat-value', value), element('span', '', label));
      return stat;
    }));
    $('legend').replaceChildren(
      ...lastCrops.map((crop, index) => legendItem(crop.name, '', index)),
      legendItem('移栽标记：丰 / 奇', ''), legendItem('果王候选', 'fruit-block'), legendItem(`稻草人估算覆盖 ${next.scarecrow?.count ?? 0} 格`, 'covered'),
    );
    selected = -1;
    selectedProject = null;
    renderBoard();
    renderLists();
  }

  function renderGuide() {
    $('crop-catalog').replaceChildren(...data.crops.map(({ name }) => Object.assign(element('option'), { value: name })));
    $('fertilizer-list').replaceChildren(...data.fertilizers.map((item) => {
      const card = element('article', 'guide-card');
      card.dataset.tone = item.tone;
      card.append(element('span', 'guide-icon', item.icon), element('h3', '', item.name), element('p', '', item.effect), element('p', '', item.advice));
      return card;
    }));
  }

  function calculate(message = '') {
    if (coverageDraft) {
      $('form-notice').textContent = '请先在稻草人图层保存或取消覆盖标记。';
      return;
    }
    if (editingLayout) {
      $('cell-details').textContent = '先确认田形，再生成排布。';
      return;
    }
    if (running || !form.reportValidity()) return;
    const notice = $('form-notice');
    let config;
    try { config = settings(); }
    catch (error) { notice.textContent = error.message; return; }
    $('plan-feedback').textContent = '';
    running = true;
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    notice.textContent = '正在排布…';
    $('result').setAttribute('aria-busy', 'true');
    setTimeout(() => {
      try {
        const next = globalThis.FarmPlanner.plan(config);
        config.fertilizerGoal = fertilizerGoal;
        render(next, config);
        persist(config);
        notice.textContent = next.used < config.plots ? `库存可种 ${next.used} 格，还有 ${config.plots - next.used} 格空着。` : message;
      } catch (error) {
        notice.textContent = `排布失败。${error.message}`;
      } finally {
        running = false;
        button.disabled = false;
        $('result').setAttribute('aria-busy', 'false');
      }
    }, 20);
  }

  function markDirty() {
    if (result && !running) $('form-notice').textContent = '设置已修改，生成排布后更新。';
  }

  function setView(next, allowWhileEditing = false) {
    if (editingLayout && !allowWhileEditing) return;
    view = next;
    for (const other of document.querySelectorAll('.view-button')) other.setAttribute('aria-pressed', String(other.dataset.view === view));
    if (result) renderBoard();
  }

  renderGuide();
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey) ?? localStorage.getItem('xingbu-farm-settings-v1')); } catch { /* Start with the example. */ }
  load(saved?.crops?.length ? saved : example);
  form.addEventListener('submit', (event) => { event.preventDefault(); calculate(); });
  form.addEventListener('input', markDirty);
  for (const input of form.querySelectorAll('[name="goal"]')) input.addEventListener('change', limits);
  for (const id of ['rows', 'cols']) $(id).addEventListener('input', () => {
    if (!editingLayout) {
      manualLayout = null;
      observedCoverage = null;
    }
    limits();
  });
  $('use-scarecrow').addEventListener('input', limits);
  $('add-crop').addEventListener('click', () => { appendCrop().focus(); markDirty(); });
  $('load-example').addEventListener('click', () => showPlan(example, '示例田 · 预览中，原设置已保留'));
  $('fertilizer-goal').addEventListener('change', (event) => {
    fertilizerGoal = event.target.value;
    if (!result || editingLayout) return;
    calculate('已根据新的施肥目标重新排布并更新估算。');
  });
  $('edit-layout').addEventListener('click', toggleLayout);
  $('edit-coverage').addEventListener('click', editCoverage);
  $('cancel-coverage').addEventListener('click', () => {
    coverageDraft = null;
    coverageFeedback = '';
    renderBoard();
  });
  $('clear-coverage-reference').addEventListener('click', () => {
    observedCoverage = null;
    saveCoverageReference();
  });
  $('auto-layout').addEventListener('click', () => {
    manualLayout = null;
    observedCoverage = null;
    coverageDraft = null;
    editingLayout = false;
    if (Number($('plots').value) < 1) $('plots').value = 1;
    limits();
    calculate();
  });
  for (const button of document.querySelectorAll('.view-button')) {
    button.addEventListener('click', () => setView(button.dataset.view));
  }
  function current() {
    if (!result || running || editingLayout || coverageDraft || !form.checkValidity()) return null;
    try { if (JSON.stringify(settings()) !== JSON.stringify(lastConfig)) return null; }
    catch { return null; }
    const palette = [...document.querySelectorAll('#crop-list .crop-mark')].map(mark => {
      const style = getComputedStyle(mark);
      return [style.getPropertyValue('--crop-color'), style.getPropertyValue('--crop-ink')];
    });
    return { config: lastConfig, result, palette,
      position: result.scarecrow ? scarecrowSide(result.scarecrow) : '未放置',
      fertilizer: result.cells.map((_, i) => fertilizerInfo(fertilizerAt(i)?.tone)?.icon || '') };
  }

  function showPlan(config, title) {
    if (running) return false;
    if (!preview) {
      original = lastConfig || (saved?.crops?.length ? saved : example);
      if (lastConfig && !current() && !confirm('预览会放弃尚未生成的修改。继续吗？')) return false;
    }
    preview = true;
    $('preview-label').textContent = title;
    $('preview-strip').hidden = false;
    load(config);
    setView('planting');
    calculate();
    $('planner').scrollIntoView({ block: 'start' });
    return true;
  }
  for (const id of ['keep-plan', 'leave-plan']) $(id).addEventListener('click', () => {
    if (running) return;
    if (id === 'keep-plan' && !current()) {
      $('preview-label').textContent = '请完成编辑并生成排布后再采用';
      return;
    }
    preview = false;
    $('preview-strip').hidden = true;
    history.replaceState(null, '', '#planner');
    if (id === 'keep-plan') {
      $('plan-feedback').textContent = '已采用当前方案。';
      persist(lastConfig);
    } else {
      load(original);
      setView('planting');
      calculate();
    }
  });
  book.start(current, showPlan);
  const pickedCrop = FarmData.crops.find(c => c.name === new URLSearchParams(location.search).get('add'));
  if (pickedCrop && !preview) {
    const config = settings();
    if (config.crops.some(c => c.name === pickedCrop.name)) calculate(pickedCrop.name + ' 已在规划中。');
    else if (config.crops.length >= 26) calculate('已达 26 种上限，请先移除一种作物。');
    else showPlan({...config, crops:[...config.crops,pickedCrop]}, '图鉴选种 · 加入' + pickedCrop.name);
    history.replaceState(null, '', 'planner.html#planner');
  }
  if (!pickedCrop && !preview) calculate(saved?.crops?.length ? '' : '示例库存仅用于演示，可改成你的实际数量。');
})();
