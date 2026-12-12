import test from 'node:test';
import assert from 'node:assert/strict';
import {createExamQuestions,publicExam,scoreExam} from '../server/exam-bank.js';
import {parsePrivateBank} from '../server/private-exam-bank.js';
import {canInspectCurriculum,curriculumOverview} from '../server/admin-curriculum.js';
import extra from '../server/exam-sample-v16.json' with {type:'json'};
test('sample exam supports mixed and track-level modes without exposing answers',()=>{
 assert.equal(extra.length,72);
 for(const track of ['mixed','general','it'])for(const level of ['all','A1','A2','B1','B2','C1','C2']){
 const q=createExamQuestions({track,level});assert.equal(q.length,level==='all'?12:6);
 if(level!=='all')assert.ok(q.every(x=>x.level===level));
 assert.equal(scoreExam(q,q.map(x=>x.answer)),100);assert.equal(scoreExam(q,[]),null);
 assert.ok(publicExam(q).every(x=>!Object.hasOwn(x,'answer')&&!Object.hasOwn(x,'level')));
 }
});
test('private bank validation rejects missing pools and malformed items',()=>{
 assert.equal(parsePrivateBank(''),null);
 assert.throws(()=>parsePrivateBank('[]'));
 assert.throws(()=>parsePrivateBank(JSON.stringify(extra.map((x,i)=>i===0?{...x,answer:4}:x))));
 assert.throws(()=>parsePrivateBank(JSON.stringify(extra.map((x,i)=>i===1?{...x,prompt:extra[0].prompt}:x))));
 const bank=parsePrivateBank(JSON.stringify(extra));assert.equal(bank.length,72);
 assert.equal(createExamQuestions({track:'it',level:'C2',privateBank:bank}).length,6);
});
test('admin catalog is deny-by-default and has no personal data',()=>{
 assert.equal(canInspectCurriculum('a@example.test',''),false);
 assert.equal(canInspectCurriculum('a@example.test','aa@example.test'),false);
 assert.equal(canInspectCurriculum('A@example.test',' a@example.test, b@example.test '),true);
 const overview=curriculumOverview();assert.equal(overview.units.length,120);assert.equal(overview.distinct,2467);assert.equal(overview.entries,3254);assert.equal(overview.exercises,1800);
 assert.ok(overview.units.every(u=>!Object.hasOwn(u,'answer')&&!Object.hasOwn(u,'vocabularyRows')));
});
