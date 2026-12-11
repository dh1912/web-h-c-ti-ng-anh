import {useState} from 'react';
import {practiceQueue,recordVocabularyPractice,vocabularyBank} from '../utils/vocabulary-practice.js';
import {matchesAnswer} from '../utils/answer-matching.js';
export default function VocabularyPractice({level,progress,setProgress}){
 const [queue,setQueue]=useState([]),[index,setIndex]=useState(0),[answer,setAnswer]=useState(''),[checked,setChecked]=useState(null),[correctCount,setCorrectCount]=useState(0);
 const item=queue[index],size=vocabularyBank(level).length;
 const start=()=>{setQueue(practiceQueue(level,progress));setIndex(0);setAnswer('');setChecked(null);setCorrectCount(0);};
 const check=e=>{e.preventDefault();if(!item||!answer.trim()||checked!==null)return;const correct=matchesAnswer(answer,item);setChecked(correct);setCorrectCount(n=>n+Number(correct));setProgress(p=>recordVocabularyPractice(p,item,answer));};
 const next=()=>{setIndex(i=>i+1);setAnswer('');setChecked(null);};
 return <section className="vocabulary-practice"><h3>Luyện từ vựng theo điểm yếu</h3><p>{size} câu luyện bổ sung ở cấp độ này. Ưu tiên câu sai, câu chưa luyện và từ khó. Không cộng XP.</p>
 {!item?<><button className="primary-button" onClick={start} disabled={!size}>{queue.length?'Luyện tiếp':'Bắt đầu luyện từ vựng'}</button>{queue.length>0&&<p role="status">Kết quả từ vựng: {correctCount}/{queue.length} câu đúng.</p>}</>:<form onSubmit={check}><p>Câu {index+1}/{queue.length}: {item.prompt}</p><label>Đáp án luyện từ vựng<input className="exercise-input" value={answer} onChange={e=>setAnswer(e.target.value)} disabled={checked!==null} autoComplete="off" maxLength={200}/></label>
 {checked===null?<button type="submit" className="primary-button" disabled={!answer.trim()}>Kiểm tra từ vựng</button>:<><p role="status">{checked?'Chính xác!':'Chưa đúng. Đáp án: '+item.answer} · Ví dụ: {item.example}</p><button type="button" className="primary-button" onClick={next}>Từ tiếp theo</button></>}
 <button type="button" className="secondary-button" onClick={()=>{setQueue([]);setIndex(0);setAnswer('');setChecked(null);}}>Dừng luyện</button></form>}</section>;
}
