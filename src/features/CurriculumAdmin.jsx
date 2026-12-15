import {useState} from 'react';
import {accountSecurityRequest} from '../utils/auth.js';
function createEditorialContent(base){
 return {
  baseDigest:base.baseDigest,
  vocabulary:base.vocabulary.map((row,index)=>({index,ipa:row[1],meaning:row[2],example:row[3]})),
  exercises:base.exercises.map((row,index)=>row.type==='choice'
   ?{index,prompt:row.prompt,answer:row.answer,options:row.options}
   :{index,prompt:row.prompt,answer:row.answer,acceptedAnswers:[]})
 };
}
export default function CurriculumAdmin({account}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[filter,setFilter]=useState('');
 const [draft,setDraft]=useState(null),[notice,setNotice]=useState('');
 const [history,setHistory]=useState(null),[reason,setReason]=useState(''),[bundle,setBundle]=useState(null);
 const [base,setBase]=useState(null),[contentText,setContentText]=useState('');
 const open=async()=>{
  setBusy(true);setError('');setNotice('');setHistory(null);setBundle(null);setBase(null);setContentText('');
  try{setData(await accountSecurityRequest('admin-curriculum'));setDraft(null);}
  catch(e){setData(null);setDraft(null);setError(e.message);}
  finally{setBusy(false);}
 };
 const edit=unit=>{
  const existing=data.drafts?.find(d=>d.unitId===unit.id);
  setDraft({unitId:unit.id,revision:existing?.revision||0,title:existing?.title||unit.title,note:existing?.note||''});
  setNotice('');setError('');setHistory(null);setReason('');setBase(null);setContentText('');
 };
 const save=async event=>{
  event.preventDefault();setBusy(true);setError('');setNotice('');
  try{
   const {unitId,revision,title,note}=draft;
   const payload={unitId,revision,title,note,email:account.email};
   if(base){
    try{payload.content=JSON.parse(contentText);}catch{throw Error('JSON nội dung không hợp lệ.');}
   }
   const result=await accountSecurityRequest('admin-curriculum-draft',payload);
   setData(previous=>({...previous,drafts:[...(previous.drafts||[]).filter(d=>d.unitId!==result.draft.unitId),result.draft]}));
   setDraft(result.draft);setHistory(null);setBundle(null);setReason('');setNotice('Đã lưu bản nháp. Giáo trình đang học chưa thay đổi.');
  }catch(e){setError(e.message);}finally{setBusy(false);}
 };
 const selected=data?.drafts?.find(d=>d.unitId===draft?.unitId);
 const action=async(kind,payload={})=>{
  setBusy(true);setError('');setNotice('');
  try{
   const result=await accountSecurityRequest('admin-curriculum-'+kind,{email:account.email,...payload});
   if(kind==='base'){
    setBase(result.base);
    setContentText(JSON.stringify(selected?.content||createEditorialContent(result.base),null,2));
   }
   if(kind==='history')setHistory(result.history);
   if(kind==='export')setBundle(result);
   if(kind==='review'){
    setData(previous=>({...previous,drafts:previous.drafts.map(d=>d.unitId===result.review.unitId&&d.revision===result.review.revision?{...d,...result.review}:d)}));
    setHistory(null);setBundle(null);setReason('');setNotice('Đã lưu quyết định duyệt. Chưa xuất bản.');
   }
   return result;
  }catch(e){setError(e.message);}finally{setBusy(false);}
 };
 const rows=data?.units?.filter(u=>[u.id,u.title,u.track,u.band].join(' ').toLowerCase().includes(filter.toLowerCase()))||[];
 return <section className="account-security">
  <h3>Quản trị giáo trình</h3>
  <p>Chỉ quản trị viên có email đã xác minh được truy cập. Bản nháp chưa xuất bản, không thay đổi giáo trình hoặc tiến độ người học.</p>
  <button type="button" className="secondary-button" disabled={busy} onClick={open}>Mở báo cáo quản trị</button>
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {data&&<>
   <p>{data.units.length} unit · {data.entries} mục từ · {data.distinct} từ khác nhau · {data.exercises} bài tập · {data.drafts?.length||0} unit có bản nháp.</p>
   {draft&&<form onSubmit={save} aria-label="Biên tập bản nháp">
    <h4>Bản nháp {draft.unitId} · Phiên bản {draft.revision}</h4>
    <label>Tiêu đề đề xuất<input className="exercise-input" required maxLength={160} disabled={busy} value={draft.title} onChange={e=>setDraft(d=>({...d,title:e.target.value}))}/></label>
    <label>Ghi chú biên tập<textarea className="exercise-input" required maxLength={2000} disabled={busy} value={draft.note} onChange={e=>setDraft(d=>({...d,note:e.target.value}))}/></label>
        <button type="button" className="secondary-button" disabled={busy} onClick={()=>action('base',{unitId:draft.unitId})}>Mở biên tập nội dung</button>
    {base&&<>
     <p>Giữ nguyên vị trí và từ gốc. Chỉ sửa bản nháp, tối đa 40 mục.</p>
     <details><summary>Xem nội dung gốc có chỉ số</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify({vocabulary:base.vocabulary.map((row,index)=>({index,word:row[0],ipa:row[1],meaning:row[2],example:row[3]})),exercises:base.exercises.map((row,index)=>({index,...row}))},null,2)}</pre></details>
     <label>JSON đề xuất nội dung<textarea className="exercise-input" rows={10} value={contentText} disabled={busy} onChange={e=>setContentText(e.target.value)}/></label>
     <p>Vocabulary: index, ipa, meaning, example. Exercises: index, prompt, answer, options (trắc nghiệm) hoặc acceptedAnswers (tự luận, nếu có). Giữ nguyên baseDigest.</p>
    </>}
    <button type="submit" className="primary-button" disabled={busy||!draft.title.trim()||!draft.note.trim()}>Lưu bản nháp</button>
    <button type="button" className="secondary-button" disabled={busy} onClick={()=>setDraft(null)}>Đóng bản nháp</button>
   </form>}
      {selected&&draft&&<section aria-label="Duyệt bản nháp">
    <p>Tiêu đề đã lưu: {selected.title}</p><p>Ghi chú đã lưu: {selected.note}</p><p>Phiên bản đã lưu: {selected.revision} · {selected.decision==='approved'?'Đã duyệt':selected.decision==='rejected'?'Từ chối':'Chờ duyệt'}</p>
    {selected.reason&&<p>{selected.reason}</p>}{selected.content&&<details><summary>Nội dung đã lưu để duyệt</summary><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify(selected.content,null,2)}</pre></details>}
    <button type="button" className="secondary-button" disabled={busy} onClick={()=>action('history',{unitId:selected.unitId})}>Xem lịch sử phiên bản</button>
    {data.canReview&&!selected.decision&&selected.ownDraft&&<p>Bản nháp do bạn tạo cần một người duyệt khác phê duyệt.</p>}
    {data.canReview&&!selected.decision&&!selected.ownDraft&&<>
     <label>Lý do quyết định<textarea className="exercise-input" maxLength={1000} value={reason} disabled={busy} onChange={e=>setReason(e.target.value)}/></label>
     {['approved','rejected'].map(decision=><button key={decision} type="button" className="secondary-button" disabled={busy||!reason.trim()} onClick={()=>action('review',{unitId:selected.unitId,revision:selected.revision,decision,reason})}>{decision==='approved'?'Phê duyệt bản đã lưu':'Từ chối bản đã lưu'}</button>)}
    </>}
    {history&&<ol>{history.map(h=><li key={h.revision}>Phiên bản {h.revision}: {h.title} — {h.decision||'pending'}{h.reason?' · '+h.reason:''}<button type="button" className="secondary-button" disabled={busy} onClick={async()=>{const result=base?{base}:await action('base',{unitId:selected.unitId});if(!result?.base)return;setDraft(d=>({...d,title:h.title,note:h.note}));setBase(result.base);setContentText(JSON.stringify(h.content||createEditorialContent(result.base),null,2));setNotice('Đã nạp phiên bản cũ. Lưu để tạo phiên bản mới, chưa xuất bản.');}}>Nạp phiên bản {h.revision}</button></li>)}</ol>}
   </section>}
   {data.canReview&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>action('export')}>Xem gói đề xuất đã duyệt</button>}
   {bundle&&<><p>Gói có {bundle.proposals.length} đề xuất. Chưa xuất bản.</p><textarea aria-label="Gói đề xuất JSON" className="exercise-input" readOnly value={JSON.stringify(bundle,null,2)}/></>}
   <label>Lọc unit quản trị<input className="exercise-input" value={filter} onChange={e=>setFilter(e.target.value)}/></label>
   <div className="admin-catalog"><table><caption>Danh mục giáo trình</caption>
    <thead><tr><th scope="col">Unit</th><th scope="col">Từ</th><th scope="col">Bài</th><th scope="col">Ví dụ dạng cụm</th><th scope="col">Biên tập</th></tr></thead>
    <tbody>{rows.map(u=><tr key={u.id}><th scope="row">{u.id} – {u.title}</th><td>{u.vocabulary}</td><td>{u.exercises}</td><td>{u.phraseExamples}</td><td><button type="button" className="secondary-button" disabled={busy} aria-label={'Biên tập '+u.id} onClick={()=>edit(u)}>Bản nháp</button></td></tr>)}</tbody>
   </table></div>
  </>}
 </section>;
}
