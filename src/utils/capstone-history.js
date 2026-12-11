// Formative assessment history is explicitly separate from verified examinations.
export function recordCapstone(progress,attempt){
 return {...progress,capstoneHistory:mergeCapstoneHistory(progress.capstoneHistory,{[attempt.id]:attempt})};
}
export function mergeCapstoneHistory(a={},b={}){
 const entries={...a,...b};
 return Object.fromEntries(Object.entries(entries).sort(([ka,x],[kb,y])=>y.finishedAt.localeCompare(x.finishedAt)||ka.localeCompare(kb)).slice(0,200));
}
export function capstoneStats(history,track,band){
 const attempts=Object.values(history||{}).filter(x=>x.track===track&&x.band===band).sort((a,b)=>b.finishedAt.localeCompare(a.finishedAt));
 return {count:attempts.length,latest:attempts[0]||null,best:attempts.length?Math.max(...attempts.map(x=>Math.round(x.correct/x.total*100))):null};
}
