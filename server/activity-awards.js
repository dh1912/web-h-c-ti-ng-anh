import {questionBank} from '../src/data/placement-bank.js';
import {recommendLevel} from '../src/utils/learning-algorithms.js';
import general from '../src/data/course.json' with {type:'json'};
import it from '../src/data/it-course.json' with {type:'json'};
export function gradePlacement(answers){
 if(!Array.isArray(answers)||answers.length!==20)return null;
 const seen=new Set(),counts=new Map(),questions=[],selected=[];
 for(const a of answers){
  if(!a||!Number.isInteger(a.id)||seen.has(a.id)||!Number.isInteger(a.choice))return null;
  const q=questionBank[a.id];if(!q||a.choice<0||a.choice>=q.options.length)return null;
  seen.add(a.id);counts.set(q.level,(counts.get(q.level)||0)+1);
  questions.push([q.prompt,q.options,q.answer,q.hint,q.level]);selected.push(a.choice);
 }
 if(['A1','A2','B1','B2','C1','C2'].some(level=>(counts.get(level)||0)<3))return null;
 return {level:recommendLevel(questions,selected),score:selected.filter((value,i)=>value===questions[i][2]).length,total:20};
}
const units=[...general.levels,...it.levels].flatMap(l=>l.units);
export function canRecallWord(word,verified,baseline){
 return typeof word==='string'&&units.some(u=>u.vocabulary.some(w=>w[0]===word)&&(verified.some(v=>v.unit_id===u.id&&Number(v.score)>=70)||baseline?.learnedWords?.includes(word)));
}
export function recallCorrect(word,answer){return typeof answer==='string'&&answer.length<=200&&word.trim().toLowerCase()===answer.trim().toLowerCase();}
