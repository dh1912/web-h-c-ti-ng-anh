import fs from 'node:fs';
import assert from 'node:assert/strict';
import {dictionary} from 'cmu-pronouncing-dictionary';
import {ipa} from './cmu-ipa.mjs';
const paths=['src/data/course.json','src/data/it-course.json'];
const courses=paths.map(p=>JSON.parse(fs.readFileSync(p,'utf8')));
const units=courses.flatMap(c=>c.levels.flatMap(l=>l.units)),byId=new Map(units.map(u=>[u.id,u]));
const baseLength=u=>u.id.endsWith('-U10')?41:/-U[89]$/.test(u.id)?42:u.id.endsWith('-U3')?5:/-U[67]$/.test(u.id)?15:10;
const key=w=>w.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');
const originalRows=new Map(units.map(u=>[u.id,u.vocabulary.slice(0,baseLength(u))]));
assert.equal([...originalRows.values()].flat().length,2400);
const seen=new Set([...originalRows.values()].flat().map(w=>key(w[0]))),baseDistinct=seen.size;
const excluded=new Set(['organiser','favourable','rigour','uploading','downloading','prefetching','appendices','superseded','adopted','rejected','deferred','dissenting','locked','expired','resolved','reopened','blocked','tracked','untracked','tabbing','pinning','partitioned','alternatives','screenrecording','signin','signup','followup','credentialing','prefetching','collection','steps','read','lead','deliberate','digest','where','period','close','fine','redirect','project','present','produce','contract','conduct','refuse','conflict','rebel','object','subject','invalid','entrance','minute','archive','attribute']);
const sourceFiles=['general-a','general-b','general-c','it-a','it-b','it-c','extra'];
const supplemental=new Map(),missing=[],duplicates=[],excludedRows=[],bad=[];
for(const name of sourceFiles){
 const source=JSON.parse(fs.readFileSync('scripts/curriculum-v16-'+name+'.json','utf8'));
 for(const [id,rows] of Object.entries(source)){
  const u=byId.get(id);assert.ok(u&&Number(id.split('U').at(-1))<=7,id);
  for(const line of rows.split('\n')){
   const [word,meaning,example]=line.split('|');const term=key(word);
   if(seen.has(term)){duplicates.push(word);continue;}
   if(excluded.has(term)){excludedRows.push(word);continue;}
   if(!dictionary[term]){missing.push(word);continue;}
   const contains=example?.toLowerCase().includes(term);
   if(!meaning||!contains||!/[.!?]$/.test(example)){bad.push(word);continue;}
   const row=[word,ipa(term),meaning,example];seen.add(term);const list=supplemental.get(id)||[];list.push(row);supplemental.set(id,list);
  }
 }
}
const added=[...supplemental.values()].flat().length;
assert.ok(seen.size>=2400,'Distinct vocabulary target unmet: '+seen.size);
for(const u of units){
 const base=originalRows.get(u.id),extra=supplemental.get(u.id)||[];
 const desired=[...base,...extra];
 if(u.vocabulary.length!==base.length)assert.deepEqual(u.vocabulary,desired,'Refusing to overwrite changed vocabulary '+u.id);
 u.vocabulary=desired;
 if(extra.length)u.supplementPronunciation='General American (CMU-derived)';
}
for(let i=0;i<paths.length;i++)fs.writeFileSync(paths[i],JSON.stringify(courses[i],null,2)+'\n');
const report={baseEntries:2400,baseDistinct,added,entries:2400+added,distinct:seen.size,unitsWithSupplement:supplemental.size,missingPronunciation:missing,duplicateCandidates:duplicates.length,excludedCandidates:excludedRows.length,invalidContext:bad};
fs.writeFileSync('scripts/curriculum-v16-report.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({baseDistinct,added,entries:report.entries,distinct:report.distinct,unitsWithSupplement:report.unitsWithSupplement,missing:missing.length,excluded:excludedRows.length,bad},null,2));
