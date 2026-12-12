import {matchesAnswer} from './answer-matching.js';
// Formative vocabulary practice. Stable IDs are derived from existing unit and word indexes.
// Avoid ambiguous cloze: only offer an example if it contains exactly one literal occurrence of the target.
const key=(s)=>s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
const banks=new WeakMap();
export function vocabularyBank(level){
 if(banks.has(level))return banks.get(level);
 const entries=level.units.flatMap(u=>u.vocabulary.map((w,i)=>({id:u.id+':'+i,word:w[0],meaning:w[2],example:w[3]})));
 const byMeaning=new Map();
 for(const e of entries){const k=key(e.meaning);if(!byMeaning.has(k))byMeaning.set(k,new Set());byMeaning.get(k).add(key(e.word));}
 const seen=new Set(),result=[];
 for(const e of entries){
  const add=q=>{const k=key(q.prompt)+'|'+key(q.answer);if(!seen.has(k)){seen.add(k);result.push(q);}};
  // A translation prompt with competing targets within this band is omitted.
  if(byMeaning.get(key(e.meaning)).size===1)add({id:e.id+':recall',kind:'recall',word:e.word,prompt:'Viết từ tiếng Anh: '+e.meaning,answer:e.word,example:e.example});
  const escaped=e.word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const re=new RegExp('(?<![\\p{L}\\p{N}])'+escaped+'(?![\\p{L}\\p{N}])','giu');
  const hits=[...e.example.matchAll(re)];
  if(hits.length===1)add({id:e.id+':cloze',kind:'cloze',word:e.word,prompt:e.example.replace(re,'___'),answer:hits[0][0],example:e.example});
 }
 Object.freeze(result);banks.set(level,result);return result;
}
export function practiceQueue(level,progress,limit=10){
 return [...vocabularyBank(level)].sort((a,b)=>{
  const ar=progress.vocabularyPractice?.[a.id],br=progress.vocabularyPractice?.[b.id];
  const rank=r=>!r?1:r.correct?2:0;
  return rank(ar)-rank(br)||(progress.reviews?.[b.word]?.fsrsCard?.difficulty||0)-(progress.reviews?.[a.word]?.fsrsCard?.difficulty||0)||(ar?.at||'').localeCompare(br?.at||'')||a.id.localeCompare(b.id);
 }).slice(0,limit);
}
export function recordVocabularyPractice(progress,item,answer,at=new Date().toISOString()){
 const correct=matchesAnswer(answer,item);
 const old=progress.vocabularyPractice?.[item.id];
 return {...progress,vocabularyPractice:{...progress.vocabularyPractice,[item.id]:{correct,at,mistakes:Math.min(10000,(old?.mistakes||0)+(correct?0:1))}}};
}
