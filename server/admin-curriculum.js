import general from '../src/data/course.json' with {type:'json'};
import it from '../src/data/it-course.json' with {type:'json'};
export function canInspectCurriculum(email,configured=''){
 if(typeof email!=='string'||typeof configured!=='string')return false;
 const normalized=email.trim().toLowerCase();
 return normalized.includes('@')&&configured.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean).includes(normalized);
}
export function curriculumOverview(){
 const courses=[['general',general],['it',it]];
 const units=courses.flatMap(([track,course])=>course.levels.flatMap(level=>level.units.map(unit=>({track,band:level.id,id:unit.id,title:unit.title,vocabulary:unit.vocabulary.length,exercises:unit.exercises.length,phraseExamples:unit.vocabulary.filter(w=>!/[.!?]$/.test(w[3].trim())).length}))));
 const unique=new Set(courses.flatMap(([,c])=>c.levels.flatMap(l=>l.units.flatMap(u=>u.vocabulary.map(w=>w[0].normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' '))))));
 return {units,distinct:unique.size,entries:units.reduce((n,u)=>n+u.vocabulary,0),exercises:units.reduce((n,u)=>n+u.exercises,0)};
}

const unitIds=new Set(curriculumOverview().units.map(u=>u.id));
export function validateDraft(data){
 if(!data||!unitIds.has(data.unitId)||!Number.isSafeInteger(data.revision)||data.revision<0||data.revision>=2147483647)return null;
 if(typeof data.title!=='string'||typeof data.note!=='string')return null;
 const title=data.title.trim(),note=data.note.trim();
 const hasControl=(text,multiline)=>[...text].some(c=>{const n=c.codePointAt(0);return n===127||(n<32&&!(multiline&&[9,10,13].includes(n)));});
 if(!title||title.length>160||!note||note.length>2000||hasControl(title,false)||hasControl(note,true))return null;
 return {unitId:data.unitId,revision:data.revision,title,note};
}
export async function listCurriculumDrafts(sql,viewerId=null){
 return sql`SELECT DISTINCT ON (d.unit_id) d.unit_id AS "unitId",d.revision,d.title,d.note,d.content,d.created_at AS "createdAt",r.decision,r.reason,(d.editor_id IS NOT DISTINCT FROM ${viewerId}) AS "ownDraft" FROM curriculum_draft_revisions d LEFT JOIN curriculum_draft_reviews r USING(unit_id,revision) ORDER BY d.unit_id,d.revision DESC`;
}
export async function saveCurriculumDraft(sql,editorId,draft){
 const {unitId,revision,title,note,content}=draft;
 const rows=await sql`INSERT INTO curriculum_draft_revisions(unit_id,revision,title,note,editor_id,content)
 SELECT ${unitId},${revision+1},${title},${note},${editorId},COALESCE(${content===undefined?null:JSON.stringify(content)}::jsonb,(SELECT content FROM curriculum_draft_revisions WHERE unit_id=${unitId} AND revision=${revision}))
 WHERE COALESCE((SELECT MAX(revision) FROM curriculum_draft_revisions WHERE unit_id=${unitId}),0)=${revision}
 ON CONFLICT(unit_id,revision) DO NOTHING
 RETURNING unit_id AS "unitId",revision,title,note,content,created_at AS "createdAt",TRUE AS "ownDraft"`;
 return rows[0]||null;
}

export function validateReview(data){
 if(!data||!unitIds.has(data.unitId)||!Number.isSafeInteger(data.revision)||data.revision<1||data.revision>2147483647||!['approved','rejected'].includes(data.decision)||typeof data.reason!=='string')return null;
 const reason=data.reason.trim();
 if(!reason||reason.length>1000||[...reason].some(c=>{const n=c.codePointAt(0);return n===127||(n<32&&![9,10,13].includes(n));}))return null;
 return {unitId:data.unitId,revision:data.revision,decision:data.decision,reason};
}
export async function reviewCurriculumDraft(sql,reviewerId,review){
 const {unitId,revision,decision,reason}=review;
 const rows=await sql`INSERT INTO curriculum_draft_reviews(unit_id,revision,decision,reason,reviewer_id)
 SELECT d.unit_id,d.revision,${decision},${reason},${reviewerId} FROM curriculum_draft_revisions d
 WHERE d.unit_id=${unitId} AND d.revision=${revision} AND d.editor_id<>${reviewerId}
 AND d.revision=(SELECT MAX(revision) FROM curriculum_draft_revisions WHERE unit_id=d.unit_id)
 ON CONFLICT(unit_id,revision) DO NOTHING
 RETURNING unit_id AS "unitId",revision,decision,reason,created_at AS "reviewedAt"`;
 return rows[0]||null;
}
export async function curriculumHistory(sql,unitId){
 if(!unitIds.has(unitId))return null;
 return sql`SELECT d.revision,d.title,d.note,d.content,d.created_at AS "createdAt",r.decision,r.reason,r.created_at AS "reviewedAt"
 FROM curriculum_draft_revisions d LEFT JOIN curriculum_draft_reviews r USING(unit_id,revision)
 WHERE d.unit_id=${unitId} ORDER BY d.revision DESC LIMIT 50`;
}
export async function approvedCurriculumExport(sql){
 return sql`SELECT d.unit_id AS "unitId",d.revision,d.title,d.note,d.content,r.created_at AS "reviewedAt"
 FROM curriculum_draft_revisions d JOIN curriculum_draft_reviews r USING(unit_id,revision)
 WHERE r.decision='approved' AND d.revision=(SELECT MAX(revision) FROM curriculum_draft_revisions WHERE unit_id=d.unit_id)
 ORDER BY d.unit_id`;
}
