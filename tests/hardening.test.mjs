import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {initialProgress} from '../src/utils/progress.js';
import {readCurrentProgress,persistCurrentProgress,migrateLegacyProgress,listOfflineRecords,readSnapshot,listQueuedActivities} from '../src/utils/offline-store.js';
import {loadStoredProgress,saveStoredProgress} from '../src/utils/progress-store.js';
import {persistPendingDurably,readDurablePending,clearDurablePending} from '../src/utils/sync-journal.js';
import {submitOrQueueActivity,drainActivityQueue,applyVerifiedActivity} from '../src/utils/activity-outbox.js';
import {matchesAnswer} from '../src/utils/answer-matching.js';
import {currentStreak,learningStatistics} from '../src/utils/learning-stats.js';
import {createExamQuestions,publicExam,scoreExam} from '../server/exam-bank.js';
const progress={...initialProgress,studyMinutes:12};
const account={email:'idb-primary@example.test'};
test('legacy progress migrates once and IndexedDB works without localStorage',async()=>{
 const key='lingua-progress-v1:idb-primary%40example.test',map=new Map([[key,JSON.stringify(progress)]]);
 const source={get length(){return map.size;},key:i=>[...map.keys()][i],getItem:k=>map.get(k),setItem(){throw Error('read only');}};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:source});
 await migrateLegacyProgress(account);
 assert.deepEqual(await readCurrentProgress(account),progress);
 map.set(key,JSON.stringify({...progress,xp:999}));
 await migrateLegacyProgress(account);
 assert.equal((await loadStoredProgress(account)).xp,0);
 Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('disabled');}});
 const next={...progress,xp:75};
 await saveStoredProgress(next,account,{pending:true,revision:2});
 assert.deepEqual(await loadStoredProgress(account),next);
 assert.equal((await readDurablePending(account)).revision,2);
 assert.equal((await loadStoredProgress({email:'different@example.test'})).xp,0);
 assert.ok((await listOfflineRecords(account)).some(r=>r.kind==='archive'&&r.raw));
 assert.equal((await persistPendingDurably(account,2,next)).durable,true);
 assert.equal(await clearDurablePending(account,progress),false);
 assert.equal(await clearDurablePending(account,next),true);
 assert.equal(await readSnapshot(account),null);
 delete globalThis.localStorage;
});
test('guest IndexedDB state retains divergent archive',async()=>{
 await persistCurrentProgress(null,progress,{writer:'a'});
 await persistCurrentProgress(null,{...progress,xp:25},{writer:'b',archive:true});
 assert.equal((await readCurrentProgress(null)).xp,25);
 assert.ok((await listOfflineRecords(null)).some(r=>r.kind==='archive'&&r.progress.xp===0));
 await assert.rejects(()=>persistCurrentProgress(null,{...progress,xp:-1}));
});
test('offline activities persist and replay with stable IDs',async()=>{
 const owner={email:'activity-qa@example.test'};
 const answers=Array.from({length:20},(_,id)=>({id,choice:0}));
 const result=await submitOrQueueActivity(owner.email,'placement-grade',{answers},{submit:async()=>{throw new Error('network');}});
 const recall=await submitOrQueueActivity(owner.email,'review-recall',{word:'hello',answer:'hello'},{submit:async()=>{throw Object.assign(new Error('outage'),{status:503});}});
 assert.ok(result.queued&&recall.queued);
 assert.equal((await listQueuedActivities(owner)).length,2);
 assert.equal((await listQueuedActivities({email:'other@example.test'})).length,0);
 const failed=await drainActivityQueue(owner,{submit:async()=>{throw Error('offline');}});assert.equal(failed.pending,2);
 let state=initialProgress;const date=new Date(2026,11,11,12);
 const drained=await drainActivityQueue(owner,{submit:async(email,action,payload)=>{assert.equal(email,owner.email);if(action==='placement-grade'){assert.equal(payload.eventId,result.eventId);return {level:'B1',score:14,total:20,xp:20};}assert.equal(payload.eventId,recall.eventId);return {correct:true,xp:25};},onVerified:(item,grade)=>{state=applyVerifiedActivity(state,item,grade,date);}});
 assert.equal(drained.pending,0);assert.equal(drained.completed,2);assert.equal(state.xp,25);assert.equal(state.placementLevel,'B1');assert.equal(state.reviews.hello.lastReviewed,'2026-12-11');
 assert.equal(applyVerifiedActivity(state,{action:'placement-grade',eventId:result.eventId},{level:'B1',score:14,total:20,xp:25},date).scores.length,1);
 assert.equal((await submitOrQueueActivity(owner.email,'review-recall',{word:'hello',answer:'hello'},{submit:async()=>({correct:true,xp:25})})).xp,25);
});
test('accepted alternative answers and streak gaps',()=>{
 const exercise={answer:'She usually drinks coffee',acceptedAnswers:['Usually she drinks coffee']};
 assert.ok(matchesAnswer(' Usually she drinks coffee. ',exercise));assert.ok(!matchesAnswer('She drinks tea',exercise));
 const p={...initialProgress,streak:999,studyDays:['2026-12-09','2026-12-10'],lastStudyDate:'2026-12-10',unitScores:{'A1-U1':80,'A1-U2':100},completedUnits:['A1-U1'],dailyMinutes:{'2026-12-11':10}};
 assert.equal(currentStreak(p,new Date(2026,11,11,12)),2);
 assert.equal(currentStreak(p,new Date(2026,11,12,12)),0);
 assert.equal(learningStatistics(p,new Date(2026,11,11,12)).averageScore,90);
});
test('assessment public payload contains no answer field',()=>{
 const q=createExamQuestions();assert.equal(q.length,12);assert.equal(new Set(q.map(x=>x.level)).size,6);
 assert.ok(publicExam(q).every(x=>Object.keys(x).sort().join(',')==='id,options,prompt'));
 assert.equal(scoreExam(q,q.map(x=>x.answer)),100);assert.equal(scoreExam(q,[]),null);assert.equal(scoreExam(q,Array(12).fill(9)),null);
});

test('outbox does not acknowledge after local persistence failure or account deactivation',async()=>{
 const owner={email:'durable-outbox@example.test'};
 await submitOrQueueActivity(owner.email,'review-recall',{word:'hello',answer:'hello'},{submit:async()=>{throw Error('offline');}});
 const submit=async()=>({correct:true,xp:5});
 const failed=await drainActivityQueue(owner,{submit,onVerified:async()=>{throw Error('storage failed');}});
 assert.equal(failed.pending,1);assert.equal(failed.completed,0);
 let active=true;const stopped=await drainActivityQueue(owner,{submit,active:()=>active,onVerified:async()=>{active=false;}});
 assert.equal(stopped.pending,1);assert.equal(stopped.completed,0);
 const success=await drainActivityQueue(owner,{submit,onVerified:async()=>{}});
 assert.equal(success.pending,0);assert.equal(success.completed,1);
});

test('deferred activity remains durable until the consumer acknowledges it',async()=>{
 const account={email:'deferred-activity@example.test'};
 const result=await submitOrQueueActivity(account.email,'review-recall',{word:'hello',answer:'hello'},{deferAck:true,submit:async()=>({correct:true,xp:5})});
 assert.equal(result.stored,true);assert.equal((await listQueuedActivities(account))[0].eventId,result.eventId);
 const {acknowledgeActivity}=await import('../src/utils/offline-store.js');await acknowledgeActivity(account,result.eventId);
 assert.equal((await listQueuedActivities(account)).length,0);
});
test('replayed confirmed lesson restores missing learned words even when canonical scores already match',async()=>{
 const {applyVerifiedLesson}=await import('../src/utils/lesson-outbox.js');
 const p={...initialProgress,xp:75,unitScores:{'A1-U1':100},completedUnits:['A1-U1']};
 const result=applyVerifiedLesson(p,{unitId:'A1-U1'},{score:100,xp:75});
 assert.ok(result.learnedWords.length>=10);assert.equal(result.xp,75);assert.equal(applyVerifiedLesson(result,{unitId:'A1-U1'},{score:100,xp:75}),result);
});
