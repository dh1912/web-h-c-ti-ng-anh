import test from 'node:test';
import assert from 'node:assert/strict';
import scenarios from '../src/data/skill-scenarios.json' with {type:'json'};
import {transcriptMatch,writingChecklist,recordSkillPractice,mergeSkillPractice} from '../src/utils/skill-practice.js';
import {initialProgress} from '../src/utils/progress.js';
import {validProgress} from '../src/utils/progress-validation.js';
import {mergeProgressSnapshots} from '../src/utils/sync-journal.js';
test('all track/band combinations have distinct four-skill scenarios',()=>{
 assert.equal(scenarios.length,12);
 assert.equal(new Set(scenarios.map(s=>s.track+':'+s.band)).size,12);
 for(const s of scenarios){assert.ok(s.reading.text&&s.speaking&&s.writing.prompt&&s.writing.minWords>0);assert.ok(s.listening.dialogue.length>=3);for(const k of ['reading','listening']){assert.ok(s[k].options[s[k].answer]);assert.equal(new Set(s[k].options).size,s[k].options.length);}}
});
test('word edit distance penalizes missing, extra and reordered words',()=>{
 assert.equal(transcriptMatch('I study English.','i study english'),100);
 assert.equal(transcriptMatch('I study English','I English'),67);
 assert.equal(transcriptMatch('I study English','I study English English'),67);
 assert.equal(transcriptMatch('','x'),0);
 assert.equal(transcriptMatch('Hello',''),0);
 assert.equal(transcriptMatch('Hello','Goodbye Goodbye Goodbye'),0);
});
test('writing checklist measures form, not language proficiency',()=>{
 assert.deepEqual(writingChecklist('I study English.',3),{count:3,minWords:3,lengthMet:true,capitalized:true,punctuated:true});
 assert.deepEqual(writingChecklist('i study',3),{count:2,minWords:3,lengthMet:false,capitalized:false,punctuated:false});
});
test('skill results persist separately and merge without modifying verified XP',()=>{
 const a=recordSkillPractice(initialProgress,'general-A1-skills-v1','reading',100,'2026-12-12T00:00:00.000Z');
 const b=recordSkillPractice(a,'general-A1-skills-v1','reading',0,'2026-12-12T01:00:00.000Z');
 assert.ok(validProgress(a));assert.ok(validProgress(b));
 assert.equal(mergeSkillPractice(a.skillPractice,b.skillPractice)['general-A1-skills-v1:reading'].score,0);
 assert.deepEqual(mergeProgressSnapshots(b,a).skillPractice,b.skillPractice);
 assert.equal(mergeProgressSnapshots(b,a).xp,0);
 assert.equal(validProgress(recordSkillPractice(initialProgress,'general-A1-skills-v1','speaking',101)),false);
});
