import test from 'node:test';
import assert from 'node:assert/strict';
import general from '../src/data/course.json' with {type:'json'};
import it from '../src/data/it-course.json' with {type:'json'};
import {initialProgress} from '../src/utils/progress.js';
import {validProgress} from '../src/utils/progress-validation.js';
import {mergeProgressSnapshots} from '../src/utils/sync-journal.js';
import {vocabularyBank,practiceQueue,recordVocabularyPractice} from '../src/utils/vocabulary-practice.js';
test('vocabulary practice bank is unique and cloze answers occur in original examples',()=>{
 let count=0;
 for(const l of [...general.levels,...it.levels]){
 const bank=vocabularyBank(l);count+=bank.length;
 assert.equal(new Set(bank.map(q=>q.id)).size,bank.length);
 assert.equal(new Set(bank.map(q=>q.prompt.toLowerCase()+'|'+q.answer.toLowerCase())).size,bank.length);
 for(const q of bank){assert.ok(q.answer&&q.prompt);if(q.kind==='cloze'){assert.ok(q.prompt.includes('___'));assert.ok(q.example.includes(q.answer));}}
 }
 console.log('Formative vocabulary items:',count);
 assert.ok(count>=700);
});
test('adaptive queue prioritizes missed questions and stores practice without XP',()=>{
 const l=general.levels[0],bank=vocabularyBank(l),item=bank.at(-1);
 const wrong=recordVocabularyPractice(initialProgress,item,'not-the-word','2026-12-11T01:00:00.000Z');
 assert.equal(practiceQueue(l,wrong)[0].id,item.id);
 assert.equal(wrong.vocabularyPractice[item.id].correct,false);
 assert.ok(validProgress(wrong));assert.equal(wrong.xp,0);
 const fixed=recordVocabularyPractice(wrong,item,item.answer,'2026-12-11T02:00:00.000Z');
 assert.equal(fixed.vocabularyPractice[item.id].correct,true);
 assert.equal(fixed.vocabularyPractice[item.id].mistakes,1);
 assert.notEqual(practiceQueue(l,fixed)[0].id,item.id);
 assert.equal(mergeProgressSnapshots(fixed,wrong).vocabularyPractice[item.id].correct,true);
});
test('ambiguous translations and repeated example terms are omitted',()=>{
 const l={units:[{id:'A1-U1',vocabulary:[['one','','same','One and one'],['two','','same','I have two.'],['C++','','language','I use C++.'],['a','','article','A cat is here.']]}]};
 const bank=vocabularyBank(l);
 assert.ok(!bank.some(q=>q.word==='one'));assert.ok(bank.some(q=>q.word==='two'&&q.kind==='cloze'));
 assert.ok(bank.some(q=>q.word==='C++'&&q.kind==='cloze'));
});
