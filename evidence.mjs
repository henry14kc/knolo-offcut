// SPDX-License-Identifier: Apache-2.0
// Node >=20.12. All child processes run with a project-local disposable home.
import {spawn, spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join, dirname} from 'node:path';
import {mkdirSync, mkdtempSync, readFileSync, writeFileSync, copyFileSync, constants} from 'node:fs';
import assert from 'node:assert/strict';
import './planner.js';

const base = dirname(fileURLToPath(import.meta.url));
const mode = process.argv[2] || 'verify';
assert(['build', 'verify', 'replay'].includes(mode), 'Expected build, verify or replay');
const home = mkdtempSync(join(base, '.offcut-'));
const audit = join(home, 'audit');
mkdirSync(audit);
const env = {HOME: home, USERPROFILE: home, PATH: process.env.PATH, TEMP: home, TMP: home,
  TMPDIR: home, APPDATA: home, LOCALAPPDATA: home, NO_COLOR:'1'};
if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot;
const opts = {cwd:home, env, windowsHide:true};
const tool = (pkg, name) => join(base, 'node_modules','@knolo',pkg,'bin',name+'.mjs');
const cli = tool('cli','knolo'), box = tool('box','knolo-box'), mcp = tool('mcp','knolo-mcp');
const text = p => readFileSync(p,'utf8');
const json = p => JSON.parse(text(p));
const sha = p => createHash('sha256').update(readFileSync(p)).digest('hex');
const save = (p,data) => writeFileSync(p,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
const run = (exe,...args) => {
  const r = spawnSync(process.execPath,[exe,...args],{...opts,encoding:'utf8',timeout:45000});
  if (r.error) throw r.error;
  if (r.status !== 0) throw Error(r.stderr || r.stdout || 'Command failed: '+args[0]);
  return r.stdout.trim();
};
const config = join(home,'receiver.json');
const query = 'pattern ledger synthetic mural';
const target = mode==='build' ? join(home,'release') : base;
if (mode==='build') mkdirSync(target);
const pinFile = join(target,'pin.json');
const v5 = join(target,'offcut.v5');
const policy = join(target,'policy.json');
const bundle = join(target,'offcut.receipt.json');

function build() {
  const skills = join(home,'skills'), managed = join(home,'managed');
  const folder = join(skills,'offcut');
  mkdirSync(folder,{recursive:true});
  mkdirSync(managed);
  writeFileSync(join(folder,'SKILL.md'),text(join(base,'RULES.md')).replaceAll('\r\n','\n'));
  const cfg = join(home,'box.config.json');
  run(box,'init','--config',cfg,'--skills',skills,'--managed-skills',managed,'--agent','publisher');
  run(box,'build','--config',cfg);
  const root = join(home,'.knolo','box');
  const {sha256,stateRoot} = json(join(root,'pins.json')).scopes.skills;
  copyFileSync(join(root,'skills.v5'),v5,constants.COPYFILE_EXCL);
  copyFileSync(join(root,'policy.json'),policy,constants.COPYFILE_EXCL);
  save(pinFile,{sha256,stateRoot});
}

async function search(pin) {
  run(cli,'mount','add','sha256:'+pin.sha256,'--path',v5,'--policy',policy,'--config',config,
    '--id','skills','--agent','receiver','--audit-dir',audit);
  const server = spawn(process.execPath,[mcp,'--config',config],{...opts,stdio:['pipe','pipe','inherit']});
  const lines = createInterface({input:server.stdout})[Symbol.asyncIterator]();
  const timeout = setTimeout(()=>server.kill(),45000);
  let id = 0;
  const send = msg => server.stdin.write(JSON.stringify({jsonrpc:'2.0',...msg})+'\n');
  async function request(method,params) {
    send({id:++id,method,params});
    while(true) {
      const {value,done} = await lines.next();
      assert(!done, 'MCP stopped before replying');
      const msg = JSON.parse(value);
      if (msg.id !== id) continue;
      if (msg.error || msg.result?.isError) throw Error(JSON.stringify(msg));
      return msg.result;
    }
  }
  const call = async (name,args) => (await request('tools/call',{name,arguments:args})).structuredContent;
  try {
    const init = await request('initialize',{protocolVersion:'2025-11-25',capabilities:{},
      clientInfo:{name:'offcut',version:'1.0.0'}});
    assert.equal(init.serverInfo.name,'knolo');
    send({method:'notifications/initialized'});
    const {hits,receipts} = await call('knolo_search',{query,imageIds:['skills']});
    assert(hits.length && receipts.length);
    const {imageId,objectId,stateRoot} = hits[0];
    assert.equal(stateRoot,pin.stateRoot);
    const {content} = await call('knolo_get',{imageId,objectId,stateRoot});
    const source = text(join(base,'RULES.md')).replaceAll('\r\n','\n').trim();
    // Box splits Markdown at headings. Compare the pinned ledger to its exact section.
    const section = source.split(/(?=^## )/m);
    assert.equal(content.split('\n\n').slice(1).join('\n\n').trim(),section.at(-1).trim());
    // Check every other section too. Only the ledger query is exported for citation.
    const probes = ['Offcut one roll', 'intake millimetres','pattern registration eligible',
      'marked interval overlap','decision uncertainty'];
    assert.equal(section.length,probes.length+1);
    for (const [i,probe] of probes.entries()) {
      const {hits:matches}=await call('knolo_search',{query:probe,imageIds:['skills']});
      let found=false;
      for (const hit of matches) {
        assert.equal(hit.stateRoot,pin.stateRoot);
        const doc=await call('knolo_get',{imageId,objectId:hit.objectId,stateRoot});
        if (doc.content.split('\n\n').slice(1).join('\n\n').trim()===section[i].trim()) {
          found=true;
          break;
        }
      }
      assert(found,'Source differs from retrieved section for '+probe);
    }
    const job = JSON.parse(content.split('```json')[1].split('```')[0]);
    const {example,solve,inOrder,check} = globalThis.Offcut;
    assert.deepEqual(job,example);
    const plan = solve(job);
    const moved = {...job,defect:job.defect.map(n=>n-1)};
    const uncertain = {...job,defect:[job.defect[0]-1,job.defect[1]+1]};
    assert(check(job,plan.placed));
    assert(!check(moved,plan.placed));
    assert.deepEqual([inOrder(job).end,plan.end,solve(moved).end],[11700,9960,11560]);
    assert(!solve(uncertain).fits);
    console.log('MCP search → get → independent computation', {query,objectId,
      wall:inOrder(job).end, optimal:plan.end, shifted:solve(moved).end, robust:solve(uncertain).fits});
    return receipts[0].receiptId;
  } finally {
    clearTimeout(timeout);
    server.stdin.end();
    server.kill();
  }
}

function verify(file,pin) {
  assert.equal(sha(v5),pin.sha256);
  const data=json(file);
  assert.equal(data.pack.stateRoot,pin.stateRoot);
  assert.equal(data.pack.byteSha256,pin.sha256);
  assert.equal(data.redacted?.caller,true);
  const result=JSON.parse(run(cli,'receipt','verify',file,'--pack',v5));
  const cite=JSON.parse(run(cli,'receipt','cite',file,'--pack',v5));
  assert.equal(result.ok,true);
  assert.equal(cite.bundleSha256,'sha256-'+sha(file));
  assert.equal(cite.pack.stateRoot,pin.stateRoot);
  assert.equal(cite.pack.byteSha256,pin.sha256);
  return {verify:result,cite};
}

if(mode==='build') build();
const pin=json(pinFile);
if(mode!=='verify') {
  const id=await search(pin);
  const out=mode==='build' ? bundle : join(home,'fresh.receipt.json');
  run(cli,'receipt','export',id,'--config',config,'--out',out,'--redact');
  const fresh=verify(out,pin);
  if(mode==='build') save(join(target,'results.json'),fresh);
  else console.log('Fresh redacted receipt verified',fresh.cite.bundleSha256);
}
const stored=verify(bundle,pin);
assert.deepEqual(stored,json(join(target,'results.json')));
console.log(JSON.stringify(stored,null,2));

// A changed byte in a scratch copy must invalidate both commands.
const damaged = readFileSync(v5);
damaged[Math.floor(damaged.length/2)] ^= 1;
const bad = join(home,'changed.v5');
writeFileSync(bad,damaged,{flag:'wx'});
for (const verb of ['verify','cite']) {
  const r=spawnSync(process.execPath,[cli,'receipt',verb,bundle,'--pack',bad],
    {...opts,encoding:'utf8',timeout:45000});
  assert(!r.error && r.status>0, 'Expected rejection of the edited image');
}
console.log('One-bit edit rejected by both verify and cite.');
if (mode==='build') console.log('New evidence directory:',target);
