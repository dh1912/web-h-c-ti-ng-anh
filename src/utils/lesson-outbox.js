import general from '../data/course.json' with {type:'json'};
import it from '../data/it-course.json' with {type:'json'};
import {listQueuedLessons,acknowledgeLesson} from './offline-store.js';
import {submitLessonGrade} from './progress.js';
import {isRetryable} from './sync-journal.js';
export async function drainLessonQueue(account,{submit=submitLessonGrade,onVerified=()=>{},active=()=>true}={}){
 const records=await listQueuedLessons(account);
 let completed=0,blocked=0;
 for(const item of records){
  if(!active())break;
  try{
   const grade=await submit(account.email,item.unitId,item.answers,item.attemptId);
   if(!active())break;
   await onVerified(item,grade);
   if(!active())break;
   await acknowledgeLesson(account,item.attemptId);
   completed++;
  }catch(error){
   if(!active()||isRetryable(error)||error.status===401)break;
   blocked++;
  }
 }
 const pending=(await listQueuedLessons(account)).length;
 return {completed,pending,blocked};
}
export function applyVerifiedLesson(progress,item,grade){
 const score=Math.max(progress.unitScores[item.unitId]||0,grade.score);
 const xp=Math.max(progress.xp,grade.xp);
 const completed=score>=70;
 const unit=[...general.levels,...it.levels].flatMap(l=>l.units).find(u=>u.id===item.unitId);
 const words=(unit?.vocabulary||[]).map(w=>w[0]);
 if(xp===progress.xp&&score===progress.unitScores[item.unitId]&&(!completed||(progress.completedUnits.includes(item.unitId)&&words.every(w=>progress.learnedWords.includes(w)))))return progress;
 return {...progress,xp,learnedWords:completed?[...new Set([...progress.learnedWords,...(unit?.vocabulary||[]).map(w=>w[0])])]:progress.learnedWords,unitScores:{...progress.unitScores,[item.unitId]:score},completedUnits:completed?[...new Set([...progress.completedUnits,item.unitId])]:progress.completedUnits};
}
