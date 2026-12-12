import test from 'node:test';
import assert from 'node:assert/strict';
import {placementProfile} from '../src/utils/placement-irt.js';
import {questionBank} from '../src/data/placement-bank.js';
import {nextPlacementQuestion} from '../src/utils/learning-engine.js';
const pool=questionBank.map((q,i)=>[q.prompt,q.options,q.answer,q.hint,q.level,i]);
function attempt(strategy){
 const questions=[],choices=[],history=[];
 for(let i=0;i<20;i++){
  const q=nextPlacementQuestion(pool,questions,history.at(-1),20,history);
  assert.ok(q);questions.push(q);
  const correct=strategy(i);history.push(correct);choices.push(correct?q[2]:(q[2]+1)%q[1].length);
 }
 return {questions,choices};
}
test('placement diagnostic totals and estimated ability reflect responses',()=>{
 const good=attempt(()=>true),bad=attempt(()=>false),mixed=attempt(i=>i%2===0);
 const a=placementProfile(good.questions,good.choices),b=placementProfile(bad.questions,bad.choices),c=placementProfile(mixed.questions,mixed.choices);
 assert.ok(a.theta>c.theta&&c.theta>b.theta);
 for(const p of [a,b,c]){
  assert.equal(p.bands.length,6);assert.equal(p.bands.reduce((sum,x)=>sum+x.total,0),20);
  assert.ok(p.bands.every(x=>x.total>=3&&x.correct<=x.total));
  assert.ok(Number.isFinite(p.theta)&&Number.isFinite(p.standardError)&&p.standardError>0);
 }
 assert.equal(c.bands.reduce((sum,x)=>sum+x.correct,0),10);
});
test('placement diagnostic rejects incomplete, malformed and duplicate responses',()=>{
 const {questions,choices}=attempt(()=>true);
 assert.equal(placementProfile(null,choices),null);
 assert.equal(placementProfile(questions,choices.slice(1)),null);
 assert.equal(placementProfile(questions,[99,...choices.slice(1)]),null);
 assert.equal(placementProfile([questions[1],...questions.slice(1)],choices),null);
 assert.equal(placementProfile(questions.map(q=>[...q.slice(0,4),'A1',q[5]]),choices),null);
});
