import {useEffect,useRef,useState} from 'react';
import {transcriptMatch,writingChecklist,recordSkillPractice} from '../utils/skill-practice.js';
import scenarios from '../data/skill-scenarios.json';
import WritingFeedback from './WritingFeedback.jsx';
import {wordAlignment} from '../utils/extended-skills.js';
import {speak,stopSpeech} from '../utils/speech.js';
const labels={reading:'Đọc hiểu',listening:'Nghe hiểu',speaking:'Luyện nói',writing:'Luyện viết'};
export default function SkillStudio({track,band,progress,setProgress}){
 const lesson=scenarios.find(s=>s.track===track&&s.band===band);
 const [skill,setSkill]=useState('reading'),[choice,setChoice]=useState(null),[feedback,setFeedback]=useState(''),[showText,setShowText]=useState(false),[rate,setRate]=useState('0.85'),[accent,setAccent]=useState('en-US'),[draft,setDraft]=useState(''),[checked,setChecked]=useState(null),[listening,setListening]=useState(false),[alignment,setAlignment]=useState(null);
 const recognitionRef=useRef(null);
 const alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;recognitionRef.current?.abort();stopSpeech();};},[]);
 const record=score=>setProgress(p=>recordSkillPractice(p,lesson.id,skill,score));
 const switchSkill=next=>{const old=recognitionRef.current;recognitionRef.current=null;old?.abort();stopSpeech();setListening(false);setAlignment(null);setSkill(next);setChoice(null);setFeedback('');setChecked(null);setShowText(false);};
 const check=()=>{const correct=choice===lesson[skill].answer;record(correct?100:0);setFeedback(correct?'Chính xác!':'Chưa đúng. Đáp án: '+lesson[skill].options[lesson[skill].answer]);};
 const play=text=>{if(!speak(text,Number(rate),accent))setFeedback('Trình duyệt chưa hỗ trợ đọc văn bản.');};
 const start=()=>{
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Recognition){setFeedback('Thiết bị chưa hỗ trợ nhận dạng giọng nói. Bạn vẫn có thể nghe câu mẫu.');return;}
  try{
   setAlignment(null);const r=new Recognition();recognitionRef.current=r;r.lang=accent;r.interimResults=false;
   r.onresult=e=>{if(!alive.current||recognitionRef.current!==r)return;const heard=e.results[0][0].transcript,score=transcriptMatch(lesson.speaking,heard);record(score);setAlignment(wordAlignment(lesson.speaking,heard));setFeedback('Nhận dạng: '+heard+' · Độ khớp từ: '+score+'%.');};
   r.onerror=()=>{if(alive.current&&recognitionRef.current===r)setFeedback('Không nhận được giọng nói. Kiểm tra quyền microphone hoặc thử lại.');};
   r.onend=()=>{if(alive.current&&recognitionRef.current===r){recognitionRef.current=null;setListening(false);}};
   r.start();setListening(true);
  }catch{recognitionRef.current=null;setListening(false);setFeedback('Không thể bắt đầu nhận dạng giọng nói.');}
 };
 const assess=e=>{e.preventDefault();const result=writingChecklist(draft,lesson.writing.minWords);setChecked(result);};
 const objective=skill==='reading'||skill==='listening';
 return <section className="skill-studio" aria-label="Phòng luyện bốn kỹ năng">
 <h3>Phòng luyện bốn kỹ năng</h3><p>{lesson.title} · {band} · {track==='it'?'IT English':'General English'}</p>
 <div className="studio-tabs">{Object.entries(labels).map(([key,label])=><button type="button" key={key} aria-pressed={skill===key} className="secondary-button" onClick={()=>switchSkill(key)}>{label}</button>)}</div>
 <p className="quiet-hint">Luyện tập bổ sung, không cấp chứng chỉ hoặc XP. Kết quả gần nhất: {progress.skillPractice?.[lesson.id+':'+skill]?.score??'—'}{progress.skillPractice?.[lesson.id+':'+skill]?'%':''}</p>
 {(skill==='listening'||skill==='speaking')&&<div className="studio-settings"><label>Giọng mẫu<select value={accent} onChange={e=>setAccent(e.target.value)}><option value="en-US">Mỹ</option><option value="en-GB">Anh</option></select></label><label>Tốc độ nghe<select value={rate} onChange={e=>setRate(e.target.value)}><option value="0.65">Chậm</option><option value="0.85">Vừa</option><option value="1">Tự nhiên</option></select></label></div>}
 {skill==='reading'&&<p className="studio-passage" lang="en">{lesson.reading.text}</p>}
 {skill==='listening'&&<><p>Nghe hội thoại trước khi trả lời. Giọng đọc tổng hợp, tùy thiết bị.</p><div className="studio-actions"><button className="primary-button" onClick={()=>play(lesson.listening.dialogue.map(x=>x.speaker+': '+x.text).join(' '))}>Nghe hội thoại</button><button className="secondary-button" onClick={stopSpeech}>Dừng nghe</button><button className="secondary-button" aria-expanded={showText} onClick={()=>setShowText(x=>!x)}>{showText?'Ẩn bản chép lời':'Hiện bản chép lời'}</button></div>{showText&&<div className="studio-passage" lang="en">{lesson.listening.dialogue.map((line,i)=><p key={i}><strong>{line.speaker}:</strong> {line.text}</p>)}</div>}</>}
 {objective&&<fieldset className="studio-question"><legend>{lesson[skill].prompt}</legend>{lesson[skill].options.map((option,i)=><label key={i}><input type="radio" name={'studio-'+lesson.id+'-'+skill} checked={choice===i} onChange={()=>{setChoice(i);setFeedback('');}}/>{option}</label>)}<button type="button" className="primary-button" disabled={choice===null} onClick={check}>Kiểm tra kỹ năng</button></fieldset>}
 {skill==='speaking'&&<><p lang="en" className="studio-passage">{lesson.speaking}</p><p className="quiet-hint">Chỉ so sánh văn bản được nhận dạng với câu mẫu, không đánh giá âm vị, trọng âm hoặc độ trôi chảy. Dịch vụ nhận dạng của trình duyệt có thể xử lý âm thanh trực tuyến.</p><div className="studio-actions"><button className="secondary-button" onClick={()=>play(lesson.speaking)}>Nghe câu mẫu kỹ năng</button><button className="primary-button" disabled={listening} onClick={start}>Nhận dạng câu nói</button>{listening&&<button className="secondary-button" onClick={()=>recognitionRef.current?.stop()}>Dừng nhận dạng</button>}</div>{alignment&&<div aria-label="Đối chiếu từ nhận dạng"><h5>Đối chiếu từng từ</h5><p className="quiet-hint">Gợi ý dựa trên văn bản nhận dạng, không phải lỗi phát âm đã xác minh.</p><ul>{alignment.map((item,i)=><li key={i}>{item.kind==='match'?'Khớp: '+item.expected:item.kind==='missing'?'Thiếu: '+item.expected:item.kind==='extra'?'Thừa: '+item.heard:'Mẫu: '+item.expected+' · Nhận dạng: '+item.heard}</li>)}</ul></div>}</> }
 {skill==='writing'&&<form onSubmit={assess}><p lang="en">{lesson.writing.prompt}</p><p>Tiêu chí tự đánh giá nội dung: {lesson.writing.criteria.join(' · ')}.</p><label>Bài viết kỹ năng<textarea rows={5} value={draft} onChange={e=>{setDraft(e.target.value);setChecked(null);}} maxLength={8000}/></label><button className="primary-button" disabled={!draft.trim()} type="submit">Kiểm tra hình thức bài viết</button>{checked&&<div role="status"><p>{checked.count}/{checked.minWords} từ mục tiêu.</p><p>{checked.lengthMet?'Đạt':'Chưa đạt'} độ dài · {checked.capitalized?'Có':'Thiếu'} viết hoa đầu bài · {checked.punctuated?'Có':'Thiếu'} dấu kết câu.</p><p>Đây là kiểm tra hình thức, chưa chấm ngữ pháp, nội dung hoặc CEFR. Kiểm tra hình thức này không gửi bài viết lên dịch vụ AI.</p></div>}<WritingFeedback key={draft} scenario={lesson} draft={draft} progress={progress} setProgress={setProgress}/></form>}
 {feedback&&<p role="status">{feedback}</p>}
 </section>;
}
