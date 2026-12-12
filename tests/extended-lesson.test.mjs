import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {randomUUID} from 'node:crypto';
import {queueLesson,listQueuedLessons,acknowledgeLesson} from '../src/utils/offline-store.js';
import {gradeLesson} from '../server/lesson-scoring.js';
import {extendedLessonXp,initialProgress} from '../src/utils/progress.js';
import {practiceSummary,recordPractice} from '../src/utils/learning-engine.js';
import general from '../src/data/course.json' with {type:'json'};
test('extended assessment uses exact catalog length for grading and offline queue',async()=>{
 const owner={email:'extended-lesson-fixture@example.test'},unit=general.levels[0].units.at(-1);
 assert.equal(unit.exercises.length,15);
 const attempt={attemptId:randomUUID(),unitId:unit.id,answers:unit.exercises.map(e=>e.answer)};
 assert.equal(gradeLesson(unit.id,attempt.answers).score,100);
 assert.equal(gradeLesson(unit.id,attempt.answers.slice(0,5)),null);
 await assert.rejects(()=>queueLesson(owner,{...attempt,answers:attempt.answers.slice(0,5)}));
 await queueLesson(owner,attempt);await queueLesson(owner,attempt);
 assert.equal((await listQueuedLessons(owner)).length,1);
 await acknowledgeLesson(owner,attempt.attemptId);
 assert.equal((await listQueuedLessons(owner)).length,0);
});
test('extended XP credits only score improvement and is capped to existing maximum',()=>{
 assert.equal(extendedLessonXp(0,100),50);
 assert.equal(extendedLessonXp(40,100),30);
 assert.equal(extendedLessonXp(100,70),0);
 assert.equal(extendedLessonXp(100,100),0);
 assert.equal(extendedLessonXp(0,33),10);
 assert.equal(extendedLessonXp(0,200),50);
});
test('reading comprehension is counted separately from grammar',()=>{
 const unit=general.levels[0].units.at(-1),i=unit.exercises.findIndex(e=>e.skill==='reading');
 const p=recordPractice(initialProgress,unit.id,i,true);
 assert.deepEqual(practiceSummary(p,general.levels).skills.reading,{total:1,correct:1});
 assert.deepEqual(practiceSummary(p,general.levels).skills.grammar,{total:0,correct:0});
});
