import test from 'node:test';
import assert from 'node:assert/strict';
import scenarios from '../src/data/extended-skills.json' with {type:'json'};
import {scoreComprehension,compareDictation,wordAlignment} from '../src/utils/extended-skills.js';
import {recordSkillPractice} from '../src/utils/skill-practice.js';
import {initialProgress} from '../src/utils/progress.js';
import {validProgress} from '../src/utils/progress-validation.js';
import {mergeProgressSnapshots} from '../src/utils/sync-journal.js';
test('twelve distinct extended scenarios cover both tracks and six bands with 48 objective questions',()=>{
 assert.equal(scenarios.length,12);assert.equal(new Set(scenarios.map(s=>s.id)).size,12);
 for(const track of ['general','it'])for(const band of ['A1','A2','B1','B2','C1','C2']){
 const s=scenarios.find(x=>x.track===track&&x.band===band);assert.ok(s);assert.equal(s.id,track+'-'+band+'-skills-v2');
 assert.ok(s.reading.text.split(/\\s+/).length>30||s.reading.text.length>160);
 assert.ok(s.listening.dialogue.length>=4);assert.ok(s.listening.dialogue.some(l=>l.text===s.listening.dictation));
 for(const skill of ['reading','listening']){const qs=s[skill].questions;assert.equal(qs.length,2);assert.equal(new Set(qs.map(q=>q.id)).size,2);
 for(const q of qs){assert.ok(q.prompt&&q.explanation&&q.options[q.answer]);assert.equal(new Set(q.options).size,3);}
 assert.deepEqual(scoreComprehension(qs,Object.fromEntries(qs.map(q=>[q.id,q.answer]))),{correct:2,total:2,score:100});
 assert.equal(scoreComprehension(qs,{}),null);
 }
 }
});
test('objective scoring and dictation normalization reject incomplete and wrong answers',()=>{
 const qs=scenarios[0].reading.questions;
 assert.equal(scoreComprehension([],{}),null);assert.equal(scoreComprehension(qs,null),null);assert.equal(scoreComprehension(qs,{r1:0,r2:99}),null);
 assert.deepEqual(scoreComprehension(qs,{r1:0,r2:0}),{correct:1,total:2,score:50});
 assert.equal(compareDictation('May I see your library card?','  may i see your library card. '),true);
 assert.equal(compareDictation('I will go.','I go.'),false);assert.equal(compareDictation('hello',''),false);
 assert.equal(compareDictation("I'll use a fixed date.", "I’ll use a fixed date."),true);
});
test('word alignment reports substitutions, insertions and omissions without acoustic claims',()=>{
 assert.deepEqual(wordAlignment('I take the bus','I take bus').map(x=>x.kind),['match','match','missing','match']);
 assert.deepEqual(wordAlignment('I take the bus','I take the train').at(-1),{expected:'bus',heard:'train',kind:'substitution'});
 assert.equal(wordAlignment('hello','hello there').at(-1).kind,'extra');
 assert.equal(wordAlignment('hello','')[0].kind,'missing');assert.equal(wordAlignment('','hi')[0].kind,'extra');assert.deepEqual(wordAlignment('',''),[]);
});
test('expanded scores remain distinct from legacy scenario results and verified XP',()=>{
 const old=recordSkillPractice(initialProgress,'general-A1-skills-v1','reading',100,'2026-12-12T01:00:00.000Z');
 const local=recordSkillPractice(old,'general-A1-skills-v2','reading',50,'2026-12-12T02:00:00.000Z');
 const remote=recordSkillPractice(old,'general-A1-skills-v2','listening',100,'2026-12-12T03:00:00.000Z');
 const merged=mergeProgressSnapshots(local,remote);assert.equal(validProgress(merged),true);assert.equal(merged.xp,0);assert.equal(Object.keys(merged.skillPractice).length,3);assert.equal(merged.skillPractice['general-A1-skills-v1:reading'].score,100);
 assert.equal(validProgress(recordSkillPractice(old,'general-A1-skills-v2','speaking',100)),false);
});
