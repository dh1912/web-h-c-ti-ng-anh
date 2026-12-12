import {currentStreak} from './learning-stats.js';
import {listOfflineRecords} from './offline-store.js';
import { validProgress } from './progress-validation.js';
export const STORAGE_KEY = 'lingua-progress-v1';
export const initialProgress = { xp: 0, streak: 0, lastStudyDate: null, studyDays: [], studyMinutes: 0, dailyMinutes: {}, dailyGoal: 20, level: 'A1', completedUnits: [], unitScores: {}, learnedWords: [], reviews: {}, placementLevel: null, placementCompleted: false, scores: [], rewardedExercises: {} };
export async function loadRemoteProgress(email) {
  const response = await fetch('/api/progress?action=progress', { credentials: 'include', signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('Không tải được tiến độ.');
  const { progress, revision, email: owner } = await response.json();
  if (owner !== email) throw new Error('Tài khoản đã thay đổi');
  if (!Number.isSafeInteger(revision) || revision < 0) throw new Error('Phiên bản dữ liệu máy chủ không hợp lệ');
  if (progress === null) return { progress: null, revision };
  const merged = { ...initialProgress, ...progress };
  if (!progress || typeof progress !== 'object' || Array.isArray(progress) || !validProgress(merged)) throw new Error('Tiến độ máy chủ không hợp lệ; bản gốc được giữ lại');
  return { progress: merged, revision };
}
export async function submitLearningActivity(email,action,payload){
 const response=await fetch('/api/auth?action='+action,{method:'POST',credentials:'include',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json'},body:JSON.stringify({email,eventId:globalThis.crypto.randomUUID(),...payload})});
 const data=await response.json();
 if(!response.ok||!Number.isSafeInteger(data.xp)||data.xp<0){const e=new Error(data.error||'Không thể xác minh hoạt động.');e.status=response.status;throw e;}
 return data;
}
export async function submitLessonGrade(email,unitId,answers,attemptId) {
  const response=await fetch('/api/auth?action=lesson-grade',{method:'POST',credentials:'include',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json'},body:JSON.stringify({email,unitId,answers,attemptId})});
  const result=await response.json();
  if(!response.ok || !Number.isInteger(result.score)||result.score<0||result.score>100||!Number.isSafeInteger(result.xp)||result.xp<0) {const error=new Error(result.error || 'Không thể chấm điểm trên máy chủ.');error.status=response.status;throw error;}
  return result;
}
export async function saveRemoteProgress(progress, email, revision) {
  const response = await fetch('/api/progress?action=progress', { method: 'PUT', credentials: 'include', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ progress, email, revision }) });
  if (!response.ok) { const error = new Error('Không đồng bộ được tiến độ.'); error.status = response.status; throw error; }
  const result=await response.json();
  if(!Number.isSafeInteger(result.revision)||result.revision<1)throw new Error('Phiên bản đồng bộ không hợp lệ.');
  const canonical={...initialProgress,...(result.progress??{...progress,xp:result.xp??progress.xp})};
  if(!validProgress(canonical))throw new Error('Tiến độ phản hồi không hợp lệ.');
  return {revision:result.revision,progress:canonical};
}
export function progressKey(account) { return account?.email ? STORAGE_KEY + ':' + encodeURIComponent(account.email.trim().toLowerCase()) : STORAGE_KEY + ':guest'; }
export function preserveLocalProgress(account, incoming) {
  try {
    const key = progressKey(account);
    const raw = localStorage.getItem(key);
    if (raw && raw !== JSON.stringify(incoming)) {
      for(let i=0;i<localStorage.length;i++){const existing=localStorage.key(i);if(existing?.startsWith(key+':recovery:')&&localStorage.getItem(existing)===raw)return true;}
      const backup = key + ':recovery:' + Date.now();
      localStorage.setItem(backup, raw);
      if (localStorage.getItem(backup) !== raw) return false;
    }
  } catch { /* Do not remove original data. */ return false; }
  return true;
}
export async function exportProgressBackup(account,current) {
  const key = progressKey(account);
  const records = [];
  try { for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k === key || k === key+':pending-v2' || k?.startsWith(key + ':recovery:') || (!account && k === STORAGE_KEY)) {
      const raw = localStorage.getItem(k);
      try { const parsed=JSON.parse(raw);records.push({ key:k===key+':pending-v2'?key+':recovery:pending':k, progress:k===key+':pending-v2'?parsed.progress:parsed }); } catch { records.push({ key: k, raw }); }
    }
  }
  } catch { /* export in-memory state even when browser storage is unavailable */ }
  const offline=await listOfflineRecords(account).catch(()=>[]);
  for(const r of offline){if(r.progress&&validProgress({...initialProgress,...r.progress}))records.push({key:key+':recovery:indexeddb:'+r.key,progress:{...initialProgress,...r.progress}});else if(r.raw)records.push({key:key+':recovery:indexeddb:'+r.key,raw:r.raw});}
  if(current&&validProgress(current))records.push({key:key+':recovery:current',progress:current});
  const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), records, pendingActivities:offline.filter(r=>r.kind==='activity').map(({eventId,action,payload,createdAt})=>({eventId,action,payload,createdAt})), pendingLessons:offline.filter(r=>r.kind==='lesson').map(({attemptId,unitId,answers,createdAt})=>({attemptId,unitId,answers,createdAt})) }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = 'lingua-progress-backup.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function readBackupRecords(account,text) {
  if(typeof text!=='string'||text.length>5000000)throw new Error('Tệp sao lưu quá lớn.');
  const parsed=JSON.parse(text);
  if(!Array.isArray(parsed.records))throw new Error('Định dạng sao lưu không hợp lệ.');
  const key=progressKey(account);
  return parsed.records.filter(r=>r&&r.progress&&typeof r.progress==='object'&&!Array.isArray(r.progress)&&typeof r.key==='string'&&(r.key===key||r.key.startsWith(key+':recovery:')||(!account&&r.key===STORAGE_KEY)))
    .map(r=>({...r,progress:{...initialProgress,...r.progress}})).filter(r=>validProgress(r.progress));
}
export function loadProgress(account) {
  try { const parsed = { ...initialProgress, ...JSON.parse(localStorage.getItem(progressKey(account)) || '{}') }; return validProgress(parsed) ? parsed : { ...initialProgress }; }
  catch { return { ...initialProgress }; }
}
export function saveProgress(progress, account) {
  try {
    const key=progressKey(account), raw=localStorage.getItem(key);
    if(raw){let valid=false;try{valid=validProgress({...initialProgress,...JSON.parse(raw)});}catch{/* malformed old data */}
      if(!valid&&!preserveLocalProgress(account,progress))return false;
    }
    localStorage.setItem(key,JSON.stringify(progress));return true;
  }catch{return false;}
}
export function dayKey(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
export function addStudy(progress, minutes = 1, date = new Date()) {
  const today = dayKey(date);
  const dailyMinutes = { ...(progress.dailyMinutes || {}), [today]: (progress.dailyMinutes?.[today] || 0) + minutes };
  if (progress.lastStudyDate === today) return { ...progress, streak:currentStreak(progress,date), studyMinutes: progress.studyMinutes + minutes, dailyMinutes };
  const streak = currentStreak({...progress,studyDays:[...progress.studyDays,today],lastStudyDate:today},date);
  return { ...progress, studyMinutes: progress.studyMinutes + minutes, dailyMinutes, streak, lastStudyDate: today, studyDays: [...new Set([...progress.studyDays, today])] };
}
export function recordStudySeconds(progress,seconds,date=new Date(),sessionId) {
  if(!Number.isSafeInteger(seconds)||seconds<=0)return progress;
  const key=dayKey(date);
  const base=addStudy(progress,0,date);
  const total=(base.studyRemainderSeconds||0)+seconds;
  const daily=(base.dailyRemainderSeconds?.[key]||0)+seconds;
  const eventKey=sessionId?sessionId+':'+key:null;
  const studyEvents=eventKey?{...base.studyEvents,[eventKey]:{day:key,seconds:(base.studyEvents?.[eventKey]?.seconds||0)+seconds}}:base.studyEvents;
  return {...base,...(studyEvents?{studyEvents}:{}),studyMinutes:base.studyMinutes+Math.floor(total/60),studyRemainderSeconds:total%60,
    dailyMinutes:{...base.dailyMinutes,[key]:Math.min(1440,(base.dailyMinutes[key]||0)+Math.floor(daily/60))},
    dailyRemainderSeconds:{...base.dailyRemainderSeconds,[key]:daily%60}};
}
export function eligibleUnit(level, unit, progress) {
  const index = level.units.findIndex((item) => item.id === unit.id);
  if (index < 0) return false;
  if (index === 0) return true;
  return (progress.unitScores[level.units[index - 1].id] || 0) >= 70;
}
// Longer assessments award score-based XP on completion, capped at the existing 50 points.
export function extendedLessonXp(previousScore,newScore){const points=s=>Math.floor(Math.max(0,Math.min(100,Number(s)||0))/20)*10;return Math.max(0,points(newScore)-points(previousScore));}
export function rewardExercise(progress, unitId, index) {
  const key = unitId + ':' + index;
  if (progress.rewardedExercises?.[key] || progress.completedUnits.includes(unitId)) return progress;
  return { ...progress, xp: progress.xp + 10, rewardedExercises: { ...progress.rewardedExercises, [key]: true } };
}
export function reviewInterval(quality, previousInterval = 0, repetitions = 0) {
  if (quality < 3) return { interval: 1, repetitions: 0 };
  if (repetitions === 0) return { interval: 1, repetitions: 1 };
  if (repetitions === 1) return { interval: 3, repetitions: 2 };
  return { interval: Math.max(4, Math.round(previousInterval * 2.2)), repetitions: repetitions + 1 };
}