import general from '../src/data/course.json' with {type:'json'};
import it from '../src/data/it-course.json' with {type:'json'};
export function canInspectCurriculum(email,configured=''){
 if(typeof email!=='string'||typeof configured!=='string')return false;
 const normalized=email.trim().toLowerCase();
 return normalized.includes('@')&&configured.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean).includes(normalized);
}
export function curriculumOverview(){
 const courses=[['general',general],['it',it]];
 const units=courses.flatMap(([track,course])=>course.levels.flatMap(level=>level.units.map(unit=>({track,band:level.id,id:unit.id,title:unit.title,vocabulary:unit.vocabulary.length,exercises:unit.exercises.length,phraseExamples:unit.vocabulary.filter(w=>!/[.!?]$/.test(w[3].trim())).length}))));
 const unique=new Set(courses.flatMap(([,c])=>c.levels.flatMap(l=>l.units.flatMap(u=>u.vocabulary.map(w=>w[0].normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' '))))));
 return {units,distinct:unique.size,entries:units.reduce((n,u)=>n+u.vocabulary,0),exercises:units.reduce((n,u)=>n+u.exercises,0)};
}
