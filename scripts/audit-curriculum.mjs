import fs from 'node:fs';
import {normalizeAnswer,matchesAnswer} from '../src/utils/answer-matching.js';
import {gradeLesson} from '../server/lesson-scoring.js';
const units=['course.json','it-course.json'].flatMap(name=>JSON.parse(fs.readFileSync('src/data/'+name,'utf8')).levels.flatMap(l=>l.units.map(u=>({...u,band:l.id}))));
const hard=[],review=[],terms=new Set(),skills={},byBand={};
for(const u of units){
 const seen=new Set(),key=u.id.replace(/-U\d+$/,'');
 const stats=byBand[key]??={units:0,entries:0,exercises:0};
 stats.units++;stats.entries+=u.vocabulary.length;stats.exercises+=u.exercises.length;
 for(const [word,ipa,meaning,example] of u.vocabulary){
  const term=word.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');
  if(seen.has(term))review.push({unit:u.id,term,issue:'Repeated headword in unit'});
  seen.add(term);terms.add(term);
  if(!word||!meaning||!example||!ipa)hard.push({unit:u.id,term,issue:'Missing vocabulary field'});
  if(!example.toLowerCase().includes(term))review.push({unit:u.id,term,issue:'Example uses an inflection or lacks the headword'});
  if(!/[.!?]$/.test(example.trim()))review.push({unit:u.id,term,issue:'Phrase rather than complete sentence'});
 }
 const prompts=new Set();
 for(const [index,e] of u.exercises.entries()){
  const skill=e.skill||(e.type==='listening'?'listening':e.type==='order'?'writing':index===2&&e.type==='choice'?'vocabulary':'grammar');
  skills[skill]=(skills[skill]||0)+1;
  if(!e.prompt||!matchesAnswer(e.answer,e))hard.push({unit:u.id,index,issue:'Invalid canonical answer'});
  if(e.type==='choice'&&(!e.options?.includes(e.answer)||new Set(e.options.map(normalizeAnswer)).size!==e.options.length))hard.push({unit:u.id,index,issue:'Ambiguous duplicate choices'});
  const prompt=normalizeAnswer(e.prompt);if(prompts.has(prompt))review.push({unit:u.id,index,issue:'Repeated prompt; inspect context'});prompts.add(prompt);
 }
 if(gradeLesson(u.id,u.exercises.map(e=>e.answer))?.score!==100)hard.push({unit:u.id,issue:'Canonical grading failed'});
}
const report={scope:'Automated structural audit; not human language/CEFR certification',units:units.length,distinctHeadwords:terms.size,skills,byBand,errors:hard,reviewFlags:review};
fs.mkdirSync('.curriculum-audit',{recursive:true});fs.writeFileSync('.curriculum-audit/report.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({units:report.units,distinctHeadwords:terms.size,skills,errors:hard,reviewFlags:review.length},null,2));
if(hard.length||units.length!==120||terms.size<2400)process.exitCode=1;
