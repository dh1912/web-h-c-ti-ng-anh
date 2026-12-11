import {useState} from 'react';
import {accountSecurityRequest} from '../utils/auth.js';
export function IndependentExam({account}){
 const [exam,setExam]=useState(null),[answers,setAnswers]=useState({}),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const start=async()=>{setBusy(true);setError('');try{const data=await accountSecurityRequest('exam-start',{email:account.email});setExam(data);setAnswers({});setResult(null);}catch(e){setError(e.message);}finally{setBusy(false);}};
 const submit=async()=>{setBusy(true);setError('');try{setResult(await accountSecurityRequest('exam-submit',{email:account.email,examId:exam.examId,answers:exam.questions.map(q=>answers[q.id])}));}catch(e){setError(e.message);}finally{setBusy(false);}};
 return <section className="account-security"><h3>Kiểm tra độc lập</h3><p>12 câu, 20 phút. Máy chủ chấm điểm sau khi nộp; không có gợi ý hoặc đáp án gửi đến trình duyệt. Không phải chứng chỉ CEFR.</p>
 {!exam||result?<button className="primary-button" disabled={busy} onClick={start}>{result?'Làm bài mới':'Bắt đầu kiểm tra độc lập'}</button>:<div className="exam-questions"><p>Hạn nộp: {new Date(exam.expiresAt).toLocaleTimeString('vi-VN')}</p>{exam.questions.map((q,i)=><fieldset key={q.id}><legend>{i+1}. {q.prompt}</legend>{q.options.map((option,index)=><label key={index}><input type="radio" name={'exam-'+q.id} checked={answers[q.id]===index} onChange={()=>setAnswers(a=>({...a,[q.id]:index}))}/>{option}</label>)}</fieldset>)}<button className="primary-button" disabled={busy||Object.keys(answers).length!==exam.questions.length} onClick={submit}>Nộp bài kiểm tra</button></div>}
 {result&&<p role="status">Điểm xác minh: {result.score}% ({result.total} câu).</p>}{error&&<p role="alert">{error}</p>}</section>;
}
