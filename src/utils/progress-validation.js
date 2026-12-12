// Validate the public progress document without trusting its client-side scores.
const levels = new Set(['A1','A2','B1','B2','C1','C2']);
const object = v => !!v && typeof v === 'object' && !Array.isArray(v);
const integer = (v,max=100000000) => Number.isSafeInteger(v) && v>=0 && v<=max;
const str = (v,max=200) => typeof v==='string' && v.length>0 && v.length<=max;
const date = v => typeof v==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10)===v;
const list = (v,check,max=10000) => Array.isArray(v) && v.length<=max && v.every(check);
const dict = (v,check,allowPrototypeWord=false) => object(v) && Object.keys(v).length<=10000 && Object.entries(v).every(([k,val])=>str(k) && !['__proto__','constructor'].includes(k) && (allowPrototypeWord||k!=='prototype') && check(val,k));
const timestamp=v=>typeof v==='string'&&v.length===24&&Number.isFinite(Date.parse(v));
const fsrsCard=c=>object(c)&&timestamp(c.due)&&timestamp(c.last_review)&&typeof c.stability==='number'&&Number.isFinite(c.stability)&&c.stability>0&&c.stability<=365000&&typeof c.difficulty==='number'&&c.difficulty>=1&&c.difficulty<=10&&integer(c.elapsed_days,365000)&&integer(c.scheduled_days,36500)&&integer(c.reps,100000)&&integer(c.lapses,100000)&&integer(c.learning_steps,100)&&integer(c.state,3);
const unit = v => typeof v==='string' && /^(IT-)?(A1|A2|B1|B2|C1|C2)-U\d+$/.test(v);
// The expanded curriculum needs room for all FSRS cards and practice histories.
export const MAX_PROGRESS_BYTES=2_500_000;
export function validProgress(p) {
  if (!object(p) || new TextEncoder().encode(JSON.stringify(p)).length>MAX_PROGRESS_BYTES) return false;
  return integer(p.xp) && integer(p.streak) && integer(p.studyMinutes) &&
    (p.lastStudyDate===null || date(p.lastStudyDate)) && list(p.studyDays,date) &&
    dict(p.dailyMinutes,(v,k)=>date(k)&&integer(v,1440)) &&
    integer(p.dailyGoal,1440) && p.dailyGoal>0 && levels.has(p.level) && (p.learningTrack===undefined||['general','it'].includes(p.learningTrack)) &&
    list(p.completedUnits,unit) && dict(p.unitScores,(v,k)=>unit(k)&&integer(v,100)) &&
    list(p.learnedWords,v=>str(v)) && dict(p.reviews,v=>object(v)&&integer(v.interval,36500)&&integer(v.repetitions,10000)&&date(v.due)&&date(v.lastReviewed)&&(v.fsrsCard===undefined||fsrsCard(v.fsrsCard)),true) &&
    (p.placementLevel===null || levels.has(p.placementLevel)) && typeof p.placementCompleted==='boolean' &&
    list(p.scores,v=>object(v)&&str(v.date,40)&&integer(v.score,100)&&(v.mistakes===undefined||integer(v.mistakes))) &&
    (p.reviewRetention===undefined||(object(p.reviewRetention)&&[85,90,95].includes(p.reviewRetention.value)&&timestamp(p.reviewRetention.at))) &&
    (p.skillPractice===undefined||dict(p.skillPractice,(v,k)=>/^(general|it)-(A1|A2|B1|B2|C1|C2)-skills-(v1:(reading|listening|speaking)|v2:(reading|listening))$/.test(k)&&object(v)&&integer(v.score,100)&&timestamp(v.at))) &&
    (p.writingPractice===undefined||(Object.keys(p.writingPractice||{}).length<=12&&dict(p.writingPractice,(v,k)=>/^(general|it)-(A1|A2|B1|B2|C1|C2)-skills-v1$/.test(k)&&object(v)&&Object.keys(v).sort().join(",")==="at,capitalized,lengthMet,punctuated,selfChecked,wordCount"&&integer(v.wordCount,8000)&&v.wordCount>0&&integer(v.selfChecked,3)&&typeof v.lengthMet==="boolean"&&typeof v.capitalized==="boolean"&&typeof v.punctuated==="boolean"&&timestamp(v.at)))) &&
    (p.capstoneHistory===undefined||(Object.keys(p.capstoneHistory||{}).length<=200&&dict(p.capstoneHistory,(v,k)=>/^[a-f0-9-]{36}$/i.test(k)&&object(v)&&v.id===k&&['general','it'].includes(v.track)&&levels.has(v.band)&&integer(v.total,1000)&&v.total>0&&integer(v.correct,v.total)&&timestamp(v.finishedAt)))) &&
    (p.vocabularyPractice===undefined||dict(p.vocabularyPractice,(v,k)=>/^(IT-)?(A1|A2|B1|B2|C1|C2)-U\d+:\d+:(recall|cloze)$/.test(k)&&object(v)&&typeof v.correct==='boolean'&&timestamp(v.at)&&integer(v.mistakes,10000))) &&
    (p.practiceResults===undefined||dict(p.practiceResults,(v,k)=>/^(IT-)?(A1|A2|B1|B2|C1|C2)-U\d+:\d+$/.test(k)&&object(v)&&typeof v.correct==='boolean'&&typeof v.at==='string'&&v.at.length===24&&Number.isFinite(Date.parse(v.at))&&integer(v.mistakes,10000))) &&
    (p.studyEvents===undefined||dict(p.studyEvents,(v,k)=>/^[a-f0-9-]{36}:\d{4}-\d{2}-\d{2}$/i.test(k)&&object(v)&&date(v.day)&&k.endsWith(':'+v.day)&&integer(v.seconds,86400)&&v.seconds>0)) &&
    (p.studyRemainderSeconds===undefined||integer(p.studyRemainderSeconds,59)) && (p.dailyRemainderSeconds===undefined||dict(p.dailyRemainderSeconds,(v,k)=>date(k)&&integer(v,59))) &&
    (p.rewardedExercises===undefined || dict(p.rewardedExercises,(v,k)=>v===true && /^(IT-)?(A1|A2|B1|B2|C1|C2)-U\d+:\d+$/.test(k)));
}
export function validRevision(value) { return Number.isSafeInteger(value) && value>=0; }
