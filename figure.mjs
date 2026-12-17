// SPDX-License-Identifier: Apache-2.0
// Regenerate the README figure from the solver, with no drawing dependencies.
import './planner.js';
import {writeFileSync} from 'node:fs';
const {solve,example:job,inOrder}=globalThis.Offcut;
const moved={...job,defect:job.defect.map(x=>x-1)};
const rows=[
  ['Wall order',job,inOrder(job)],
  ['Best order',job,solve(job)],
  ['Mark 1 mm earlier',moved,solve(moved)]
];
const f=n=>n.toLocaleString('en-US');
const ink='#142f37', paper='#fbfaf5', bad='#b73e2b', good='#126956';
const width=1120, left=40, step=1040/12000, x=n=>left+step*n;
const t=(x,y,str,size=16,color=ink,weight=500,anchor='start')=>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${str}</text>`;
const svg=[
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 492" role="img">
<title>Offcut. One 10 metre roll. Three layouts.</title>
<desc>Wall order needs 11,700 mm. Reordering uses 9,960 mm. Moving the defect 1 mm earlier increases the minimum to 11,560 mm.</desc>
<defs><pattern id="over" patternUnits="userSpaceOnUse" width="9" height="9"><path stroke="#e8ccc3" stroke-width="2" d="M0 9L9 0"/></pattern></defs>
<rect width="1120" height="492" fill="${paper}" rx="12"/>
<g font-family="Arial, Helvetica, sans-serif">`,
  t(40,43,'OFFCUT    /    MURAL M5',16,good,700),
  t(1080,43,'10 m roll    ·    320 mm repeat    ·    90 mm defect',17,ink,500,'end'),
  t(40,92,'Can five panels fit on one roll?',35,ink,700),
  `<rect x="${x(job.length)}" y="146" width="${step*2000}" height="271" fill="url(#over)"/>`,
  t(x(0),133,'0',14),t(x(3700),133,'Defect',14,bad,700,'middle'),
  t(x(10000),133,'Roll ends at 10,000 mm',14,ink,700,'middle')
];
rows.forEach(([label,data,plan],i)=>{
  const y=173+i*96;
  svg.push(t(40,y,label,19,ink,700),t(1080,y,
    f(Math.abs(plan.margin))+(plan.fits?' mm left':' mm short'),18,plan.fits?good:bad,700,'end'),
    `<rect x="40" y="${y+10}" width="${step*10000}" height="39" rx="3" fill="#e3e7e2"/>`);
  for (const p of plan.placed) {
    const hue=p.end>job.length?'#993f31':(p.phase===0?'#225563':'#187663');
    svg.push(`<rect x="${x(p.start)}" y="${y+10}" width="${p.length*step}" height="39" rx="3" fill="${hue}"/>`,
      t(x(p.start+p.length/2),y+35,p.id+'  ·  '+f(p.length),16,'#fff',700,'middle'));
  }
  svg.push(`<rect x="${x(data.defect[0])}" y="${y+7}" width="${step*(data.defect[1]-data.defect[0])}" height="45" fill="#ec704f"/>`);
});
svg.push(`<path d="M${x(job.length)} 143v278" stroke="${ink}" stroke-width="2" stroke-dasharray="5 4"/>`,
  t(40,463,'E ends at 3,700 mm. If the mark starts at 3,699 mm, E overlaps it and the order must change.',18,ink,500),
  '</g></svg>');
writeFileSync(new URL('layout.svg',import.meta.url),svg.join('\n')+'\n');
