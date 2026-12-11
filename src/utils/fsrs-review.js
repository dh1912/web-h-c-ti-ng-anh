import {fsrs,createEmptyCard,Rating} from 'ts-fsrs';
const scheduler=fsrs({request_retention:0.9,enable_short_term:false,enable_fuzz:false,maximum_interval:36500});
const day=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export function scheduleReview(old={},quality=4,now=new Date()){
 const rating=quality<=1?Rating.Again:quality===2?Rating.Hard:quality===3?Rating.Good:Rating.Easy;
 // Keep old due dates unchanged until the next review. Old aggregate intervals do not encode an FSRS history.
 const previous=old.fsrsCard;
 const card=previous?{...previous,due:new Date(previous.due),last_review:new Date(previous.last_review)}:createEmptyCard(now);
 const next=scheduler.next(card,now,rating).card;
 return {interval:Math.max(1,next.scheduled_days),repetitions:Math.min(10000,(old.repetitions||0)+1),due:day(next.due),lastReviewed:day(now),fsrsCard:{...next,due:next.due.toISOString(),last_review:next.last_review.toISOString()}};
}
