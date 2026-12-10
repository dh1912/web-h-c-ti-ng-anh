export const CEFR_BANDS=['A1','A2','B1','B2','C1','C2'];
// Advisory placement only: a higher band requires mastery of each preceding band.
export function recommendLevel(questions,answers){
  let level='A1';
  for(const band of CEFR_BANDS){
    const entries=questions.map((q,i)=>({q,i})).filter(({q})=>q[4]===band);
    if(entries.length<3)break;
    const correct=entries.filter(({q,i})=>answers[i]===q[2]).length;
    if(correct/entries.length<2/3)break;
    level=band;
  }
  return level;
}
export function wordMatchScore(expected,spoken){
  const tokens=s=>s.toLowerCase().replace(/[^\p{L}\p{N}'’]+/gu,' ').trim().split(/\s+/).filter(Boolean);
  const a=tokens(expected),b=tokens(spoken);
  if(!a.length)return 0;
  let previous=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    const row=[i];
    for(let j=1;j<=b.length;j++)row[j]=Math.min(row[j-1]+1,previous[j]+1,previous[j-1]+(a[i-1]===b[j-1]?0:1));
    previous=row;
  }
  return Math.max(0,Math.round(100*(1-previous[b.length]/Math.max(a.length,b.length,1))));
}
