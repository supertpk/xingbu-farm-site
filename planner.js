(() => {
  "use strict";

  const cropNeighborCount = 8;

  const clampInt = (value, low, high, fallback = low) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.min(high, Math.max(low, Math.trunc(number))) : fallback;
  };

  function makeRandom(seed) {
    let state = (Number(seed) >>> 0) || 20261210;
    return () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function completeSquares(active, rows, cols) {
    const squares = [];
    for (let row = 0; row + 1 < rows; row++) {
      for (let col = 0; col + 1 < cols; col++) {
        const index = row * cols + col;
        const cells = [index, index + 1, index + cols, index + cols + 1];
        if (cells.every((cell) => active[cell])) squares.push({ row, col, index, cells });
      }
    }
    return squares;
  }

  function chooseFootprint(rows, cols, plots, pairs) {
    if (!plots) return Array(rows * cols).fill(false);
    let best;
    for (const horizontal of [true, false]) {
      const maxAcross = horizontal ? cols : rows;
      const maxDown = horizontal ? rows : cols;
      for (let across = 1; across <= maxAcross; across++) {
        const down = Math.ceil(plots / across);
        if (down > maxDown) continue;
        const lastRow = plots - (down - 1) * across;
        for (let indent = 0; indent <= across - lastRow; indent++) {
          const active = Array(rows * cols).fill(false);
          const acrossOffset = Math.floor((maxAcross - across) / 2);
          const downOffset = Math.floor((maxDown - down) / 2);
          for (let line = 0; line < down; line++) {
            const isLast = line === down - 1;
            const width = isLast ? lastRow : across;
            for (let cell = 0; cell < width; cell++) {
              const first = downOffset + line;
              const second = acrossOffset + cell + (isLast ? indent : 0);
              active[horizontal ? first * cols + second : second * cols + first] = true;
            }
          }
          const squares = completeSquares(active, rows, cols);
          const parity = [0, 0, 0, 0];
          squares.forEach(({ row, col }) => parity[(row % 2) * 2 + col % 2]++);
          const ready = Math.min(Math.max(...parity), pairs);
          const score = ready * 10000 + squares.length * 100
            - Math.abs(across - down) * 2 - Math.abs(across - lastRow - 2 * indent) / 10;
          if (!best || score > best.score) best = { score, active };
        }
      }
    }
    return best.active;
  }

  // Exact, bounded tiling for a given footprint. A sliding occupancy mask only
  // needs the current cell and the next row, including rows with empty cells.
  function packSquares(squares, rows, cols, limit) {
    if (!limit || !squares.length) return [];
    const total = rows * cols;
    const byStart = Array(total).fill(null);
    squares.forEach((square) => { byStart[square.index] = square; });
    const squareMask = 3 | (3 << cols);
    const memo = new Map();
    const keyFor = (index, mask, remaining) => ((index << 5 | remaining) << (cols + 2)) | mask;
    function bestFrom(index, mask, remaining) {
      if (index >= total || remaining <= 0) return 0;
      const key = keyFor(index, mask, remaining);
      if (memo.has(key)) return memo.get(key);
      let score = bestFrom(index + 1, mask >>> 1, remaining);
      const square = byStart[index];
      if (square && !(squareMask & mask)) {
        const take = 1000 + (square.priority || 0)
          + bestFrom(index + 1, (mask | squareMask) >>> 1, remaining - 1);
        score = Math.max(score, take);
      }
      memo.set(key, score);
      return score;
    }

    const result = [];
    let mask = 0;
    let remaining = Math.min(limit, Math.floor(total / 4));
    for (let index = 0; index < total && remaining; index++) {
      const square = byStart[index];
      if (square && !(mask & squareMask)) {
        const take = 1000 + (square.priority || 0)
          + bestFrom(index + 1, (mask | squareMask) >>> 1, remaining - 1);
        if (take >= bestFrom(index + 1, mask >>> 1, remaining)) {
          result.push(square);
          mask |= squareMask;
          remaining--;
        }
      }
      mask >>>= 1;
    }
    return result;
  }

  function scarecrowOptions(rows, cols, active, board, enabled, limit) {
    const uncovered = Array(active.length).fill(false);
    const empty = () => [{ scarecrow: null, covered: uncovered, proximity: 0 }];
    if (!enabled || !limit || !active.some(Boolean)) return empty();
    const inside = (row, col) => row >= 0 && row < rows && col >= 0 && col < cols;
    const indexOf = (row, col) => row * cols + col;
    const directions = [[-1, 0], [0, 1], [1, 0], [0, -1]];
    const diagonals = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    const adjacent = (row, col, offsets = directions) => offsets.flatMap(([dr, dc]) => {
      const y = row + dr, x = col + dc;
      const index = indexOf(y, x);
      return inside(y, x) && active[index] ? [index] : [];
    });
    const neighbors = active.map((opened, index) => opened
      ? adjacent(Math.floor(index / cols), index % cols) : []);
    const approachAxes = new Map();
    function approach(row, col, stepRow, stepCol) {
      while (inside(row, col)) {
        if (active[indexOf(row, col)]) {
          const key = [row - stepRow, col - stepCol].join(",");
          if (!approachAxes.has(key)) approachAxes.set(key, new Set());
          approachAxes.get(key).add(stepRow ? "row" : "col");
          break;
        }
        row += stepRow;
        col += stepCol;
      }
    }
    for (let col = 0; col < cols; col++) {
      approach(0, col, 1, 0);
      approach(rows - 1, col, -1, 0);
    }
    for (let row = 0; row < rows; row++) {
      approach(row, 0, 0, 1);
      approach(row, cols - 1, 0, -1);
    }

    function connectedOrigins(origins, blocked) {
      if (origins.length <= 1) return origins.length ? [origins] : [];
      const remaining = new Set(origins);
      const groups = [];
      for (const first of origins) {
        if (!remaining.delete(first)) continue;
        const group = [first];
        const queue = [first];
        const visited = new Set(queue);
        for (let cursor = 0; cursor < queue.length && remaining.size; cursor++) {
          for (const neighbor of neighbors[queue[cursor]]) {
            if (neighbor === blocked || visited.has(neighbor)) continue;
            visited.add(neighbor);
            queue.push(neighbor);
            if (remaining.delete(neighbor)) group.push(neighbor);
          }
        }
        groups.push(group);
      }
      return groups;
    }

    const coverageAt = (row, col, axis, firstPlots, blocked) => {
      const rowDistance = (index) => Math.abs(Math.floor(index / cols) - row);
      const colDistance = (index) => Math.abs(index % cols - col);
      const distance = (index) => rowDistance(index) ** 2 + colDistance(index) ** 2;
      const axisDistance = axis === "row" ? rowDistance : colDistance;
      const covered = uncovered.slice();
      const seen = uncovered.slice();
      let frontier = firstPlots.slice();
      frontier.forEach((index) => { seen[index] = true; });
      let count = 0;
      let proximity = 0;
      while (frontier.length && count < limit) {
        frontier.sort((a, b) => distance(a) - distance(b) || axisDistance(a) - axisDistance(b) || a - b);
        const next = [];
        for (const index of frontier) {
          if (count >= limit) break;
          covered[index] = true;
          count++;
          proximity -= distance(index) / 10000;
          for (const neighbor of neighbors[index]) {
            if (neighbor === blocked || seen[neighbor]) continue;
            seen[neighbor] = true;
            next.push(neighbor);
          }
        }
        frontier = next;
      }
      return {
        scarecrow: { row, col, count }, covered, proximity,
      };
    };
    const options = [];
    for (let row = -1; row <= rows; row++) {
      for (let col = -1; col <= cols; col++) {
        const blocked = inside(row, col) ? indexOf(row, col) : -1;
        if (blocked >= 0 && board[blocked] >= 0) continue;
        const edgeNeighbors = adjacent(row, col);
        const origins = edgeNeighbors.length ? edgeNeighbors : adjacent(row, col, diagonals);
        if (!origins.length) {
          options.push({ scarecrow: { row, col, count: 0 }, covered: uncovered, proximity: 0 });
          continue;
        }
        const perpendicular = new Set(edgeNeighbors.map((index) => Math.floor(index / cols) === row ? "col" : "row"));
        const axes = approachAxes.get([row, col].join(",")) || (perpendicular.size ? perpendicular : ["row", "col"]);
        const groups = connectedOrigins(origins, blocked);
        for (const axis of axes) {
          for (const group of groups) options.push(coverageAt(row, col, axis, group, blocked));
        }
      }
    }
    return options.length ? options : empty();
  }

  function neighborhood(active, rows, cols) {
    return active.map((opened, index) => {
      const neighbors = [];
      if (!opened) return neighbors;
      const row = Math.floor(index / cols), col = index % cols;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const y = row + dr, x = col + dc;
        if (y >= 0 && y < rows && x >= 0 && x < cols && active[y * cols + x]) neighbors.push(y * cols + x);
      }
      return neighbors;
    });
  }

  // A seed in a spare, overlapping king square can still mature normally.
  // Only an independent set of four-cell reservations consumes material.
  function kingReserve(board, count, context) {
    const blocks = kingSquares(board, context.squares, count, context.target);
    const key = blocks.map(b => b.index).join(",");
    if (context.key !== key) {
      context.key = key;
      context.cells = packSquares(blocks, context.rows, context.cols, context.maxBlocks).flatMap(b => b.cells);
      context.candidate = new Set(blocks.flatMap(b => b.cells));
    }
    return context.cells;
  }

  function duration(days, speed) {
    return days > 0 ? Math.max(1, days - Number(speed)) : null;
  }

  // Allocate the next seed to the lowest average daily supply, using the
  // midpoint of that one-seed increment for integer rounding. Respect caps.
  function dailyQuotas(keep, freeCount, crops, forecast, context) {
    const rates = crops.map(() => 0);
    const days = forecast.crops.map(c => c.days || 1);
    const reserved = new Set(context ? kingReserve(keep.fixed, crops.length, context) : []);
    keep.fixed.forEach((crop, i) => {
      if (crop < 0 || crop >= crops.length || reserved.has(i)) return;
      const period = context?.candidate.has(i) ? forecast.crops[crop].kingDays : days[crop];
      rates[crop] += 1 / (period || 1);
    });
    const quotas = keep.seedReserved.slice();
    // When space permits, represent even a short-cycle crop with at least one seed.
    const missing = crops.flatMap((crop, i) => !rates[i] && crop.seeds > quotas[i] ? [i] : []);
    if (freeCount >= missing.length) {
      for (const i of missing) {
        quotas[i]++;
        rates[i] += 1 / days[i];
        freeCount--;
      }
    }
    for (let place = 0; place < freeCount; place++) {
      let chosen = -1, lowest = Infinity;
      for (let i = 0; i < crops.length; i++) {
        if (quotas[i] >= crops[i].seeds) continue;
        const next = rates[i] + 0.5 / days[i];
        if (next < lowest) { lowest = next; chosen = i; }
      }
      if (chosen < 0) break;
      quotas[chosen]++;
      rates[chosen] += 1 / days[chosen];
    }
    return crops.map((crop, i) => ({ ...crop, seeds: quotas[i] }));
  }

  function measure(board, neighborCells, covered, cropCount, goal, target, details = false, excluded = null,
    availableVariety = cropCount, balanceForecast = null, kingContext = null) {
    let largeWeight = 0, oddWeight = 0, focusLarge = 0, focusOdd = 0, bothWeight = 0;
    let largePotential = 0, oddPotential = 0;
    let tomorrowLargePotential = 0, tomorrowOddPotential = 0, tomorrowMatureSeeds = 0;
    const tomorrowLargeByCrop = Array(cropCount).fill(0);
    const tomorrowOddByCrop = Array(cropCount).fill(0);
    const tomorrowSeedsByCrop = Array(cropCount).fill(0);
    const kingLargeUsed = Array(cropCount).fill(0);
    const kingOddUsed = Array(cropCount).fill(0);
    const kingConsumedSeeds = new Set();
    if (balanceForecast?.kingPriority && kingContext && cropCount) {
      for (const index of kingReserve(board, cropCount, kingContext)) {
        const plant = board[index];
        const crop = plant % cropCount;
        if (plant < cropCount) kingConsumedSeeds.add(index);
        else if (plant < cropCount * 2) kingLargeUsed[crop]++;
        else kingOddUsed[crop]++;
      }
    }
    const cycle = balanceForecast?.crops.map(() => ({
      large: 0, odd: 0, seeds: 0, daily: 0, dailyOpportunity: 0,
    }));
    const largeMaximum = 1.22 + 0.34 * (cropNeighborCount - 1);
    const oddMaximum = 1.22 + 0.14 * (cropNeighborCount - 1)
      + 0.42 * Math.max(0, Math.min(cropNeighborCount, availableVariety - 1) - 1);
    const metrics = details ? { largeEligible: 0, oddEligible: 0, bothEligible: 0,
      largeStrong: 0, oddStrong: 0, coveredSeeds: 0, seedCount: 0 } : null;
    const cellMetrics = details ? Array(board.length).fill(null) : null;
    const seen = Array(cropCount).fill(-1);
    for (let index = 0; index < board.length; index++) {
      const crop = board[index];
      if (crop < 0 || crop >= cropCount || excluded?.[index]) continue;
      let same = 0, different = 0, distinct = 0;
      for (const neighbor of neighborCells[index]) {
        const value = board[neighbor];
        if (value < 0) continue;
        const species = value % cropCount;
        if (species === crop) same++;
        else {
          different++;
          if (seen[species] !== index) {
            seen[species] = index;
            distinct++;
          }
        }
      }
      const boost = covered[index] ? 0.22 : 0;
      // These are search weights, since the game does not give probability multipliers.
      const largeScore = same ? 1 + 0.34 * (same - 1) + boost : 0;
      const oddScore = different ? 1 + 0.14 * (different - 1) + 0.42 * (distinct - 1) + boost : 0;
      largePotential += largeScore / largeMaximum;
      oddPotential += oddScore / oddMaximum;
      if (balanceForecast && !kingConsumedSeeds.has(index)) {
        const item = cycle[crop];
        const spec = balanceForecast.crops[crop];
        const days = kingContext?.candidate.has(index) ? spec.kingDays : spec.days;
        const large = largeScore / largeMaximum, odd = oddScore / oddMaximum;
        item.large += large;
        item.odd += odd;
        item.seeds++;
        if (days) {
          item.daily += 1 / days;
          item.dailyOpportunity += (large + odd) / days;
        }
        if (days === 1) {
          tomorrowLargePotential += large;
          tomorrowOddPotential += odd;
          tomorrowMatureSeeds++;
          tomorrowLargeByCrop[crop] += large;
          tomorrowOddByCrop[crop] += odd;
          tomorrowSeedsByCrop[crop]++;
        }
      }
      largeWeight += largeScore + (same && !different ? 0.22 : 0);
      oddWeight += oddScore + (different && !same ? 0.22 : 0);
      if (same && different) bothWeight += 1 + boost;
      if (crop === target) {
        focusLarge += largeScore;
        focusOdd += oddScore;
      }
      if (details) {
        metrics.seedCount++;
        metrics.largeEligible += Number(same > 0);
        metrics.oddEligible += Number(different > 0);
        metrics.bothEligible += Number(same > 0 && different > 0);
        metrics.largeStrong += Number(same >= cropNeighborCount / 2);
        metrics.oddStrong += Number(distinct >= 2 || different >= cropNeighborCount / 2);
        metrics.coveredSeeds += Number(covered[index]);
        cellMetrics[index] = { same, different, distinct,
          largeScore: Math.round(largeScore * 100) / 100, oddScore: Math.round(oddScore * 100) / 100 };
      }
    }
    let score;
    let inventoryGap = 0, largestInventoryGap = 0, balanceScore = 0;
    if (balanceForecast) {
      let total = 0, opportunity = 0, n = 0, maxGap = 0;
      balanceForecast.crops.forEach((crop, i) => {
        const item = cycle[i];
        const large = crop.largeInventory - kingLargeUsed[i];
        const odd = crop.oddInventory - kingOddUsed[i];
        const tomorrowGap = Math.abs(large + tomorrowLargeByCrop[i] - odd - tomorrowOddByCrop[i]);
        inventoryGap += tomorrowGap;
        largestInventoryGap = Math.max(largestInventoryGap, tomorrowGap);
        const gap = Math.abs(large + item.large - odd - item.odd);
        maxGap = Math.max(maxGap, gap);
        balanceScore -= 3 * gap;
        if (item.daily) {
          total += item.dailyOpportunity;
          n++;
        }
        opportunity += item.large + item.odd;
      });
      const mean = n ? total / n : 0;
      for (const item of cycle) {
        if (item.daily) balanceScore -= 0.55 * Math.abs(item.dailyOpportunity - mean);
      }
      balanceScore += 0.28 * opportunity + 0.18 * bothWeight - 0.6 * maxGap;
    }
    switch (goal) {
      case "large": score = 4 * largeWeight + 0.35 * oddWeight + 1.5 * focusLarge; break;
      case "odd": score = 4 * oddWeight + 0.35 * largeWeight + 1.5 * focusOdd; break;
      case "balance": score = balanceScore; break;
      case "king": score = balanceForecast?.kingPriority ? balanceScore
        : 3.6 * Math.min(largePotential, oddPotential) + 0.7 * (largePotential + oddPotential)
          + 0.2 * bothWeight + 0.5 * Math.min(focusLarge / largeMaximum, focusOdd / oddMaximum); break;
      default: score = 2.5 * Math.min(largeWeight, oddWeight) + largeWeight + oddWeight + 0.7 * bothWeight
        + 1.5 * Math.min(focusLarge, focusOdd);
    }
    if (!details) return score;
    const seedCount = metrics.seedCount || 1;
    metrics.largeScore = Math.min(100, Math.round(1000 * largePotential / seedCount) / 10);
    metrics.oddScore = Math.min(100, Math.round(1000 * oddPotential / seedCount) / 10);
    if (balanceForecast) {
      const cropForecasts = balanceForecast.crops.map((crop, index) => {
        const item = cycle[index];
        const cycleLarge = crop.largeInventory - kingLargeUsed[index] + item.large;
        const cycleOdd = crop.oddInventory - kingOddUsed[index] + item.odd;
        const round = value => Math.round(value * 100) / 100;
        const projectedLarge = crop.largeInventory - kingLargeUsed[index] + tomorrowLargeByCrop[index];
        const projectedOdd = crop.oddInventory - kingOddUsed[index] + tomorrowOddByCrop[index];
        return {
          id: crop.id,
          name: crop.name,
          largeInventory: crop.largeInventory,
          oddInventory: crop.oddInventory,
          kingLargeUsed: kingLargeUsed[index],
          kingOddUsed: kingOddUsed[index],
          cycleSeeds: item.seeds,
          cycleLarge: round(cycleLarge),
          cycleOdd: round(cycleOdd),
          cycleGap: round(Math.abs(round(cycleLarge) - round(cycleOdd))),
          dailySeeds: crop.days ? round(item.daily) : null,
          dailyOpportunity: crop.days ? round(item.dailyOpportunity) : null,
          tomorrowMatureSeeds: tomorrowSeedsByCrop[index],
          tomorrowLargePotential: Math.round(tomorrowLargeByCrop[index] * 100) / 100,
          tomorrowOddPotential: Math.round(tomorrowOddByCrop[index] * 100) / 100,
          projectedLarge: Math.round(projectedLarge * 100) / 100,
          projectedOdd: Math.round(projectedOdd * 100) / 100,
          projectedGap: Math.round(Math.abs(projectedLarge - projectedOdd) * 100) / 100,
        };
      });
      metrics.balanceForecast = {
        kingPriority: balanceForecast.kingPriority,
        crops: cropForecasts,
        largeInventory: cropForecasts.reduce((sum, crop) => sum + crop.largeInventory, 0),
        oddInventory: cropForecasts.reduce((sum, crop) => sum + crop.oddInventory, 0),
        kingLargeUsed: cropForecasts.reduce((sum, crop) => sum + crop.kingLargeUsed, 0),
        kingOddUsed: cropForecasts.reduce((sum, crop) => sum + crop.kingOddUsed, 0),
        tomorrowMatureSeeds,
        tomorrowLargePotential: Math.round(tomorrowLargePotential * 100) / 100,
        tomorrowOddPotential: Math.round(tomorrowOddPotential * 100) / 100,
        projectedLarge: Math.round(cropForecasts.reduce((sum, crop) => sum + crop.projectedLarge, 0) * 100) / 100,
        projectedOdd: Math.round(cropForecasts.reduce((sum, crop) => sum + crop.projectedOdd, 0) * 100) / 100,
        projectedGap: Math.round(cropForecasts.reduce((sum, crop) => sum + crop.projectedGap, 0) * 100) / 100,
        inventoryGap: Math.round(inventoryGap * 100) / 100,
        largestProjectedGap: Math.round(largestInventoryGap * 100) / 100,
      };
    }
    return { score, metrics, cellMetrics };
  }

  function shuffled(values, random) {
    const result = values.slice();
    for (let index = result.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }

  function populateBoard(fixed, free, crops, seedReserved, variantUsed, random, start, evenCounts) {
    const board = fixed.slice();
    const variety = crops.length;
    const usedSeeds = seedReserved.slice();
    const usedPlants = seedReserved.map((seeds, crop) => seeds + variantUsed[crop][0] + variantUsed[crop][1]);
    const fresh = shuffled(crops.map((_, index) => index), random);
    const positions = start % 2 ? shuffled(free, random) : free;
    let cursor = 0;
    if (evenCounts) {
      const spare = crops.map((crop, index) => [
        crop.large - variantUsed[index][0], crop.odd - variantUsed[index][1],
      ]);
      while (cursor < positions.length) {
        let chosen = -1;
        for (const crop of fresh) {
          const hasStock = usedSeeds[crop] < crops[crop].seeds || spare[crop].some((count) => count > 0);
          if (hasStock && (chosen < 0 || usedPlants[crop] < usedPlants[chosen])) chosen = crop;
        }
        if (chosen < 0) break;
        let kind = 0;
        if (usedSeeds[chosen] < crops[chosen].seeds) usedSeeds[chosen]++;
        else {
          const transplant = spare[chosen][0] >= spare[chosen][1] ? 0 : 1;
          spare[chosen][transplant]--;
          kind = transplant + 1;
        }
        board[positions[cursor++]] = chosen + kind * variety;
        usedPlants[chosen]++;
      }
      return { board, usedSeeds, usedPlants };
    }
    for (const crop of fresh) {
      if (cursor < positions.length && !usedPlants[crop] && crops[crop].seeds > 0) {
        board[positions[cursor++]] = crop;
        usedSeeds[crop]++;
        usedPlants[crop]++;
      }
    }
    while (cursor < positions.length) {
      const choices = fresh.filter((crop) => usedSeeds[crop] < crops[crop].seeds);
      if (!choices.length) break;
      const crop = start % 3 ? choices[Math.floor(random() * choices.length)] : choices[0];
      board[positions[cursor++]] = crop;
      usedSeeds[crop]++;
      usedPlants[crop]++;
    }
    // Use spare transplants only when all seed stock is exhausted.
    for (const crop of fresh) {
      const available = [crops[crop].large - variantUsed[crop][0], crops[crop].odd - variantUsed[crop][1]];
      for (let kind = 0; kind < available.length; kind++) {
        for (let count = available[kind]; count > 0 && cursor < positions.length; count--) {
          board[positions[cursor++]] = crop + (kind + 1) * variety;
          usedPlants[crop]++;
        }
      }
    }
    return { board, usedSeeds, usedPlants };
  }

  function optimizeBoard({ fixed, free, crops, seedReserved, variantUsed, neighbors, scoreFor, random, initialBoard, evenCounts, balancing }) {
    let bestScore = initialBoard ? scoreFor(initialBoard) : -Infinity;
    let bestBoard = initialBoard || fixed.slice();
    const variety = crops.length;
    const restarts = variety > 1 && free.length > 1 && neighbors.some((cells) => cells.length) ? 4 : 1;
    for (let start = 0; start < restarts; start++) {
      const { board, usedSeeds, usedPlants } = populateBoard(fixed, free, crops, seedReserved, variantUsed, random, start, evenCounts);
      let score = scoreFor(board);
      if (score > bestScore) {
        bestScore = score;
        bestBoard = board.slice();
      }
      const steps = restarts > 1 ? (balancing ? 1500 + free.length * 24 : 650 + free.length * 7) : 0;
      for (let step = 0; step < steps; step++) {
        const from = free[Math.floor(random() * free.length)];
        const to = free[Math.floor(random() * free.length)];
        const original = board[from];
        const swap = random() < 0.68;
        const replacement = swap ? board[to] : Math.floor(random() * variety);
        if (original === replacement) continue;
        if (!swap && (original < 0 || original >= variety || usedPlants[original] <= 1
          || usedSeeds[replacement] >= crops[replacement].seeds
          || (evenCounts && usedPlants[original] - usedPlants[replacement] !== 1))) continue;
        board[from] = replacement;
        if (swap) board[to] = original;
        const next = scoreFor(board);
        const fraction = step / steps;
        const temperature = balancing ? 0.015 + 2.6 * (1 - fraction) ** 3 : 0.16 + 4 * (1 - fraction) ** 2;
        if (next >= score || random() < Math.exp((next - score) / temperature)) {
          score = next;
          if (!swap) {
            usedSeeds[original]--;
            usedSeeds[replacement]++;
            usedPlants[original]--;
            usedPlants[replacement]++;
          }
          if (score > bestScore) {
            bestScore = score;
            bestBoard = board.slice();
          }
        } else {
          board[from] = original;
          if (swap) board[to] = replacement;
        }
      }
    }
    return bestBoard;
  }

  function forEachKingSquare(board, squares, variety, target, visit) {
    for (const square of squares) {
      const first = board[square.index];
      if (first < 0) continue;
      const crop = first % variety;
      if (target >= 0 && target !== crop) continue;
      let seedlings = 0, large = false, odd = false;
      for (const index of square.cells) {
        const plant = board[index];
        if (plant < 0 || plant % variety !== crop) break;
        if (plant < variety) seedlings++;
        else if (plant < 2 * variety) large = true;
        else odd = true;
      }
      if (seedlings === 2 && large && odd) visit(square, crop);
    }
  }

  function kingSquares(board, squares, variety, target) {
    const matched = [];
    forEachKingSquare(board, squares, variety, target, (square, crop) => {
      matched.push({ ...square, crop, seedCells: square.cells.filter((index) => board[index] < variety) });
    });
    return matched;
  }

  function kingCellMask(board, squares, variety, target, mask = Array(board.length)) {
    mask.fill(false);
    forEachKingSquare(board, squares, variety, target, (square) => {
      for (const index of square.cells) mask[index] = true;
    });
    return mask;
  }

  function reserveKingCells(board, kingCells, fixed, seedReserved, variantUsed) {
    const plants = fixed.slice();
    const seeds = seedReserved.slice();
    const variants = variantUsed.map((counts) => counts.slice());
    const variety = seeds.length;
    for (let index = 0; index < board.length; index++) {
      if (!kingCells[index] || plants[index] >= 0) continue;
      const plant = board[index], crop = plant % variety;
      plants[index] = plant;
      if (plant < variety) seeds[crop]++;
      else variants[crop][plant < variety * 2 ? 0 : 1]++;
    }
    return { fixed: plants, seedReserved: seeds, variantUsed: variants };
  }

  function readyPatterns(active, rows, cols) {
    const patterns = [];
    const add = (mature, seeds, blocks, style, independent = Math.floor(mature.length / 2)) => {
      if (mature.concat(seeds).every((index) => active[index])) {
        patterns.push({ mature, seeds, blocks, style, independent,
          pairs: Math.floor(mature.length / 2), length: mature.length });
      }
    };
    for (const horizontal of [true, false]) {
      const along = horizontal ? cols : rows;
      const across = horizontal ? rows : cols;
      const cell = (line, position) => horizontal ? line * cols + position : position * cols + line;
      for (let line = 0; line < across; line++) for (let at = 0; at < along - 1; at++) {
        for (let length = 2; at + length <= along; length++) {
          const positions = Array.from({ length }, (_, offset) => at + offset);
          const mature = positions.map((position) => cell(line, position));
          if (mature.some((index) => !active[index])) break;
          const lower = line > 0 ? positions.map((position) => cell(line - 1, position)) : [];
          const upper = line + 1 < across ? positions.map((position) => cell(line + 1, position)) : [];
          const flanks = [lower, upper].filter((side) => side.length && side.every((index) => active[index]));
          const seedOptions = flanks.length === 2 ? [flanks.flat(), ...flanks] : flanks;
          for (const seeds of seedOptions) {
            const completeFlanks = seeds.length / length;
            add(mature, seeds, (length - 1) * completeFlanks, horizontal ? "horizontal" : "vertical");
          }
          if (line + 1 >= across) continue;
          for (const firstOffset of [0, 1]) {
            const zigzag = positions.map((position, offset) => cell(line + (offset + firstOffset) % 2, position));
            const opposite = positions.map((position, offset) => cell(line + 1 - (offset + firstOffset) % 2, position));
            add(zigzag, opposite, length - 1, "diagonal");
          }
        }
      }
    }
    for (let row = 0; row + 2 < rows; row++) for (let col = 0; col + 2 < cols; col++) {
      const first = row * cols + col;
      const mature = [first + 1, first + cols, first + 2 * cols + 1, first + cols + 2];
      const seeds = [first, first + 2, first + cols + 1, first + 2 * cols, first + 2 * cols + 2];
      add(mature, seeds, 4, "diagonal", 1);
    }
    return patterns;
  }

  function connectedProjectGroups(blocks) {
    const groups = Array(blocks.length).fill(0);
    let count = 0;
    for (let index = 0; index < blocks.length; index++) {
      if (groups[index]) continue;
      groups[index] = ++count;
      const queue = [index];
      for (let offset = 0; offset < queue.length; offset++) {
        const current = blocks[queue[offset]];
        for (let neighbor = index + 1; neighbor < blocks.length; neighbor++) {
          if (groups[neighbor] || !blocks[neighbor].cells.some((cell) => current.cells.includes(cell))) continue;
          groups[neighbor] = count;
          queue.push(neighbor);
        }
      }
    }
    return { groups, count };
  }

  function readyBoard({ active, squares, rows, cols, crops, target, enabled }) {
    const variety = crops.length;
    const emptyBoard = () => ({
      fixed: Array(active.length).fill(-1), seedReserved: Array(variety).fill(0),
      variantUsed: crops.map(() => [0, 0]),
    });
    if (!enabled) return [emptyBoard()];
    const duration = (index) => {
      const days = Number(crops[index].days);
      const minutes = Number(crops[index].minutes);
      if (days > 0) return days * 1440;
      return minutes > 0 ? minutes : Infinity;
    };
    const focus = crops.map((_, index) => index).filter((index) => (target < 0 || index === target)
      && crops[index].large && crops[index].odd && crops[index].seeds >= 2)
      .sort((a, b) => duration(a) - duration(b) || a - b);
    if (!focus.length) return [emptyBoard()];
    const pairQueue = focus.flatMap((crop) => Array(Math.min(crops[crop].large, crops[crop].odd,
      Math.floor(crops[crop].seeds / 2))).fill(crop));
    const patterns = readyPatterns(active, rows, cols);
    const byStyle = new Map();
    const keep = (result, style) => {
      const blocks = kingSquares(result.fixed, squares, variety, target);
      const independent = packSquares(blocks, rows, cols, Math.floor(active.length / 4)).length;
      const ripe = result.variantUsed.flat().reduce((sum, count) => sum + count, 0);
      const overlapGroups = connectedProjectGroups(blocks).count;
      const score = independent * 10000 + blocks.length * 100 + overlapGroups - ripe / 1000;
      if (!byStyle.has(style) || score > byStyle.get(style).score) {
        byStyle.set(style, { result, score });
      }
    };
    const reserve = (result, crop, mature, seeds, oddFirst = false) => {
      mature.forEach((index, position) => {
        const kind = (position % 2 + Number(oddFirst)) % 2;
        result.fixed[index] = crop + (kind + 1) * variety;
        result.variantUsed[crop][kind]++;
      });
      seeds.forEach((index) => { result.fixed[index] = crop; });
      result.seedReserved[crop] += seeds.length;
    };
    const packed = packSquares(squares, rows, cols, pairQueue.length);
    const orientations = {
      horizontal: [[0, 1], [2, 3]],
      vertical: [[0, 2], [1, 3]],
      diagonal: [[0, 3], [1, 2]],
    };
    for (const [style, [mature, seedlings]] of Object.entries(orientations)) {
      const baseline = emptyBoard();
      packed.forEach(({ cells }, index) => reserve(baseline, pairQueue[index],
        mature.map((cell) => cells[cell]), seedlings.map((cell) => cells[cell])));
      keep(baseline, style);
    }
    for (const strategy of ["any", "compact", "separate", "horizontal", "vertical", "diagonal"]) {
      const result = emptyBoard();
      for (const crop of focus) {
        let large = crops[crop].large, odd = crops[crop].odd, seeds = crops[crop].seeds;
        while (large && odd && seeds >= 2) {
          let selected, high = -Infinity;
          const oddFirst = odd > large;
          const first = oddFirst ? odd : large;
          const second = oddFirst ? large : odd;
          for (const pattern of patterns) {
            if (strategy === "separate" && Math.abs(large - odd) > 1 && pattern.length > 3) continue;
            if (pattern.seeds.length > seeds || Math.ceil(pattern.length / 2) > first || pattern.pairs > second) continue;
            if (pattern.mature.some((index) => result.fixed[index] >= 0)
              || pattern.seeds.some((index) => result.fixed[index] >= 0)) continue;
            const space = pattern.length + pattern.seeds.length;
            const sameStyle = pattern.style === strategy ? 25 : 0;
            const score = strategy === "compact" ? pattern.blocks / space * 100 + pattern.independent * 9
              : pattern.independent * 30 + pattern.blocks * 12 - space * 0.15 + sameStyle;
            if (score > high) {
              high = score;
              selected = pattern;
            }
          }
          if (!selected) break;
          reserve(result, crop, selected.mature, selected.seeds, oddFirst);
          large = crops[crop].large - result.variantUsed[crop][0];
          odd = crops[crop].odd - result.variantUsed[crop][1];
          seeds = crops[crop].seeds - result.seedReserved[crop];
        }
      }
      keep(result, strategy);
    }
    const seen = new Set();
    return [...byStyle.values()].sort((a, b) => b.score - a.score).flatMap(({ result }) => {
      const key = result.fixed.join(",");
      if (seen.has(key)) return [];
      seen.add(key);
      return [result];
    });
  }

  function annotateProjects(blocks, rows, cols, crops) {
    const independent = new Set(packSquares(blocks, rows, cols, Math.floor(rows * cols / 4))
      .map(({ index }) => index));
    const { groups } = connectedProjectGroups(blocks);
    return blocks.map((square, index) => ({
      cropId: crops[square.crop].id, row: square.row, col: square.col, seedCells: square.seedCells,
      cells: square.cells, group: groups[index], independent: independent.has(square.index), ready: true,
    }));
  }

  function plan(config = {}) {
    const rows = clampInt(config.rows, 1, 9, 8);
    const cols = clampInt(config.cols, 1, 10, 9);
    const specified = Array.isArray(config.active) && config.active.length === rows * cols
      ? config.active.map(Boolean) : null;
    const plots = specified ? specified.filter(Boolean).length : clampInt(config.plots, 0, rows * cols, rows * cols);
    const cap = clampInt(config.coverage, 0, 30, 30);
    const goal = config.goal || "balanced";
    const kingBalance = ["counts", "inventory"].includes(config.kingBalance) ? config.kingBalance : "variants";
    const evenCounts = goal === "king" && kingBalance === "counts";
    const kingUnlocked = config.kingUnlocked !== false;
    const random = makeRandom(config.seed);
    const cropIds = new Set();
    const crops = (config.crops || []).flatMap((crop) => {
      if (!crop || crop.id == null || cropIds.has(crop.id)) return [];
      cropIds.add(crop.id);
      return [{ ...crop, seeds: crop.seeds == null || crop.seeds === "" ? plots : clampInt(crop.seeds, 0, plots),
        large: clampInt(crop.large, 0, 1000000), odd: clampInt(crop.odd, 0, 1000000) }];
    });
    const variety = crops.length;
    const fertilizerGoal = config.fertilizerGoal || "quality";
    const forecastSettings = {
      kingPriority: goal === "king",
      crops: crops.map((crop) => ({
        id: crop.id,
        name: crop.name,
        largeInventory: crop.large,
        oddInventory: crop.odd,
        kingLargeUsed: 0,
        kingOddUsed: 0,
        days: duration(crop.days, fertilizerGoal === "speed"),
        kingDays: duration(crop.days, true),
      })),
    };
    const balanceForecast = goal === "balance" || (goal === "king" && kingBalance === "inventory") ? forecastSettings : null;
    const availableVariety = crops.filter((crop) => crop.seeds + crop.large + crop.odd > 0).length;
    const target = config.target == null ? -1 : crops.findIndex((crop) => crop.id === config.target);
    const pairs = kingUnlocked ? crops.reduce((sum, crop, index) => sum + (target < 0 || target === index
      ? Math.min(crop.large, crop.odd, Math.floor(crop.seeds / 2)) : 0), 0) : 0;
    const active = specified || chooseFootprint(rows, cols, plots, pairs);
    const squares = kingUnlocked ? completeSquares(active, rows, cols) : [];
    const neighbors = neighborhood(active, rows, cols);
    const useScarecrow = Boolean(config.scarecrow);
    const uncovered = Array(active.length).fill(false);
    const readyOptions = readyBoard({ active, squares, rows, cols, crops, target,
      enabled: kingUnlocked && goal === "king" });
    const prioritizeOutside = goal === "king" && pairs > 0 && squares.length > 0;
    const kingContext = balanceForecast?.kingPriority
      ? { rows, cols, squares, target, maxBlocks: Math.floor(active.length / 4) } : null;
    const workingKingCells = Array(rows * cols);
    const scoreFor = (board, covered) => {
      const excluded = prioritizeOutside && !balanceForecast ? kingCellMask(board, squares, variety, target, workingKingCells) : null;
      return measure(board, neighbors, covered, variety, goal, target, false, excluded,
        availableVariety, balanceForecast, kingContext);
    };
    const search = (keep, covered, initialBoard) => {
      const free = active.flatMap((opened, index) => opened && keep.fixed[index] < 0 ? [index] : []);
      const stock = balanceForecast ? dailyQuotas(keep, free.length, crops, balanceForecast, kingContext) : crops;
      return optimizeBoard({
        ...keep, free, crops: stock, neighbors, scoreFor: (candidate) => scoreFor(candidate, covered),
        random, initialBoard, evenCounts, balancing: Boolean(balanceForecast),
      });
    };
    const chooseCoverage = (candidate) => {
      const options = scarecrowOptions(rows, cols, active, candidate, useScarecrow, cap);
      const excluded = prioritizeOutside && !balanceForecast ? kingCellMask(candidate, squares, variety, target) : null;
      const distinct = new Set();
      let best;
      for (const option of options) {
        if (option.scarecrow) distinct.add([option.scarecrow.row, option.scarecrow.col].join(","));
        const score = measure(candidate, neighbors, option.covered, variety, goal, target,
          false, excluded, availableVariety, balanceForecast, kingContext);
        const count = option.scarecrow?.count || 0;
        const compare = best ? score - best.score || count - best.count || option.proximity - best.proximity : 1;
        if (compare > 0) best = { ...option, score, count };
      }
      return { ...best, candidateCount: distinct.size };
    };
    let bestLayout;
    function considerLayout(board, bestCover) {
      const projects = annotateProjects(kingSquares(board, squares, variety, target), rows, cols, crops);
      const independent = projects.filter((project) => project.independent).length;
      const planted = Array(variety).fill(0);
      if (evenCounts) for (const plant of board) if (plant >= 0) planted[plant % variety]++;
      const imbalance = planted.reduce((sum, count) => sum + count * count, 0);
      const score = bestCover.score;
      const tie = board.reduce((key, plant) => Math.imul(key ^ (plant + 1), 16777619) >>> 0, 2166136261);
      const preferKing = goal !== "balance";
      const compare = bestLayout ? (preferKing && (independent - bestLayout.independent
        || projects.length - bestLayout.projects.length)) || bestLayout.imbalance - imbalance
        || score - bestLayout.score || tie - bestLayout.tie : 1;
      if (compare > 0) bestLayout = { board, bestCover, projects, independent, imbalance, score, tie };
    }
    const candidates = prioritizeOutside ? readyOptions : readyOptions.slice(0, 1);
    for (const reserved of candidates) {
      const board = search(reserved, uncovered);
      const bestCover = chooseCoverage(board);
      considerLayout(board, bestCover);
      if (balanceForecast && !prioritizeOutside && useScarecrow) {
        const refined = search(reserved, bestCover.covered, board);
        considerLayout(refined, chooseCoverage(refined));
      }
      if (prioritizeOutside) {
        const firstKingCells = kingCellMask(board, squares, variety, target);
        // Hold the completed King candidates while tuning the other seedlings for coverage.
        const keep = reserveKingCells(board, firstKingCells, reserved.fixed, reserved.seedReserved, reserved.variantUsed);
        const refined = search(keep, bestCover.covered, board);
        considerLayout(refined, chooseCoverage(refined));
      }
    }
    const { board, bestCover, projects, independent } = bestLayout;
    const kingCells = kingCellMask(board, squares, variety, target);
    const { metrics, cellMetrics } = measure(board, neighbors, bestCover.covered, variety, goal, target,
      true, null, availableVariety, forecastSettings, goal === "king"
        ? { rows, cols, squares, target, maxBlocks: Math.floor(active.length / 4) } : null);
    const { metrics: outsideKing } = measure(board, neighbors, bestCover.covered, variety, goal, target,
      true, kingCells, availableVariety);
    metrics.kingCandidates = projects.length;
    metrics.kingIndependent = independent;
    const counts = Object.fromEntries(crops.map((crop) => [crop.id, { seed: 0, large: 0, odd: 0 }]));
    let used = 0;
    const cells = board.map((value) => {
      if (value < 0) return null;
      used++;
      const cropId = crops[value % variety].id;
      const kind = ["seed", "large", "odd"][Math.floor(value / variety)];
      counts[cropId][kind]++;
      return { cropId, kind };
    });
    return {
      rows, cols, cells, active, covered: bestCover.covered, scarecrow: bestCover.scarecrow,
      scarecrowCandidateCount: bestCover.candidateCount, neighbors: cropNeighborCount, kingBalance,
      metrics, outsideKing, kingCells, cellMetrics,
      projects, counts, used,
    };
  }

  globalThis.FarmPlanner = Object.freeze({ plan });
})();
