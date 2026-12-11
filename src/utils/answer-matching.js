export function normalizeAnswer(value){
 return typeof value==='string'?value.normalize('NFKC').toLowerCase().trim().replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[.!?]+$/g,'').replace(/\s+/g,' '):'';
}
export function matchesAnswer(value,exercise){
 const normalized=normalizeAnswer(value);
 return normalized!==''&&[exercise.answer,...(Array.isArray(exercise.acceptedAnswers)?exercise.acceptedAnswers:[])].some(a=>normalizeAnswer(a)===normalized);
}
