import {normalizeAnswer} from './answer-matching.js';
export function scoreComprehension(questions,answers){
 if(!Array.isArray(questions)||!questions.length||!answers||!questions.every(q=>Number.isInteger(answers[q.id])&&answers[q.id]>=0&&answers[q.id]<q.options.length))return null;
 const correct=questions.filter(q=>answers[q.id]===q.answer).length;
 return {correct,total:questions.length,score:Math.round(correct/questions.length*100)};
}
export function compareDictation(reference,answer){
 const clean=s=>normalizeAnswer(s).replace(/[.,!?;:]/g,'').trim().replace(/\s+/g,' ');
 return Boolean(clean(answer))&&clean(reference)===clean(answer);
}
// Word alignment describes recognition output only; no acoustic or phoneme scoring.
export function wordAlignment(reference,heard){
 const words=s=>normalizeAnswer(s).match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)?/gu)||[];
 const a=words(reference).slice(0,160),b=words(heard).slice(0,160);
 const d=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i===0?j:j===0?i:0));
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(a[i-1]!==b[j-1]));
 let i=a.length,j=b.length;const out=[];
 while(i||j){
  if(i&&j&&d[i][j]===d[i-1][j-1]+Number(a[i-1]!==b[j-1])){out.push({expected:a[i-1],heard:b[j-1],kind:a[i-1]===b[j-1]?'match':'substitution'});i--;j--;}
  else if(i&&d[i][j]===d[i-1][j]+1){out.push({expected:a[--i],heard:'',kind:'missing'});}
  else{out.push({expected:'',heard:b[--j],kind:'extra'});}
 }
 return out.reverse();
}
