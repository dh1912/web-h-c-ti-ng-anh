import {readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const files=await readdir('dist/assets');
let scanned=0;
for(const name of files.filter(n=>n.endsWith('.js'))){
 const source=await readFile(join('dist/assets',name),'utf8');
 assert.ok(!source.includes('Rarely ___ such a clear explanation.'),'Server-only bank found in client bundle');
 assert.ok(!source.includes('The conclusion is valid only ___ the assumptions hold.'),'Server-only bank found in client bundle');
 scanned++;
}
assert.ok(scanned>0);
console.log('PASS: dedicated exam bank is absent from '+scanned+' built client JS assets');
