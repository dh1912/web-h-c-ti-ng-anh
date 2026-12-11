// A streak includes today or yesterday; a gap of two days resets the current streak.
export function currentStreak(progress,date=new Date()){
 const key=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 const days=new Set([...(progress.studyDays||[]),...(progress.lastStudyDate?[progress.lastStudyDate]:[])]);
 const cursor=new Date(date.getFullYear(),date.getMonth(),date.getDate(),12);
 if(!days.has(key(cursor)))cursor.setDate(cursor.getDate()-1);
 let count=0;while(days.has(key(cursor))){count++;cursor.setDate(cursor.getDate()-1);}
 return count;
}
export function learningStatistics(progress,date=new Date()){
 const scores=Object.values(progress.unitScores||{}),reviewWords=new Set([...(progress.learnedWords||[]),...Object.keys(progress.reviews||{})]);
 const today=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
 return {streak:currentStreak(progress,date),completed:new Set(progress.completedUnits||[]).size,averageScore:scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):null,reviewDue:[...reviewWords].filter(word=>!progress.reviews?.[word]||progress.reviews[word].due<=today).length,todayMinutes:progress.dailyMinutes?.[today]||0};
}

export function trackStatistics(progress,levels){
 const units=levels.flatMap(l=>l.units),completed=new Set(progress.completedUnits||[]);
 const scores=units.filter(u=>Object.hasOwn(progress.unitScores||{},u.id)).map(u=>progress.unitScores[u.id]);
 const finished=units.filter(u=>completed.has(u.id)).length;
 return {finished,total:units.length,average:scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):null};
}
