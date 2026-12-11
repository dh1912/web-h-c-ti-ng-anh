import general from '../src/data/course.json' with { type: 'json' };
import it from '../src/data/it-course.json' with { type: 'json' };

const units = new Map();
for (const level of [...general.levels, ...it.levels]) {
  for (let i=0;i<level.units.length;i++) units.set(level.units[i].id,{unit:level.units[i], prerequisite:level.units[i-1]?.id});
}
export const normalizeAnswer = value => value.toLowerCase().trim().replace(/[.!?]/g,'').replace(/\s+/g,' ');
export function gradeLesson(unitId, answers) {
  const entry = units.get(unitId);
  if (!entry || !Array.isArray(answers) || answers.length!==entry.unit.exercises.length ||
    !answers.every(a=>typeof a==='string' && a.trim().length>0 && a.length<=2000)) return null;
  const results=answers.map((a,i)=>normalizeAnswer(a)===normalizeAnswer(entry.unit.exercises[i].answer));
  const correctCount=results.filter(Boolean).length;
  return { score:Math.round(correctCount/answers.length*100), correctCount,results, prerequisite:entry.prerequisite };
}
export function mergeVerifiedScores(progress, rows) {
  const unitScores={...(progress?.unitScores||{})};
  const completed=new Set(progress?.completedUnits||[]);
  for(const row of rows){
    const score=Number(row.score);
    unitScores[row.unit_id]=Math.max(unitScores[row.unit_id]||0,score);
    if(score>=70) completed.add(row.unit_id);
  }
  return {unitScores,completedUnits:[...completed]};
}
export function acceptsScoreClaims(progress, verified) {
  return Object.entries(progress.unitScores).every(([unit,score])=>score<=(verified.unitScores[unit]||0)) &&
    progress.completedUnits.every(unit=>verified.completedUnits.includes(unit));
}
