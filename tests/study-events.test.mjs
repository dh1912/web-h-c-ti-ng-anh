import test from 'node:test';
import assert from 'node:assert/strict';
import {initialProgress,recordStudySeconds} from '../src/utils/progress.js';
import {mergeStudyTime} from '../src/utils/study-events.js';
import {validProgress} from '../src/utils/progress-validation.js';
import {randomUUID} from 'node:crypto';
test('independent study sessions merge without losing time; replay does not double count',()=>{
 const day=new Date(2026,11,11,12),base={...initialProgress,studyMinutes:10,dailyMinutes:{'2026-12-11':10}};
 const a=recordStudySeconds(base,1800,day,randomUUID());
 const b=recordStudySeconds(base,1200,day,randomUUID());
 const merged={...base,...mergeStudyTime(a,b)};
 assert.equal(merged.studyMinutes,60);assert.equal(merged.dailyMinutes['2026-12-11'],60);
 assert.equal(mergeStudyTime(merged,b).studyMinutes,60);assert.equal(validProgress(merged),true);
});
test('same timer session updated on two devices counts maximum duration only',()=>{
 const id=randomUUID(),day=new Date(2026,11,11,12);
 const a=recordStudySeconds(initialProgress,20,day,id),b=recordStudySeconds(a,45,day,id);
 const result=mergeStudyTime(a,b);assert.equal(result.studyMinutes,1);assert.equal(result.studyRemainderSeconds,5);
});
test('invalid calendar date cannot enter progress',()=>{
 assert.equal(validProgress({...initialProgress,studyDays:['2026-02-30']}),false);
});
