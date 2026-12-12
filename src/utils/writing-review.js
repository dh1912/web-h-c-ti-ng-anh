// Formative review only. Evidence must be a literal excerpt of the submitted draft.
export const writingDimensions=['task','organization','grammar','vocabulary'];
export const writingLabels={task:'Đáp ứng đề bài',organization:'Tổ chức ý',grammar:'Ngữ pháp',vocabulary:'Từ vựng'};
export function validWritingDraft(draft){return typeof draft==='string'&&draft.trim().length>=10&&draft.length<=8000;}
export function parseWritingReview(raw,draft){
 if(typeof raw==="string"&&raw.length>24000)return null;
 let value;try{value=typeof raw==='string'?JSON.parse(raw):raw;}catch{return null;}
 if(!value||!Array.isArray(value.criteria)||value.criteria.length!==4||!validWritingDraft(draft))return null;
 const seen=new Set(),criteria=[];
 for(const c of value.criteria){
  if(!c||!writingDimensions.includes(c.id)||seen.has(c.id)||!['strength','improve','uncertain'].includes(c.status)||typeof c.evidence!=='string'||c.evidence.length>300||typeof c.feedback!=='string'||!c.feedback.trim()||c.feedback.length>1000||typeof c.suggestion!=='string'||c.suggestion.length>1000)return null;
  if(c.evidence&&!draft.includes(c.evidence))return null;
  if(c.status==='strength'&&!c.evidence.trim())return null;
  seen.add(c.id);criteria.push({id:c.id,status:c.status,evidence:c.evidence,feedback:c.feedback,suggestion:c.suggestion});
 }
 return {criteria:writingDimensions.map(id=>criteria.find(c=>c.id===id))};
}
export async function requestWritingReview(scenarioId,draft,{signal,fetcher=globalThis.fetch}={}){
 if(!validWritingDraft(draft))throw Error('Bài viết cần từ 10 đến 8.000 ký tự.');
 const response=await fetcher('/api/tutor',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'writing-review',scenarioId,draft}),signal:signal??AbortSignal.timeout(35000)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(data.error||'Dịch vụ nhận xét bài viết chưa khả dụng.');
 const review=parseWritingReview(data.review,draft);
 if(!review||!['openai','gemini'].includes(data.provider))throw Error('Phản hồi AI không hợp lệ.');
 return {...review,provider:data.provider};
}
