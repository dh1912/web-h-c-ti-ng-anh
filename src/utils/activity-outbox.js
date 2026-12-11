import {queueActivity,listQueuedActivities,acknowledgeActivity} from './offline-store.js';
import {submitLearningActivity,addStudy,dayKey,reviewInterval} from './progress.js';
import {isRetryable} from './sync-journal.js';
export async function submitOrQueueActivity(email,action,payload,{submit=submitLearningActivity}={}){
 const account={email},eventId=globalThis.crypto.randomUUID();
 let stored=false;
 try{await queueActivity(account,{eventId,action,payload});stored=true;}catch{/* Direct online submission remains possible. */}
 try{
  const result=await submit(email,action,{...payload,eventId});
  if(stored)await acknowledgeActivity(account,eventId).catch(()=>{});
  return result;
 }catch(error){
  if(stored&&(isRetryable(error)||error.status===401))return {queued:true,eventId};
  if(stored)await acknowledgeActivity(account,eventId).catch(()=>{});
  throw error;
 }
}
export async function drainActivityQueue(account,{submit=submitLearningActivity,onVerified=()=>{},active=()=>true}={}){
 let completed=0,blocked=0;
 for(const item of await listQueuedActivities(account)){
  if(!active())break;
  try{
   const result=await submit(account.email,item.action,{...item.payload,eventId:item.eventId});
   if(!active())break;
   await onVerified(item,result);
   await acknowledgeActivity(account,item.eventId);completed++;
  }catch(error){if(!active()||isRetryable(error)||error.status===401)break;blocked++;}
 }
 return {completed,blocked,pending:(await listQueuedActivities(account)).length};
}
export function applyVerifiedActivity(progress,item,result,date=new Date()){
 const next={...progress,xp:Math.max(progress.xp,result.xp||0)};
 if(item.action==='placement-grade'){
  if(progress.scores.some(s=>s.eventId===item.eventId))return next;
  return {...addStudy(next,0,date),level:result.level,placementLevel:result.level,placementCompleted:true,scores:[...next.scores,{eventId:item.eventId,date:date.toLocaleDateString('vi-VN'),score:Math.round(result.score/result.total*100)}]};
 }
 if(!result.correct)return next;
 const word=item.payload.word,today=dayKey(date),old=next.reviews[word];
 if(old?.lastReviewed===today)return next;
 const schedule=reviewInterval(4,old?.interval||0,old?.repetitions||0),due=new Date(date);due.setDate(due.getDate()+schedule.interval);
 return {...addStudy(next,0,date),learnedWords:[...new Set([...next.learnedWords,word])],reviews:{...next.reviews,[word]:{...schedule,due:dayKey(due),lastReviewed:today}}};
}
