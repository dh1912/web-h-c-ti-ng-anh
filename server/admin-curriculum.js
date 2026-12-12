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
export async function listCurriculumDrafts(sql){
 return sql`SELECT DISTINCT ON (unit_id) unit_id AS "unitId",revision,title,note,created_at AS "createdAt" FROM curriculum_draft_revisions ORDER BY unit_id,revision DESC`;
}
export async function saveCurriculumDraft(sql,editorId,draft){
 const {unitId,revision,title,note}=draft;
 const rows=await sql`INSERT INTO curriculum_draft_revisions(unit_id,revision,title,note,editor_id)
 SELECT ${unitId},${revision+1},${title},${note},${editorId}
 WHERE COALESCE((SELECT MAX(revision) FROM curriculum_draft_revisions WHERE unit_id=${unitId}),0)=${revision}
 ON CONFLICT(unit_id,revision) DO NOTHING
 RETURNING unit_id AS "unitId",revision,title,note,created_at AS "createdAt"`;
 return rows[0]||null;
}
