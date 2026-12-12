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

// Diagnostic only: assigned CEFR-band difficulties have not been empirically calibrated.
export function placementProfile(questions, choices) {
  if (!Array.isArray(questions) || !Array.isArray(choices) || questions.length !== 20 || choices.length !== questions.length) return null;
  const seen = new Set();
  const results = bands.map(band => ({ band, correct: 0, total: 0 }));
  const history = [];
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i], choice = choices[i];
    if (!q || !Number.isInteger(q[5]) || seen.has(q[5]) || !bands.includes(q[4]) ||
        !Array.isArray(q[1]) || !Number.isInteger(q[2]) || q[2] < 0 || q[2] >= q[1].length ||
        !Number.isInteger(choice) || choice < 0 || choice >= q[1].length) return null;
    seen.add(q[5]);
    const correct = choice === q[2];
    history.push(correct);
    const row = results[bands.indexOf(q[4])];
    row.total++;
    row.correct += Number(correct);
  }
  if (results.some(row => row.total < 3)) return null;
  const { theta, standardError } = provisionalAbility(questions, history);
  return { bands: results, theta, standardError };
}
