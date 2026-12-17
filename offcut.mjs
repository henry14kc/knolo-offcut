// SPDX-License-Identifier: Apache-2.0
import {readFileSync} from 'node:fs';
import './planner.js';
const {example, solve, inOrder, check} = globalThis.Offcut;
const path = process.argv[2];
const job = path ? JSON.parse(readFileSync(path, 'utf8')) : example;

function show(label, data, result) {
  if (check(data, result.placed) !== result.fits) throw Error('Witness disagreement');
  const ids = result.placed.map(x => x.id).join(' ');
  console.log(label, result.fits ? 'FITS' : 'SHORT', ids, 'end', result.end, 'margin', result.margin, 'mm');
}

show('Wall order', job, inOrder(job));
const plan = solve(job);
show('Best order', job, plan);
if (plan.fits) console.table(plan.placed);
if (!path) {
  const shifted = {...job, defect: [3699, 3789]};
  show('Mark 1 mm earlier', shifted, solve(shifted));
  console.log('Original plan still valid after shift?', check(shifted, plan.placed));
}
