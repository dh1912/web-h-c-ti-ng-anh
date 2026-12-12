// Provisional Rasch-style estimate: difficulty is assigned by band, not fitted to learner data.
const bands=['A1','A2','B1','B2','C1','C2'];
const difficulty=band=>bands.indexOf(band)-2.5;
const logistic=x=>1/(1+Math.exp(-x));
export function provisionalAbility(questions,answers){
 let theta=0;
 for(let i=0;i<20;i++){
  let gradient=-theta/4,information=.25;
  for(let j=0;j<answers.length;j++){
   const q=questions[j];if(!q||!bands.includes(q[4])||typeof answers[j]!=='boolean')continue;
   const p=logistic(theta-difficulty(q[4]));
   gradient+=Number(answers[j])-p;information+=p*(1-p);
  }
  const next=Math.max(-4,Math.min(4,theta+gradient/information));
  if(Math.abs(next-theta)<1e-6){theta=next;break;}theta=next;
 }
 let information=.25;
 for(let j=0;j<answers.length;j++){const q=questions[j];if(!q||!bands.includes(q[4])||typeof answers[j]!=='boolean')continue;const p=logistic(theta-difficulty(q[4]));information+=p*(1-p);}
 return {theta,standardError:1/Math.sqrt(information)};
}
export function mostInformative(candidates,questions,answers){
 const {theta}=provisionalAbility(questions,answers);
 const info=q=>{const p=logistic(theta-difficulty(q[4]));return p*(1-p);};
 return candidates.reduce((best,q)=>!best||info(q)>info(best)?q:best,null);
}
