import {learningStatistics} from './learning-stats.js';
import {practiceSummary} from './learning-engine.js';
export function dailyLearningPlan(progress,levels,date=new Date()){
 const stats=learningStatistics(progress,date),summary=practiceSummary(progress,levels);
 const remaining=Math.max(0,progress.dailyGoal-stats.todayMinutes);
 const weak=Object.entries(summary.skills).filter(([,s])=>s.total>=3).sort((a,b)=>a[1].correct/a[1].total-b[1].correct/b[1].total||b[1].total-a[1].total)[0];
 const review=Math.min(remaining,stats.reviewDue?Math.max(1,Math.ceil(remaining*.35)):0);
 const practice=Math.min(remaining-review,weak&&weak[1].correct/weak[1].total<.8?Math.ceil(remaining*.3):0);
 return {remaining,review,practice,lesson:remaining-review-practice,weakSkill:practice?weak[0]:null,due:stats.reviewDue};
}
