import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {scheduleReview} from '../src/utils/fsrs-review.js';
import {adaptiveNext,recordPractice,mergePractice,practiceSummary,capstoneQuestions,nextRecommendation,mergeReviewSchedules,dueVocabulary,nextPlacementQuestion} from '../src/utils/learning-engine.js';
import {initialProgress} from '../src/utils/progress.js';
import {validProgress} from '../src/utils/progress-validation.js';
import {readDevicePreferences,writeDevicePreference} from '../src/utils/offline-store.js';
import general from '../src/data/course.json' with {type:'json'};
import it from '../src/data/it-course.json' with {type:'json'};
import {gradeLesson} from '../server/lesson-scoring.js';
test('FSRS preserves legacy schedule until reviewed; serializable card and repeat',()=>{
 const legacy={interval:10,repetitions:3,due:'2026-12-12',lastReviewed:'2026-12-02'};
 const now=new Date(2026,11,12,12),first=scheduleReview(legacy,3,now);
 assert.equal(legacy.due,'2026-12-12');assert.equal(first.repetitions,4);assert.ok(first.fsrsCard.stability>0);
 const next=scheduleReview(JSON.parse(JSON.stringify(first)),1,new Date(first.fsrsCard.due));
 assert.ok(next.fsrsCard.lapses>0);assert.ok(next.interval>=1);
 for(const rating of [2,4])assert.ok(scheduleReview({},rating,now).interval>=1);
 assert.ok(validProgress({...initialProgress,reviews:{hello:next}}));
 assert.equal(validProgress({...initialProgress,reviews:{hello:{...next,fsrsCard:{difficulty:999}}}}),false);
});
test('adaptive next adjusts difficulty and never repeats IDs',()=>{
 const pool=['A1','A2','B1','B2','C1','C2'].map((b,i)=>['q',[],0,'',b,i]);
 assert.equal(adaptiveNext(pool,[],null,false)[4],'B1');
 assert.equal(adaptiveNext(pool,[2],pool[2],true)[4],'B2');
 assert.equal(adaptiveNext(pool,[2],pool[2],false)[4],'A2');
 assert.equal(adaptiveNext(pool,[0,1,2,3,4,5],pool[5],true),null);
});
test('practice results merge and correct mistakes without altering verified XP',()=>{
 const u=general.levels[0].units[0],at='2026-12-11T01:00:00.000Z',later='2026-12-11T02:00:00.000Z';
 let p=recordPractice(initialProgress,u.id,0,false,at);
 p=recordPractice(p,u.id,2,true,at);p=recordPractice(p,u.id,3,true,at);p=recordPractice(p,u.id,4,false,at);
 assert.equal(practiceSummary(p,general.levels).mistakes.length,2);
 assert.equal(practiceSummary(p,general.levels).skills.listening.total,1);
 const fixed=recordPractice(p,u.id,0,true,later);
 assert.equal(practiceSummary(fixed,general.levels).mistakes.length,1);
 assert.equal(fixed.xp,0);assert.ok(validProgress(fixed));
 assert.equal(mergePractice(p.practiceResults,fixed.practiceResults)[u.id+':0'].correct,true);
 assert.equal(mergePractice(p.practiceResults,{...fixed.practiceResults,[u.id+':0']:{correct:true,at,mistakes:0}})[u.id+':0'].correct,false);
 assert.equal(nextRecommendation(initialProgress,general.levels).unit.id,'A1-U1');
 assert.equal(nextRecommendation({...initialProgress,completedUnits:[u.id],unitScores:{[u.id]:100}},general.levels).unit.id,'A1-U2');
 const all={...initialProgress,completedUnits:general.levels[0].units.map(u=>u.id),unitScores:{'A1-U1':100,'A1-U2':70,'A1-U3':90,'A1-U4':95,'A1-U5':95,'A1-U6':90,'A1-U7':95,'A1-U8':95,'A1-U9':95,'A1-U10':95}};
 assert.equal(nextRecommendation(all,general.levels).unit.id,'A1-U2');
 assert.equal(capstoneQuestions(general.levels[0]).length,136);
});
test('all catalog units grade correctly and respect each unit exercise count',()=>{
 for(const level of [...general.levels,...it.levels])for(const u of level.units){
 const result=gradeLesson(u.id,u.exercises.map(e=>e.answer));assert.equal(result.score,100);assert.equal(result.correctCount,u.exercises.length);
 }
});
test('device preferences migrate once and write without legacy storage',async()=>{
 const old={getItem:k=>({'lingua-theme':'dark','lingua-text-scale':'larger','lingua-install-recorded':'true'})[k]};
 assert.deepEqual(await readDevicePreferences(old),{theme:'dark',textScale:'larger',installRecorded:true});
 await writeDevicePreference('theme','light');await writeDevicePreference('textScale','normal');
 assert.deepEqual(await readDevicePreferences(old),{theme:'light',textScale:'normal',installRecorded:true});
 await assert.rejects(()=>writeDevicePreference('invalid','x'));
});

test('same-day review conflicts use exact FSRS timestamps and due queue prioritizes overdue items',()=>{const early=scheduleReview({},3,new Date('2026-12-11T08:00:00Z'));const late=scheduleReview({},4,new Date('2026-12-11T09:00:00Z'));assert.deepEqual(mergeReviewSchedules({word:late},{word:early}).word,late);assert.deepEqual(mergeReviewSchedules({word:early},{word:late}).word,late);const p={learnedWords:['a','b','c'],reviews:{a:{due:'2026-12-10'},b:{due:'2026-12-09'},c:{due:'2026-12-13'}}};assert.deepEqual(dueVocabulary([{word:'a'},{word:'b'},{word:'c'},{word:'unknown'}],p,'2026-12-11').map(w=>w.word),['b','a']);});

import {questionBank} from '../src/data/placement-bank.js';
import {gradePlacement} from '../server/activity-awards.js';
test('adaptive full-bank selection respects balanced server contract for varied outcomes',()=>{const pool=questionBank.map((q,i)=>[q.prompt,q.options,q.answer,q.hint,q.level,i]);for(const strategy of [()=>true,()=>false,i=>i%2===0]){const selected=[],answers=[];for(let i=0;i<20;i++){const next=nextPlacementQuestion(pool,selected,i>0&&strategy(i-1));assert.ok(next);selected.push(next);answers.push({id:next[5],choice:strategy(i)?next[2]:(next[2]+1)%next[1].length});}assert.equal(new Set(selected.map(q=>q[5])).size,20);assert.ok(gradePlacement(answers));assert.equal(nextPlacementQuestion(pool,selected,true),null);}});

import {trackStatistics} from '../src/utils/learning-stats.js';
test('study track statistics and recommendations are independent',()=>{const p={...initialProgress,learningTrack:'it',completedUnits:['A1-U1','IT-A1-U1'],unitScores:{'A1-U1':100,'IT-A1-U1':80}};assert.ok(validProgress(p));assert.equal(validProgress({...p,learningTrack:'other'}),false);assert.deepEqual(trackStatistics(p,it.levels),{finished:1,total:60,average:80});assert.deepEqual(trackStatistics(p,general.levels),{finished:1,total:60,average:100});assert.equal(nextRecommendation(p,it.levels).unit.id,'IT-A1-U2');assert.equal(trackStatistics(initialProgress,it.levels).average,null);});
