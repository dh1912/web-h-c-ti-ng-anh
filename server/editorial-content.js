import {createHash} from 'node:crypto';
import general from '../src/data/course.json' with {type:'json'};
import it from '../src/data/it-course.json' with {type:'json'};
const units=new Map([general,it].flatMap(c=>c.levels.flatMap(l=>l.units.map(u=>[u.id,u]))));
const digest=u=>createHash('sha256').update(JSON.stringify(u)).digest('hex');
const clean=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.length<=max&&![...x].some(c=>{const n=c.codePointAt(0);return n===127||n<32;});
const keys=(x,allowed)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>allowed.includes(k));
export function editorialBase(unitId){
 const u=units.get(unitId);
 return u?{unitId,baseDigest:digest(u),vocabulary:u.vocabulary,exercises:u.exercises}:null;
}
export function validateContent(unitId,content){
 const base=editorialBase(unitId);
 if(!base||!keys(content,['baseDigest','vocabulary','exercises'])||content.baseDigest!==base.baseDigest||!Array.isArray(content.vocabulary)||!Array.isArray(content.exercises)||content.vocabulary.length+content.exercises.length>40)return null;
 const v=[],e=[],seenV=new Set(),seenE=new Set();
 for(const row of content.vocabulary){
  if(!keys(row,['index','ipa','meaning','example'])||!Number.isInteger(row.index)||!base.vocabulary[row.index]||seenV.has(row.index)||!clean(row.ipa,160)||!clean(row.meaning,400)||!clean(row.example,1000))return null;
  seenV.add(row.index);v.push({index:row.index,ipa:row.ipa.trim(),meaning:row.meaning.trim(),example:row.example.trim()});
 }
 for(const row of content.exercises){
  if(!keys(row,['index','prompt','answer','options','acceptedAnswers'])||!Number.isInteger(row.index)||!base.exercises[row.index]||seenE.has(row.index)||!clean(row.prompt,1000)||!clean(row.answer,1000))return null;
  const original=base.exercises[row.index],answer=row.answer.trim(),entry={index:row.index,prompt:row.prompt.trim(),answer};
  if(original.type==='choice'){
   if(!Array.isArray(row.options)||row.options.length!==original.options.length||!row.options.every(x=>clean(x,400)))return null;
   entry.options=row.options.map(x=>x.trim());
   const normalizedOptions=entry.options.map(x=>x.normalize('NFKC').toLowerCase());
   if(new Set(normalizedOptions).size!==normalizedOptions.length||!entry.options.includes(answer)||Object.hasOwn(row,'acceptedAnswers'))return null;
  }else{
   if(Object.hasOwn(row,'options'))return null;
   if(Object.hasOwn(row,'acceptedAnswers')){
    if(!Array.isArray(row.acceptedAnswers)||row.acceptedAnswers.length>10||!row.acceptedAnswers.every(x=>clean(x,1000)))return null;
    const accepted=row.acceptedAnswers.map(x=>x.trim());
    const normalized=accepted.map(x=>x.normalize('NFKC').toLowerCase());
    if(new Set(normalized).size!==normalized.length||(accepted.length>0&&!accepted.includes(answer)))return null;
    entry.acceptedAnswers=accepted;
   }else entry.acceptedAnswers=[];
  }
  seenE.add(row.index);e.push(entry);
 }
 const result={baseDigest:base.baseDigest,vocabulary:v,exercises:e};
 return Buffer.byteLength(JSON.stringify(result),'utf8')<=60000?result:null;
}
