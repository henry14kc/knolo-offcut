// SPDX-License-Identifier: Apache-2.0
// Same engine in the offline viewer and the Node CLI. All distances are integer mm.
(() => {
  'use strict';
  const example = {
    length: 10000, repeat: 320, defect: [3700, 3790],
    panels: [
      { id: 'A', length: 1980, phase: 0 },
      { id: 'B', length: 1940, phase: 160 },
      { id: 'C', length: 1960, phase: 0 },
      { id: 'D', length: 1740, phase: 160 },
      { id: 'E', length: 1780, phase: 0 },
    ],
  };

  // Bounds keep all sums exact and cap the state table at 65,536 entries.
  const mm = n => Number.isInteger(n) && n >= 0 && n <= 1_000_000_000;
  function validate({length, repeat, defect, panels}) {
    if (!mm(length) || !length || !mm(repeat) || !repeat)
      throw new RangeError('Use a positive roll length and repeat in whole mm (up to 1e9).');
    if (!Array.isArray(defect) || defect.length !== 2 ||
        !mm(defect[0]) || !mm(defect[1]) || defect[0] >= defect[1] || defect[1] > length)
      throw new RangeError('Expected a nonempty defect interval inside the roll.');
    if (!Array.isArray(panels) || !panels.length || panels.length > 16)
      throw new RangeError('Specify 1 to 16 panels.');
    const seen = new Set();
    for (const p of panels) {
      if (!p || typeof p.id !== 'string' || !p.id.trim() || seen.has(p.id))
        throw new TypeError('Each panel needs a unique, nonblank string id.');
      if (!mm(p.length) || !p.length || !mm(p.phase) || p.phase >= repeat)
        throw new RangeError('Check panel length and phase. Phase must be below repeat.');
      seen.add(p.id);
    }
  }

  function nextStart({repeat, defect: [lo, hi]}, p, cursor) {
    const align = x => x + (p.phase - x % repeat + repeat) % repeat;
    const first = align(cursor);
    // A later start before hi cannot repair an overlap. Resume on pattern at hi.
    return first < hi && first + p.length > lo ? align(hi) : first;
  }

  function place(job, order) {
    let cursor = 0;
    const placed = order.map(i => {
      const p = job.panels[i];
      const start = nextStart(job, p, cursor);
      cursor = start + p.length;
      return { id: p.id, length: p.length, phase: p.phase, start, end: cursor };
    });
    return {fits: cursor <= job.length, end: cursor, margin: job.length - cursor, placed};
  }

  function inOrder(job) {
    validate(job);
    return place(job, job.panels.map((_, i) => i));
  }

  function solve(job) {
    validate(job);
    const panels = job.panels, count = 1 << panels.length;
    const end = new Float64Array(count).fill(Infinity);
    const last = new Int8Array(count);
    end[0] = 0;
    // For a given set of already placed panels, an earlier end always dominates:
    // we can wait for any start position available to the later end.
    for (let mask = 0; mask < count - 1; mask++) {
      for (let i = 0; i < panels.length; i++) {
        const bit = 1 << i;
        if (mask & bit) continue;
        const to = mask | bit;
        const finish = nextStart(job, panels[i], end[mask]) + panels[i].length;
        if (finish < end[to]) {
          end[to] = finish;
          last[to] = i;
        }
      }
    }
    const order = [];
    for (let mask = count - 1; mask; mask ^= 1 << last[mask]) order.push(last[mask]);
    return place(job, order.reverse());
  }

  // Independent witness checker. It accepts feasible non-optimal layouts as well.
  function check(job, placed) {
    validate(job);
    if (!Array.isArray(placed) || placed.length !== job.panels.length) return false;
    const unplaced = new Map(job.panels.map(p => [p.id, p]));
    let cursor = 0;
    for (const row of placed) {
      if (!row || !unplaced.has(row.id)) return false;
      const p = unplaced.get(row.id);
      if (!mm(row.start) || row.start < cursor || row.start % job.repeat !== p.phase ||
          row.phase !== p.phase || row.length !== p.length || row.end !== row.start + p.length ||
          row.end > job.length || (row.end > job.defect[0] && row.start < job.defect[1])) return false;
      unplaced.delete(row.id);
      cursor = row.end;
    }
    return unplaced.size === 0;
  }

  globalThis.Offcut = Object.freeze({example, solve, inOrder, check});
})();
