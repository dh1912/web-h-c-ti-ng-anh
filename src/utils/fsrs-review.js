import {fsrs,createEmptyCard,Rating} from 'ts-fsrs';
export const retentionOptions=[85,90,95];
const schedulers=new Map(retentionOptions.map(value=>[value,fsrs({request_retention:value/100,enable_short_term:false,enable_fuzz:false,maximum_interval:36500})]));
const day=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export function scheduleReview(old={},quality=4,now=new Date(),retention=90){
 const rating=quality<=1?Rating.Again:quality===2?Rating.Hard:quality===3?Rating.Good:Rating.Easy;
 const previous=old.fsrsCard;
 const card=previous?{...previous,due:new Date(previous.due),last_review:new Date(previous.last_review)}:createEmptyCard(now);
 const next=(schedulers.get(retention)||schedulers.get(90)).next(card,now,rating).card;
 return {interval:Math.max(1,next.scheduled_days),repetitions:Math.min(10000,(old.repetitions||0)+1),due:day(next.due),lastReviewed:day(now),fsrsCard:{...next,due:next.due.toISOString(),last_review:next.last_review.toISOString()}};
}
export function mergeRetention(local,remote){
 return local&&(!remote||local.at>remote.at)?local:remote;
}
