import {normalizeAnswer} from './answer-matching.js';
export function transcriptMatch(reference,heard){
 const words=s=>normalizeAnswer(s).match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)?/gu)||[];
 const a=words(reference),b=words(heard);if(!a.length)return 0;
 let row=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(row[j]+1,next[j-1]+1,row[j-1]+Number(a[i-1]!==b[j-1]));row=next;}
 return Math.max(0,Math.round((1-row[b.length]/a.length)*100));
}
export function writingChecklist(text,minWords){
 const value=text.trim(),count=(value.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)||[]).length;
 return {count,minWords,lengthMet:count>=minWords,capitalized:/^[A-Z]/.test(value),punctuated:/[.!?]["'”’)]*$/.test(value)};
}
export function recordSkillPractice(progress,id,skill,score,at=new Date().toISOString()){
 return {...progress,skillPractice:{...progress.skillPractice,[id+':'+skill]:{score,at}}};
}
export function mergeSkillPractice(local={},remote={}){
 const out={...remote};for(const [k,v] of Object.entries(local))if(!out[k]||v.at>out[k].at)out[k]=v;
 return out;
}

// Persist only self-reported practice metadata, never the draft or AI feedback.
export function recordWritingPractice(progress,id,draft,minWords,checked,at=new Date().toISOString()){
 const form=writingChecklist(draft,minWords);
 return {...progress,writingPractice:{...progress.writingPractice,[id]:{wordCount:form.count,selfChecked:checked,lengthMet:form.lengthMet,capitalized:form.capitalized,punctuated:form.punctuated,at}}};
}
