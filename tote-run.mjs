// SPDX-License-Identifier: Apache-2.0
// Replays just the four operators in this example pack. Developed with OpenAI Codex.
// Run from the root of the accompanying bolt-apps checkout. No launcher or network.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const toolkit = async name => import(pathToFileURL(resolve('toolkit', 'lib', name + '.mjs')));
const { readPack } = await toolkit('pack');
const { parseYaml } = await toolkit('yamlsubset');
const file = fileURLToPath(new URL('./tote-route.boltpack', import.meta.url));
const digest = createHash('sha256').update(readFileSync(file)).digest('hex');
assert.equal(digest, '029255be043ae7fd5454c0bd9bc1250b04178fb0f9d7428ea98bcba7ffd36d27',
  'This replay is pinned to the December Tote Route example.');
const pack = readPack(file);
assert.ok(pack.ok, pack.reason);
const card = pack.meta.listing;
assert.equal(card.id, 'tote-route');
assert.equal(card.tests.length, 26);
const modes = ['pickrun', 'packrun'];
const decode = n => n.t === 's' ? n.v : n.t === 'l' ? n.items.map(decode) :
  Object.fromEntries(n.entries.map(({key,value}) => [key, decode(value)]));
const pipes = Object.fromEntries(modes.map(id => {
  const bytes = pack.files.get('utilities/' + id + '.yaml');
  const app = decode(parseYaml(bytes.toString('utf8')));
  assert.equal(app.runtime, 'transform');
  assert.equal(app.id, id);
  assert.equal(app.chip, id);
  return [id, app.transform.pipe];
}));

function applyPipe(pipe, input) {
  let x = input;
  for (const step of pipe) {
    if (step === 'sort' && Array.isArray(x)) x.sort();
    else if (step.split && typeof x === 'string') x = x.split(step.split);
    else if (step.filter?.matches && Array.isArray(x)) {
      const pattern = new RegExp(step.filter.matches);
      x = x.filter(row => pattern.test(row));
    } else if (step.replace && typeof x === 'string') {
      const {from, to, flags = 'g'} = step.replace;
      x = x.replace(new RegExp(from, flags), to);
    } else throw new Error('Unsupported operation ' + JSON.stringify(step));
  }
  return Array.isArray(x) ? x.join('\n') : x;
}

// Different implementation: read fields individually, sort tuples and format.
function reference(id,input) {
  const stop='STOP | Check every row and the tab-separated Tote, Bin, SKU, Qty header.';
  if(/"|[^\S \r\n\t]|\r[^\n]/.test(input)) return stop;
  const lines=input.replaceAll('\r','').split(/[\n↵]/);
  if(lines.shift().split('\t').slice(0,4).join('\t').toLowerCase()!=='tote\tbin\tsku\tqty')return stop;
  const items=[];
  for(const line of lines){
    if(!line)continue;
    const [tote,bin,sku,qty]=line.split('\t');
    if(!qty || !/^T-\d\d$/.test(tote) || !/^[A-Z]-\d\d$/.test(bin) ||
       sku.length>24 || !/^[A-Z0-9]/.test(sku) || /[^A-Z0-9_-]/.test(sku) ||
       qty!==String(Number(qty)) || !Number.isInteger(+qty) || +qty<1 || +qty>9999) return stop;
    items.push([...(id==='pickrun'?[bin,tote]:[tote,bin]),sku+' x '+qty]);
  }
  if(!items.length)return 'STOP | No order lines.';
  items.sort((a,b)=>{
    for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]<b[i]?-1:1;
    return 0;
  });
  return items.map(a=>a.join(' | ')).join('\n');
}

export function testAll(){
  let count=0,blocked=0;
  for(const t of card.tests) {
    assert.equal(applyPipe(pipes[t.target],t.input),t.expect,t.name);
    assert.equal(reference(t.target,t.input),t.expect,t.name);
  }
  const header='Tote\tBin\tSKU\tQty\tNote';
  const good='T-01\tA-02\tINK_A\t2\tunprinted';
  const verify=x=>{
    for(const id of modes) {
      const expected=reference(id,x);
      const result=applyPipe(pipes[id],x);
      assert.equal(result,expected,JSON.stringify([id,x.slice(0,220)]));
      assert.ok(!result.includes('unprinted'));
      count++;
      if(result.startsWith('STOP'))blocked++;
    }
  };
  for(const x of ['',header,good,header+'\n'+good,header+'\n\n',header+'\r\n'+good+'\r\n',
    header+'\n'+good+'\n'+good,header+'\r'+good,header+'\n'+good+'\n'+header,
    header+'\n'+good+'~private',header+'\n'+good+'\u2028'+good,header+'\n'+good+'\t"bad"',
    header+'\n'+good+'\n bad',header+'\n'+good+'\n~'+good,header+'\n$&',
    header+'\n'+good+'\n'+good.replace('INK_A','A'.repeat(25)),
    header+'\n'+good.replace('INK_A','A'.repeat(24)),
    'Tote\tBin\tQty\tSKU\nT-03\tB-01\t1\t5',
    header+'\n'+good+'\n'+good.replace('INK_A','=x')])verify(x);
  for(const tote of ['T-12','T-01','X-01','T-000',''])
    for(const bin of ['A-01','Z-00','Z-1','b-02','A-01 '])
      for(const sku of ['A','B_8','SKU-9','-cat','B.3','@note','AA/1','X'.repeat(25)])
        for(const qty of ['1','8','9999','01','0','-1','1.2','1e2','10000','']){
          const row=[tote,bin,sku,qty,'unprinted','gift~'].join('\t');
          verify([header,good,row,good].join('\n'));
        }
  let seed=73501;
  const digit=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
  const pad=i=>String(i).padStart(2,'0');
  for(let batch=0;batch<500;batch++){
    const order=[header];
    for(let j=0,limit=1+digit(25);j<limit;j++){
      const row=['T-'+pad(digit(12)),String.fromCharCode(65+digit(6))+'-'+pad(digit(9)),
         ['PEN-7','INK_A','SET9','X4'][digit(4)],String(1+digit(40)),'unprinted '+digit(31)];
      order.push(row.join('\t'));
      if(digit(4)===0)order.push(order.at(-1));
    }
    verify(order.join(batch%2?'\n':'\r\n'));
    verify(order.join('↵'));
  }
  verify(header+'\n'+Array(1000).fill(good).join('\n'));
  return {declared:card.tests.length,comparisons:count,blocked,lists:count-blocked};
}

const sample = card.tests[0].input;
const table = input => input.split('\n').map(line =>
  line.split('\t').map((value, i) => value.padEnd([9, 9, 10, 7, 0][i])).join('').trimEnd()).join('\n');
const command = process.argv[2] || 'test';
if (command === 'input') {
  console.log(table(sample));
} else if (modes.includes(command)) {
  const input = process.argv[3] ? readFileSync(process.argv[3], 'utf8') : sample;
  console.log(applyPipe(pipes[command], input));
} else if (command === 'invalid') {
  const bad = sample.replace('\t3\tRush', '\t0\tRush');
  const out = applyPipe(pipes.pickrun, bad);
  assert.match(out, /^STOP /);
  assert.equal(out, reference('pickrun', bad));
  assert.equal(out, applyPipe(pipes.packrun, bad));
  console.log(table(bad) + '\n');
  console.log(out);
} else if (command === 'test') {
  const {declared,comparisons,blocked,lists} = testAll();
  console.log('Self-signature and file hashes   verified');
  console.log('Examples in the pack             ' + declared + '/' + declared + ' passed');
  console.log('Independent comparisons          ' + comparisons + '/' + comparisons + ' matched');
  console.log('Batch results                    ' + lists + ' lists, ' + blocked + ' stops');
} else {
  console.error('Usage: node tote-run.mjs input | pickrun [file.tsv] | packrun [file.tsv] | invalid | test');
  process.exitCode = 2;
}
