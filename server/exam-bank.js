// Dedicated server-only sample assessment bank. Production high-stakes tests require a private bank.
import extra from './exam-sample-v16.json' with {type:'json'};
import {randomInt} from 'node:crypto';
const bank=[
 ['A1','I ___ a new student.',['am','is','are','be'],0],
 ['A1','Which sentence is correct?',['They is ready.','They are ready.','They am ready.','They be ready.'],1],
 ['A1','There ___ three books on the desk.',['is','am','are','be'],2],
 ['A2','We ___ the museum yesterday.',['visit','visits','visiting','visited'],3],
 ['A2','Please speak ___ slowly.',['more','many','most','much of'],0],
 ['A2','She has worked here ___ 2022.',['for','since','during','until of'],1],
 ['B1','If it rains, we ___ indoors.',['stayed','would stayed','will stay','staying'],2],
 ['B1','The report ___ by the team last week.',['writes','wrote','has write','was written'],3],
 ['B1','I wish I ___ more free time.',['had','have had','having','will have'],0],
 ['B2','By next June, she ___ the course.',['completed','will have completed','has completing','would completed'],1],
 ['B2','The proposal, ___ was revised twice, passed.',['who','where','which','whose'],2],
 ['B2','Despite ___ tired, he finished the task.',['be','been','was','being'],3],
 ['C1','Rarely ___ such a clear explanation.',['have I heard','I have heard','I heard have','have heard I'],0],
 ['C1','The evidence is insufficient to ___ the claim.',['deteriorate','substantiate','deplete','evade'],1],
 ['C1','It is essential that the data ___ independently verified.',['is being','was','be','has'],2],
 ['C2','The conclusion is valid only ___ the assumptions hold.',['nevertheless','lest','notwithstanding','insofar as'],3],
 ['C2','Had the system failed, the backup ___ immediately.',['would have activated','will activate','had activate','activates'],0],
 ['C2','The argument conflates correlation ___ causation.',['to','with','at','by'],1]
];
function shuffle(items){const out=[...items];for(let i=out.length-1;i>0;i--){const j=randomInt(i+1);[out[i],out[j]]=[out[j],out[i]];}return out;}
export function createExamQuestions({track='mixed',level='all',privateBank=null}={}){
 const pool=privateBank??[...bank.map(([level,prompt,options,answer])=>({track:'mixed',level,prompt,options,answer})),...extra];
 const filtered=pool.filter(q=>(track==='mixed'||q.track===track)&&(level==='all'||q.level===level));
 const selected=level==='all'?['A1','A2','B1','B2','C1','C2'].flatMap(b=>shuffle(filtered.filter(q=>q.level===b)).slice(0,2)):shuffle(filtered).slice(0,6);
 if(selected.length!==(level==='all'?12:6))throw Error('Insufficient exam bank');
 return shuffle(selected).map(({level,prompt,options,answer},id)=>{
  const shuffled=shuffle(options.map((text,i)=>({text,correct:i===answer})));
  return {id,level,prompt,options:shuffled.map(x=>x.text),answer:shuffled.findIndex(x=>x.correct)};
 });
}
export function publicExam(questions){return questions.map(({id,prompt,options})=>({id,prompt,options}));}
export function scoreExam(questions,answers){
 if(!Array.isArray(answers)||answers.length!==questions.length||!Array.from(answers).every((a,i)=>Number.isInteger(a)&&a>=0&&a<questions[i].options.length))return null;
 return Math.round(answers.filter((a,i)=>a===questions[i].answer).length/questions.length*100);
}
