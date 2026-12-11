import {useState} from 'react';
import {matchesAnswer} from '../utils/answer-matching.js';
import {capstoneQuestions,recordPractice} from '../utils/learning-engine.js';
import {recordCapstone,capstoneStats} from '../utils/capstone-history.js';
export default function CapstonePractice({level,track,progress,setProgress}){
 const [quiz,setQuiz]=useState(null),[index,setIndex]=useState(0),[answer,setAnswer]=useState(''),[score,setScore]=useState(0);
 const stats=capstoneStats(progress.capstoneHistory,track,level.id);
 const start=()=>{setQuiz({id:globalThis.crypto.randomUUID(),questions:capstoneQuestions(level)});setIndex(0);setScore(0);setAnswer('');};
 const current=quiz?.questions[index];
 const advance=e=>{
  e.preventDefault();if(!current||!answer.trim())return;
  const correct=matchesAnswer(answer,current.exercise),nextScore=score+Number(correct),finished=index+1===quiz.questions.length;
  const at=new Date().toISOString();
  setProgress(p=>{
   const updated=recordPractice(p,current.unit.id,current.unit.exercises.indexOf(current.exercise),correct,at);
   return finished?recordCapstone(updated,{id:quiz.id,track,band:level.id,correct:nextScore,total:quiz.questions.length,finishedAt:at}):updated;
  });
  setScore(nextScore);setIndex(i=>i+1);setAnswer('');
 };
 return <section className="capstone-practice"><h3>Ôn cuối cấp (luyện tập)</h3><p>Đề luyện tập từ giáo trình, không cấp chứng chỉ hoặc XP.</p><p>{stats.count} lượt đã hoàn thành · Điểm tốt nhất: {stats.best===null?'—':stats.best+'%'}</p>{stats.latest&&<p>Gần nhất: {stats.latest.correct}/{stats.latest.total} câu đúng</p>}
 {!current?<><button className="primary-button" onClick={start}>Bắt đầu ôn cuối cấp</button>{quiz&&<p role="status">Kết quả luyện tập: {score}/{quiz.questions.length} câu đúng.</p>}</>:<form onSubmit={advance}><p>Câu {index+1}/{quiz.questions.length}: {current.exercise.prompt}</p>{current.exercise.options?.map(o=><button type="button" key={o} className="secondary-button" aria-pressed={answer===o} onClick={()=>setAnswer(o)}>{o}</button>)}<input className="exercise-input" aria-label="Đáp án cuối cấp" value={answer} onChange={e=>setAnswer(e.target.value)}/><button className="primary-button" type="submit" disabled={!answer.trim()}>Câu tiếp theo</button><button type="button" className="secondary-button" onClick={()=>setQuiz(null)}>Dừng ôn cuối cấp</button></form>}</section>;
}
