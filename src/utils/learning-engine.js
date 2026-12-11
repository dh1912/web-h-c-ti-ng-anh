export const bands=['A1','A2','B1','B2','C1','C2'];
// Keep server's existing balanced placement contract: 20 unique questions, >=3 per band.
// Adapt next question difficulty using previous response, without changing the scoring contract.
export function adaptiveNext(pool,used,previous,correct){
 const available=pool.filter(q=>!used.includes(q[5]));
 if(!available.length)return null;
 const at=previous?bands.indexOf(previous[4]):2;
 const target=Math.max(0,Math.min(5,at+(previous?(correct?1:-1):0)));
 return available.reduce((best,q)=>Math.abs(bands.indexOf(q[4])-target)<Math.abs(bands.indexOf(best[4])-target)?q:best);
}
export function recordPractice(progress,unitId,index,correct,at=new Date().toISOString()){
 const key=unitId+':'+index,old=progress.practiceResults?.[key];
 return {...progress,practiceResults:{...progress.practiceResults,[key]:{correct:Boolean(correct),at,mistakes:Math.min(10000,(old?.mistakes||0)+(correct?0:1))}}};
}
export function mergePractice(a={},b={}){
 const out={...b};for(const [key,entry] of Object.entries(a)){const old=out[key];if(!old||entry.at>old.at)out[key]=entry;else if(entry.at===old.at&&!entry.correct)out[key]=entry;}
 return out;
}
export function practiceSummary(progress,levels){
 const skills={grammar:{total:0,correct:0},vocabulary:{total:0,correct:0},writing:{total:0,correct:0},listening:{total:0,correct:0}};
 const mistakes=[];
 for(const level of levels)for(const unit of level.units)unit.exercises.forEach((exercise,index)=>{
  const key=unit.id+':'+index,result=progress.practiceResults?.[key];if(!result)return;
  const skill=exercise.type==='listening'?'listening':exercise.type==='order'?'writing':exercise.type==='choice'&&index===2?'vocabulary':'grammar';
  skills[skill].total++;skills[skill].correct+=Number(result.correct);
  if(!result.correct)mistakes.push({key,unit,index,exercise,mistakes:result.mistakes});
 });
 return {skills,mistakes:mistakes.sort((a,b)=>b.mistakes-a.mistakes)};
}
export function capstoneQuestions(level){
 return level.units.flatMap(unit=>unit.exercises.filter(e=>e.type!=='listening').map(exercise=>({unit,exercise})));
}
export function nextRecommendation(progress,levels){
 const level=levels.find(l=>l.id===progress.level)||levels[0];
 const available=level.units.filter((u,i)=>i===0||(progress.unitScores[level.units[i-1].id]||0)>=70);
 const unit=available.find(u=>!progress.completedUnits.includes(u.id))||available.reduce((a,b)=>(progress.unitScores[a.id]||0)<=(progress.unitScores[b.id]||0)?a:b);
 return {level,unit};
}
