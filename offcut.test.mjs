// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import './planner.js';

const { example, solve, inOrder, check } = globalThis.Offcut;
const panel = (id, length, phase = 0) => ({ id, length, phase });
const exact = {
  length: 10, repeat: 2, defect: [4, 6],
  panels: [panel('A', 4), panel('B', 2), panel('C', 2)]
};

function verify(job, plan, end) {
  assert.equal(plan.end, end);
  assert.equal(plan.margin, job.length - end);
  assert.equal(plan.fits, end <= job.length);
  assert.equal(check(job, plan.placed), plan.fits);
  assert.equal(plan.placed.at(-1).end, end);
}

test('reordering saves the roll, but moving the defect by 1 mm changes the verdict', () => {
  verify(example, solve(example), 9960);
  verify(example, inOrder(example), 11700);
  const shifted = { ...example, defect: [3699, 3789] };
  verify(shifted, solve(shifted), 11560);
});

test('cuts may touch either edge of the defect, one another and the roll end', () => {
  const plan = inOrder(exact);
  verify(exact, plan, 10);
  assert.deepEqual(plan.placed.map(p => [p.start, p.end]), [[0, 4], [6, 8], [8, 10]]);
  const short = { ...exact, length: 9 };
  verify(short, solve(short), 10);
  assert.equal(check(short, plan.placed), false);
});

test('sixteen distinct panels of identical size are supported', () => {
  const panels = Array.from({ length: 16 }, (_, i) => panel(String(i), 1));
  const job = { length: 17, repeat: 1, defect: [2, 3], panels };
  verify(job, solve(job), 17);
});

test('maximum inputs still report exact shortage beyond a 32-bit integer', () => {
  const n = 1_000_000_000;
  const job = { length: n, repeat: n, defect: [0, n], panels: [panel('A', n), panel('B', n), panel('C', n)] };
  verify(job, solve(job), 4 * n);
});

test('incomplete, altered, overlapping and out-of-phase witnesses are rejected', () => {
  const [a, b, c] = inOrder(exact).placed;
  for (const placement of [
    [a, b], [a, b, c, c], [a, b, { ...c, id: b.id }], [a, b, { ...c, id: 'D' }],
    [a, { ...b, length: 1, end: 7 }, c], [a, { ...b, phase: 1 }, c],
    [a, { ...b, end: 7 }, c], [a, { ...b, start: 4, end: 6 }, c],
    [a, { ...b, start: 8, end: 10 }, c], [{ ...a, start: -2, end: 2 }, b, c],
    [{ ...a, length: 3, end: 3 }, b, c]
  ]) assert.equal(check(exact, placement), false, JSON.stringify(placement));
  const gap = { ...exact, length: 12 };
  assert.equal(check(gap, [a, b, { ...c, start: 9, end: 11 }]), false);
  // A feasible witness with unused space need not be optimal.
  assert.equal(check(gap, [a, b, { ...c, start: 10, end: 12 }]), true);
});

test('both planners reject invalid units, bounds, phases, identities and panel counts', () => {
  for (const patch of [
    { length: 0 }, { length: 10.1 }, { length: 1_000_000_001 }, { repeat: 0 }, { repeat: 1.5 },
    ...[[-1, 2], [1, 1], [4, 3], [3, 11], [2, 3.5]].map(defect => ({ defect })),
    { panels: [] }, { panels: Array.from({ length: 17 }, (_, i) => panel(String(i), 1)) },
    { panels: [panel('A', 1), panel('A', 2)] },
    ...[panel('', 1), panel(' ', 1), panel('X', 0), panel('X', 1.2), panel('X', 1, -1),
      panel('X', 1, 2), panel('X', 1, 0.5)].map(p => ({ panels: [p] }))
  ]) {
    for (const fn of [solve, inOrder]) assert.throws(() => fn({ ...exact, ...patch }), JSON.stringify(patch));
  }
});

// Assign each ID a position independently, not a place in a cutting sequence.
// Every disjoint tuple implies one order. Even putting everything after the defect
// costs at most repeat - 1 mm of alignment per panel, so this bound suffices.
function oracle({ repeat, defect: [lo, hi], panels }) {
  const bound = panels.reduce((n, p) => n + p.length + repeat - 1, hi);
  const starts = [], ends = [];
  let free = Infinity, fixed = Infinity;
  function enumerate(i) {
    if (i === panels.length) {
      const last = Math.max(...ends);
      free = Math.min(free, last);
      if (starts.every((x, j) => !j || x >= ends[j - 1])) fixed = Math.min(fixed, last);
      return;
    }
    const { length, phase } = panels[i];
    for (let x = 0; x + length <= bound; x++) {
      const y = x + length;
      if (x % repeat !== phase || (x < hi && y > lo)) continue;
      if (starts.some((s, j) => x < ends[j] && y > s)) continue;
      starts.push(x);
      ends.push(y);
      enumerate(i + 1);
      starts.pop();
      ends.pop();
    }
  }
  enumerate(0);
  return { free, fixed };
}

function* panelLists(count, repeat, maxLength, prefix = []) {
  if (prefix.length === count) {
    yield prefix;
    return;
  }
  for (let length = 1; length <= maxLength; length++) {
    for (let phase = 0; phase < repeat; phase++) {
      const p = panel('ABC'[prefix.length], length, phase);
      yield* panelLists(count, repeat, maxLength, [...prefix, p]);
    }
  }
}

function* smallRolls() {
  for (let length = 2; length <= 6; length++) {
    for (let lo = 0; lo < length; lo++) {
      for (let hi = lo + 1; hi <= length; hi++) yield { length, defect: [lo, hi] };
    }
  }
}

test('11,440 small jobs match exhaustive position search in both ordering modes', () => {
  let cases = 0;
  for (const repeat of [1, 2, 3]) {
    const lists = [...panelLists(1, repeat, 3), ...panelLists(2, repeat, 3)];
    if (repeat === 2) lists.push(...panelLists(3, repeat, 2));
    for (const panels of lists) {
      for (const roll of smallRolls()) {
        const job = { ...roll, repeat, panels };
        const { free, fixed } = oracle(job);
        const ordered = inOrder(job);
        verify(job, ordered, fixed);
        verify(job, solve(job), free);
        assert.deepEqual(ordered.placed.map(p => p.id), panels.map(p => p.id));
        cases++;
      }
    }
  }
  assert.equal(cases, 11440);
});
