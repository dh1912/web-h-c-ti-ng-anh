import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
async function walk(dir, prefix='') {
  const out=[];
  for(const entry of await readdir(dir,{withFileTypes:true})){
    const file=prefix+entry.name;
    if(entry.isDirectory()) out.push(...await walk(join(dir,entry.name),file+'/'));
    else if(file!=='sw.js'&&!file.endsWith('.map'))out.push('/'+file);
  }
  return out;
}
const dist=process.argv[2]||'dist';
const assets=(await walk(dist)).sort();
const hash=createHash('sha256');
for(const file of assets) hash.update(file).update(await readFile(dist+file));
hash.update(await readFile('public/sw.js'));
const version=hash.digest('hex').slice(0,12);
let sw=await readFile('public/sw.js','utf8');
sw=sw.replace(/const CACHE = '[^']+';/,`const CACHE = 'lingua-shell-${version}';`);
sw=sw.replace(/const APP_SHELL = \[[^\n]+\];/,`const APP_SHELL = ${JSON.stringify(['/',...assets])};`);
await writeFile(join(dist,'sw.js'),sw);
console.log('PWA precache: '+assets.length+' assets, version '+version);
