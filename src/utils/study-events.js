// Study events identify independent timer sessions. Legacy minutes stay untouched.
export function mergeStudyEvents(a={},b={}){
 const events={...a};
 for(const [id,event] of Object.entries(b))if(!events[id]||events[id].seconds<event.seconds)events[id]=event;
 return events;
}
export function studyTotals(events){
 const days={};let total=0;
 for(const event of Object.values(events||{})){total+=event.seconds;days[event.day]=(days[event.day]||0)+event.seconds;}
 return {total,days};
}
export function mergeStudyTime(local,remote){
 const events=mergeStudyEvents(local.studyEvents,remote.studyEvents);
 const a=studyTotals(local.studyEvents),b=studyTotals(remote.studyEvents),both=studyTotals(events);
 const seconds=(p)=>p.studyMinutes*60+(p.studyRemainderSeconds||0);
 const total=Math.max(0,seconds(local)-a.total,seconds(remote)-b.total)+both.total;
 const days=new Set([...Object.keys(local.dailyMinutes||{}),...Object.keys(remote.dailyMinutes||{}),...Object.keys(both.days)]);
 const dailyMinutes={},dailyRemainderSeconds={};
 for(const day of days){
  const get=p=>(p.dailyMinutes?.[day]||0)*60+(p.dailyRemainderSeconds?.[day]||0);
  const n=Math.min(86400,Math.max(0,get(local)-(a.days[day]||0),get(remote)-(b.days[day]||0))+(both.days[day]||0));
  dailyMinutes[day]=Math.floor(n/60);dailyRemainderSeconds[day]=n%60;
 }
 return {studyEvents:events,studyMinutes:Math.floor(total/60),studyRemainderSeconds:total%60,dailyMinutes,dailyRemainderSeconds};
}
