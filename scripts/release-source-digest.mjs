import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
export function sourceDigest(root=process.cwd()){
 const files=[];
 const walk=dir=>{for(const e of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())walk(p);else if(/\.(jsx?|mjs|json|css)$/.test(e.name))files.push(p);}};
 for(const d of ['src','tests','server','api'])walk(d);
 files.push('package.json','package-lock.json','vite.config.mjs','playwright.react-coverage.config.mjs','playwright.sync.config.mjs','scripts/measure-react-coverage.mjs');
 const h=createHash('sha256');
 for(const p of files.sort((a,b)=>a.replaceAll('\\','/').localeCompare(b.replaceAll('\\','/')))){h.update(p.replaceAll('\\','/')+'\0');h.update(fs.readFileSync(path.join(root,p),'utf8').replaceAll('\r\n','\n')+'\0');}
 return h.digest('hex');
}
