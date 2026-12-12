import {useState} from 'react';
import {accountSecurityRequest} from '../utils/auth.js';
export default function CurriculumAdmin(){
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[filter,setFilter]=useState('');
 const open=async()=>{setBusy(true);setError('');try{setData(await accountSecurityRequest('admin-curriculum'));}catch(e){setData(null);setError(e.message);}finally{setBusy(false);}};
 const rows=data?.units?.filter(u=>[u.id,u.title,u.track,u.band].join(' ').toLowerCase().includes(filter.toLowerCase()))||[];
 return <section className="account-security"><h3>Rà soát giáo trình dành cho quản trị</h3><p>Chỉ đọc, máy chủ kiểm tra quyền. Không truy cập dữ liệu người học hoặc thay đổi giáo trình.</p><button type="button" className="secondary-button" disabled={busy} onClick={open}>Mở báo cáo quản trị</button>{error&&<p role="alert">{error}</p>}{data&&<><p>{data.units.length} unit · {data.entries} mục từ · {data.distinct} từ khác nhau · {data.exercises} bài tập.</p><label>Lọc unit quản trị<input className="exercise-input" value={filter} onChange={e=>setFilter(e.target.value)}/></label><div className="admin-catalog"><table><caption>Danh mục giáo trình (chỉ đọc)</caption><thead><tr><th scope="col">Unit</th><th scope="col">Từ</th><th scope="col">Bài</th><th scope="col">Ví dụ dạng cụm</th></tr></thead><tbody>{rows.map(u=><tr key={u.id}><th scope="row">{u.id} – {u.title}</th><td>{u.vocabulary}</td><td>{u.exercises}</td><td>{u.phraseExamples}</td></tr>)}</tbody></table></div></>}</section>;
}
