import fs from 'node:fs';
import {sourceDigest} from './release-source-digest.mjs';
const files=['src/data/course.json','src/data/it-course.json'];
const units=files.flatMap(p=>JSON.parse(fs.readFileSync(p,'utf8')).levels.flatMap(l=>l.units));
const count={units:units.length,vocabulary:units.reduce((n,u)=>n+u.vocabulary.length,0),gradedExercises:units.reduce((n,u)=>n+u.exercises.length,0)};
const distinct=new Set(units.flatMap(u=>u.vocabulary.map(w=>w[0].normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ')))).size;
let coverage=null;
try{const report=JSON.parse(fs.readFileSync('.react-coverage/summary.json','utf8'));if(report.sourceDigest===sourceDigest()&&Number.isFinite(report.summary?.lines?.pct))coverage=report.summary.lines.pct;}catch{/* No matching report; not verified */}
const curriculumOnly=process.argv.includes('--curriculum-only');
const gates=[
 {gate:'Units',actual:count.units,target:120,pass:count.units>=120},
 {gate:'Vocabulary entries',actual:count.vocabulary,target:2400,pass:count.vocabulary>=2400},
 {gate:'Distinct vocabulary headwords',actual:distinct,target:2400,pass:distinct>=2400},
 {gate:'Graded exercises',actual:count.gradedExercises,target:1800,pass:count.gradedExercises>=1800},
 ...(curriculumOnly?[]:[{gate:'React JSX line coverage',actual:coverage,target:90,pass:coverage!==null&&coverage>=90}])
];
console.log(JSON.stringify({scope:curriculumOnly?'Curriculum count gates only; not full production acceptance':'Measured curriculum and React coverage targets only; not full production acceptance',gates},null,2));
if(gates.some(g=>!g.pass))process.exitCode=1;
