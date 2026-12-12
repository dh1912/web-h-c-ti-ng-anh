import {mostInformative} from './placement-irt.js';
import {vocabularyBank} from './vocabulary-practice.js';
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
 const skills={grammar:{total:0,correct:0},vocabulary:{total:0,correct:0},writing:{total:0,correct:0},reading:{total:0,correct:0},listening:{total:0,correct:0}};
 const mistakes=[];
 for(const level of levels)for(const unit of level.units)unit.exercises.forEach((exercise,index)=>{
  const key=unit.id+':'+index,result=progress.practiceResults?.[key];if(!result)return;
  const skill=Object.hasOwn(skills,exercise.skill)?exercise.skill:exercise.type==='listening'?'listening':exercise.type==='order'?'writing':exercise.type==='choice'&&index===2?'vocabulary':'grammar';
  skills[skill].total++;skills[skill].correct+=Number(result.correct);
  if(!result.correct)mistakes.push({key,unit,index,exercise,mistakes:result.mistakes});
 });
 if(Object.keys(progress.vocabularyPractice||{}).length)for(const level of levels)for(const item of vocabularyBank(level)){const result=progress.vocabularyPractice?.[item.id];if(result){skills.vocabulary.total++;skills.vocabulary.correct+=Number(result.correct);}}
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

// Prefer exact review timestamps; legacy dates remain valid. On ties retain remote.
export function mergeReviewSchedules(local={},remote={}){
 const merged={...remote};
 for(const [word,review] of Object.entries(local)){
  const old=merged[word];
  if(!old||review.lastReviewed>old.lastReviewed||(review.lastReviewed===old.lastReviewed&&review.fsrsCard?.last_review&&review.fsrsCard.last_review>(old.fsrsCard?.last_review||'')))merged[word]=review;
 }
 return merged;
}
export function dueVocabulary(words,progress,today){
 const learned=new Set(progress.learnedWords||[]);
 return words.filter(w=>learned.has(w.word)&&(!progress.reviews[w.word]||progress.reviews[w.word].due<=today))
 .sort((a,b)=>(progress.reviews[a.word]?.due||'').localeCompare(progress.reviews[b.word]?.due||'')||(progress.reviews[b.word]?.fsrsCard?.difficulty||0)-(progress.reviews[a.word]?.fsrsCard?.difficulty||0));
}

// Select from the full bank at each step. Reserve enough slots for three questions per band.
export function nextPlacementQuestion(pool,answered,previousCorrect,total=20,history){
 const unused=pool.filter(q=>!answered.some(a=>a[5]===q[5]));
 const counts=Object.fromEntries(bands.map(b=>[b,answered.filter(q=>q[4]===b).length]));
 const remaining=total-answered.length;
 const deficit=bands.reduce((sum,b)=>sum+Math.max(0,3-counts[b]),0);
 if(remaining<=0)return null;
 const candidates=remaining<=deficit?unused.filter(q=>counts[q[4]]<3):unused;
 return Array.isArray(history)&&history.length===answered.length&&answered.length>0?mostInformative(candidates,answered,history):adaptiveNext(candidates,[],answered.at(-1),previousCorrect);
}
