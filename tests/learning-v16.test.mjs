import test from 'node:test';
import assert from 'node:assert/strict';
import {scheduleReview,mergeRetention} from '../src/utils/fsrs-review.js';
import {dailyLearningPlan} from '../src/utils/daily-plan.js';
import {provisionalAbility,mostInformative} from '../src/utils/placement-irt.js';
import {nextPlacementQuestion,recordPractice} from '../src/utils/learning-engine.js';
import {retrieveCurriculum,curriculumPrompt} from '../server/curriculum-retrieval.js';
import {validProgress} from '../src/utils/progress-validation.js';
import {initialProgress} from '../src/utils/progress.js';
import general from '../src/data/course.json' with {type:'json'};
import {questionBank} from '../src/data/placement-bank.js';
import {gradePlacement} from '../server/activity-awards.js';
test('retention preference changes future intervals without mutating previous cards',()=>{
 const now=new Date('2026-12-01T12:00:00Z'),old=scheduleReview({},3,now),snapshot=JSON.stringify(old);
 const then=new Date('2026-12-15T12:00:00Z');
 const a=scheduleReview(old,3,then,85),b=scheduleReview(old,3,then,95);
 assert.ok(a.interval>=b.interval);assert.equal(JSON.stringify(old),snapshot);
 assert.deepEqual(scheduleReview(old,3,then,99),scheduleReview(old,3,then,90));
 const x={value:85,at:'2026-12-11T00:00:00.000Z'},y={value:95,at:'2026-12-12T00:00:00.000Z'};
 assert.equal(mergeRetention(y,x),y);assert.equal(mergeRetention(x,y),y);assert.ok(validProgress({...initialProgress,reviewRetention:y}));
});
test('daily plan reserves review and remediation within remaining time',()=>{
 const date=new Date(2026,11,12,12);let p={...initialProgress,learnedWords:['hello']};
 for(let i=0;i<3;i++)p=recordPractice(p,general.levels[0].units[i].id,0,false);
 const result=dailyLearningPlan(p,general.levels,date);
 assert.equal(result.remaining,20);assert.equal(result.review+result.practice+result.lesson,20);assert.ok(result.review>0&&result.practice>0);assert.equal(result.weakSkill,'grammar');
 assert.equal(dailyLearningPlan({...p,dailyMinutes:{'2026-12-12':20}},general.levels,date).remaining,0);
});
test('provisional Rasch-style selection responds to entire history while retaining quotas',()=>{
 const pool=questionBank.map((q,i)=>[q.prompt,q.options,q.answer,q.hint,q.level,i]);
 const base=pool.slice(0,10);assert.ok(provisionalAbility(base,base.map(()=>true)).theta>provisionalAbility(base,base.map(()=>false)).theta);
 assert.ok(provisionalAbility(base,base.map(()=>true)).standardError>0);assert.ok(mostInformative(pool,base,base.map(()=>true)));
 for(const strategy of [()=>true,()=>false,i=>i%2===0]){
 const selected=[],history=[],answers=[];
 for(let i=0;i<20;i++){const q=nextPlacementQuestion(pool,selected,history.at(-1),20,history);assert.ok(q);selected.push(q);const correct=strategy(i);history.push(correct);answers.push({id:q[5],choice:correct?q[2]:(q[2]+1)%q[1].length});}
 assert.equal(new Set(selected.map(q=>q[5])).size,20);assert.ok(gradePlacement(answers));
 }
});
test('lexical retrieval returns bounded trusted teaching excerpts, not exercise answer banks',()=>{
 const hits=retrieveCurriculum('HTTP endpoints request response','B1');
 assert.ok(hits.length>0&&hits.length<=3);assert.ok(hits.some(x=>x.id.startsWith('IT-')));
 for(const hit of hits){assert.ok(hit.excerpt.length<=2200);assert.doesNotMatch(hit.excerpt,/"exercises"|"acceptedAnswers"|"answer":/);}
 assert.deepEqual(retrieveCurriculum('zzzzqxxxx','A1'),[]);
 assert.equal(curriculumPrompt('zzzzqxxxx','A1').text,'');
 assert.ok(curriculumPrompt('HTTP request','B1').ids.length);
});
