import LearningLab from '../features/LearningLab.jsx';
import {scheduleReview} from '../utils/fsrs-review.js';
import {nextPlacementQuestion,recordPractice,dueVocabulary} from '../utils/learning-engine.js';
import Modal from './ui/Modal.jsx';
import {submitOrQueueActivity} from '../utils/activity-outbox.js';
import {matchesAnswer} from '../utils/answer-matching.js';
import {currentStreak,learningStatistics} from '../utils/learning-stats.js';
import {questionBank} from '../data/placement-bank.js';
import {placementProfile} from '../utils/placement-irt.js';
import itCourse from '../data/it-course.json';
import { useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, AudioLines, BookOpen, Check, CheckCircle2, Clock3, Headphones, Lightbulb, LockKeyhole, Mic, RotateCcw, Send, Settings, Sparkles, Trophy, Volume2, X } from 'lucide-react';
import { CEFR_COURSE } from '../data/course-data.js';
import { recommendLevel, wordMatchScore } from '../utils/learning-algorithms.js';
import {queueLesson,acknowledgeLesson,acknowledgeActivity} from '../utils/offline-store.js';
import {isRetryable} from '../utils/sync-journal.js';
import { addStudy, eligibleUnit, rewardExercise, extendedLessonXp, submitLessonGrade } from '../utils/progress.js';
import {speak} from '../utils/speech.js';


export function PlacementTest({ onComplete, onClose, serverEmail }) {

  const [pool]=useState(()=>{
    const items=questionBank.map(({prompt,options,answer,hint,level},id)=>[prompt,options,answer,hint,level,id]);
    for(let i=items.length-1;i>0;i--){const random=new Uint32Array(1);globalThis.crypto.getRandomValues(random);const j=random[0]%(i+1);[items[i],items[j]]=[items[j],items[i]];}return items;
  });
  const total=20;
  const [questions,setQuestions]=useState(()=>[nextPlacementQuestion(pool,[],false,total)]);
  const [index, setIndex] = useState(0); const [answers, setAnswers] = useState([]); const [picked, setPicked] = useState(null);
  const [placementBusy,setPlacementBusy]=useState(false);const [placementError,setPlacementError]=useState('');
  const question = questions[index];
  const choose = (option) => { if (picked !== null) return; setPicked(option); setAnswers((previous) => [...previous.slice(0, index), option]); };
  const next = async () => { if(placementBusy)return; if (index < total - 1) { const selected=nextPlacementQuestion(pool,questions,picked===questions[index][2],total,[...answers.slice(0,index),picked].map((choice,i)=>choice===questions[i][2])); if(!selected){setPlacementError('Không đủ câu hỏi phù hợp.');return;}setQuestions(q=>[...q,selected]); setIndex(index + 1); setPicked(null); return; } const finalAnswers = [...answers.slice(0, index), picked]; const profile = placementProfile(questions, finalAnswers); const score = finalAnswers.reduce((sum, answer, i) => sum + (answer === questions[i][2] ? 1 : 0), 0); if(serverEmail){setPlacementBusy(true);setPlacementError('');try{const grade=await submitOrQueueActivity(serverEmail,'placement-grade',{answers:questions.map((q,i)=>({id:q[5],choice:finalAnswers[i]}))},{deferAck:true});if(grade.queued){window.dispatchEvent(new Event('lingua-lesson-queued'));onClose();return;}const persisted=await onComplete(grade.level,grade.score,grade.total,grade.xp,grade.eventId,profile);if(grade.stored){if(persisted)await acknowledgeActivity({email:serverEmail},grade.eventId).catch(()=>{});else window.dispatchEvent(new Event('lingua-lesson-queued'));}}catch(error){setPlacementError(error.message+' Bài kiểm tra chưa được xác nhận. Vui lòng thử lại.');}finally{setPlacementBusy(false);}return;}onComplete(recommendLevel(questions,finalAnswers), score, questions.length, undefined, undefined, profile); };
  if (!questions.length) return <Modal title="Bài kiểm tra xếp lớp" onClose={onClose}><p>Đang tạo bộ câu hỏi…</p></Modal>;
  return <Modal title="Bài kiểm tra xếp lớp" onClose={onClose}><div className="quiz-progress-row"><span>Câu {index + 1} / {total}</span><strong>{Math.round((index / total) * 100)}%</strong></div><div className="quiz-progress"><i style={{ width: `${(index / total) * 100}%` }} /></div><p className="quiz-prompt">{question[0]}</p><div className="answer-list">{question[1].map((answer, option) => <button key={answer} onClick={() => choose(option)} className={`answer-option ${picked === option ? (option === question[2] ? 'answer-correct' : 'answer-wrong') : ''}`}>{answer}{picked === option && <span>{option === question[2] ? '✓' : '×'}</span>}</button>)}</div>{picked !== null && <div className="feedback-box"><Lightbulb size={16} /><span>{question[3]}</span></div>}<div className="modal-actions"><span className="quiet-hint">Đề thích ứng thử nghiệm; kết quả chỉ mang tính gợi ý. Chọn đáp án để tiếp tục</span>{placementError&&<p role="alert">{placementError}</p>}<button className="primary-button" disabled={picked === null||placementBusy} onClick={next}>{index === total - 1 ? 'Xem kết quả' : 'Câu tiếp theo'} <ArrowRight size={16} /></button></div></Modal>;
}


function PlacementDiagnostics({profile}) {
  return <section aria-label="Phân tích kết quả xếp lớp" className="panel">
    <h3>Phân tích theo cấp độ</h3>
    <table><caption>Số câu đúng theo từng nhóm</caption><thead><tr><th scope="col">Cấp</th><th scope="col">Câu đúng</th></tr></thead>
      <tbody>{profile.bands.map(row=><tr key={row.band}><th scope="row">{row.band}</th><td>{row.correct}/{row.total}</td></tr>)}</tbody>
    </table>
    <p>Ước lượng Rasch thử nghiệm: θ = {profile.theta.toFixed(2)}; sai số chuẩn = {profile.standardError.toFixed(2)}.</p>
    <small>Độ khó chưa được hiệu chuẩn bằng dữ liệu học viên. Kết quả chỉ hỗ trợ tự đánh giá, không thay thế chứng chỉ hoặc xác nhận năng lực CEFR.</small>
  </section>;
}

export function PlacementResult({ level, score, total, profile, onClose, onLearn }) {
  return <Modal title="Kết quả bài kiểm tra" onClose={onClose}><div className="result-hero"><span className="result-icon"><Trophy size={26} /></span><span className="eyebrow muted-eyebrow">CẤP ĐỘ GỢI Ý</span><strong>{level}</strong><b>{CEFR_COURSE.find((item) => item.id === level)?.name}</b><span>{score}/{total} câu đúng · Gợi ý dựa trên nhóm câu hỏi từng cấp độ, không phải chứng chỉ CEFR</span></div>{profile&&<PlacementDiagnostics profile={profile}/>}<div className="feedback-box"><Lightbulb size={16} /><span>Bạn có thể làm quen với Unit 1 ở cấp độ {level}. Hãy chọn bất kỳ cấp độ nào phù hợp với mục tiêu của mình.</span></div><div className="modal-actions"><button className="secondary-button" onClick={onClose}>Để sau</button><button className="primary-button" onClick={onLearn}>Bắt đầu học <ArrowRight size={16} /></button></div></Modal>;
}

export function LessonModal({ level, unit, progress, setProgress, onClose, serverEmail }) {
  const [step, setStep] = useState(0); const [answer, setAnswer] = useState(''); const [result, setResult] = useState(null); const [heard, setHeard] = useState(null); const [correctCount, setCorrectCount] = useState(0);
  const wrongCountRef = useRef(0);
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [attemptedQuestions, setAttemptedQuestions] = useState(new Set());
  const firstAnswers = useRef([]);
  const attemptId = useRef(null);
  const saving = useRef(false);
  const [verifiedScore,setVerifiedScore] = useState(null);
  const [gradeError,setGradeError] = useState('');
  const [queued,setQueued]=useState(false);
  const [gradeBusy,setGradeBusy] = useState(false);
  const finalScore = verifiedScore ?? Math.round((correctCount / unit.exercises.length) * 100);
  const exercise = unit.exercises[exerciseIndex];

  const nextExercise = async () => {
    if (saving.current) return;
    if (exerciseIndex >= unit.exercises.length - 1) {
      let score=finalScore, serverXp, stored=false;
      if(serverEmail){
        saving.current=true; setGradeBusy(true); setGradeError('');
        const owner={email:serverEmail};
        try { attemptId.current ??= globalThis.crypto.randomUUID();const attempt={attemptId:attemptId.current,unitId:unit.id,answers:[...firstAnswers.current]};try{await queueLesson(owner,attempt);stored=true;}catch{/* Online submission can still proceed. */}const grade=await submitLessonGrade(serverEmail,unit.id,attempt.answers,attempt.attemptId);score=grade.score;serverXp=grade.xp;setVerifiedScore(score); }
        catch(error){if(stored&&(isRetryable(error)||error.status===401)){setQueued(true);setStep(4);window.dispatchEvent(new Event('lingua-lesson-queued'));return;}setGradeError(error.message);if(stored)window.dispatchEvent(new Event('lingua-lesson-queued'));return;}
        finally{if(serverXp===undefined){saving.current=false;setGradeBusy(false);}}
      }
      const persisted=await setProgress((previous) => {
        const updated = Math.max(previous.unitScores[unit.id] || 0, score);
        const alreadyCompleted = previous.completedUnits.includes(unit.id);
        return { ...addStudy(previous, 0), xp: serverEmail ? Math.max(previous.xp,serverXp??0) : previous.xp + (unit.exercises.length>5?extendedLessonXp(previous.unitScores[unit.id],updated):0) + (!alreadyCompleted && updated >= 70 ? 25 : 0), unitScores: { ...previous.unitScores, [unit.id]: updated }, completedUnits: updated >= 70 ? [...new Set([...previous.completedUnits, unit.id])] : previous.completedUnits, learnedWords:updated>=70?[...new Set([...previous.learnedWords,...unit.vocabulary.map(w=>w[0])])]:previous.learnedWords, scores: [...previous.scores, { date: new Date().toLocaleDateString('vi-VN'), score, mistakes: wrongCountRef.current }] };
      },{requireDurable:Boolean(serverEmail)});
      if(serverEmail){
        if(persisted&&stored)await acknowledgeLesson({email:serverEmail},attemptId.current).catch(()=>{});
        if(!persisted){if(stored){setQueued(true);window.dispatchEvent(new Event('lingua-lesson-queued'));}else setGradeError('Điểm đã xác minh nhưng chưa thể lưu trên thiết bị.');}
        saving.current=false;setGradeBusy(false);
      }
      setStep(4);
      return;
    }
    setExerciseIndex((index) => index + 1);
    setAnswer(''); setResult(null); setHeard(null);
  };
  const submit = () => {
    const correct = matchesAnswer(answer,exercise); setResult(correct);
    const firstAttempt = !attemptedQuestions.has(exerciseIndex);
    if (firstAttempt){firstAnswers.current[exerciseIndex]=answer;setProgress(p=>recordPractice(p,unit.id,exerciseIndex,correct));}
    if (correct && firstAttempt) setCorrectCount((count) => count + 1);
    setAttemptedQuestions((previous) => new Set(previous).add(exerciseIndex));
    if (correct && firstAttempt) { setProgress((previous) => ({ ...(serverEmail || unit.exercises.length>5 ? addStudy(previous,0) : rewardExercise(addStudy(previous, 0), unit.id, exerciseIndex)), learnedWords: previous.learnedWords })); }
    else if (!correct) { wrongCountRef.current += 1; }
  };
  const grade = (event) => { event.preventDefault(); if (!answer.trim()) return; if (result === true) nextExercise(); else if (result === false && exercise.type === 'choice') { setAnswer(''); setResult(null); } else if (result === null) submit(); };
  const lookup = (word) => { const entry = unit.vocabulary.find((item) => item[0].toLowerCase() === word.toLowerCase().replace(/[.,!?]/g, '')); return entry ? `${entry[0]} ${entry[1]} — ${entry[2]}` : `${word}: nhấn vào từ vựng trong danh sách để xem nghĩa.`; };
  const handleListen = () => { const ok = speak(exercise.answer); setHeard(ok ? null : 'Trình duyệt này chưa hỗ trợ Web Speech API.'); };
  return <Modal title={`${level.id} · ${unit.title}`} onClose={onClose} wide><div className="lesson-tabs">{['Từ vựng', 'Ngữ pháp', 'Kỹ năng', 'Luyện tập'].map((name, i) => <button key={name} className={step === i ? 'active-lesson-tab' : ''} onClick={() => { setStep(i); setResult(null); }}>{name}</button>)}</div>
    {step === 0 && <div className="lesson-stage"><div className="lesson-stage-head"><span className="eyebrow muted-eyebrow">{unit.vocabulary.length} TỪ VỰNG · {unit.theme}</span>{unit.pronunciation&&<small className="quiet-hint">IPA · Giọng Mỹ</small>}{unit.supplementPronunciation&&<small className="quiet-hint">Từ bổ sung: IPA Mỹ; phần gốc giữ nguyên phiên âm</small>}<button className="sound-button" onClick={() => speak(unit.vocabulary[0][0])}><Volume2 size={16} /> Nghe phát âm</button></div><div className="vocabulary-grid">{unit.vocabulary.map(([word, ipa, meaning, example]) => <article className="vocabulary-card" key={word}><div className="word-heading"><strong>{word}</strong><button className="sound-icon" aria-label={`Phát âm ${word}`} onClick={() => speak(word)}><Volume2 size={15} /></button></div><span className="ipa">{ipa}</span><span className="word-meaning">{meaning}</span><span className="word-example">{example}</span></article>)}</div><button className="primary-button stage-next" onClick={() => setStep(1)}>Tiếp theo: ngữ pháp <ArrowRight size={16} /></button></div>}
    {step === 1 && <div className="lesson-stage"><span className="eyebrow muted-eyebrow">GIẢI THÍCH BẰNG TIẾNG VIỆT</span><h3 className="grammar-title"><BookOpen size={20} /> {unit.grammar.title}</h3><p className="grammar-explanation">{unit.grammar.explanation}</p><div className="example-list">{unit.grammar.examples.map((example) => <div className="example-row" key={example}><span>EN</span><button onClick={() => speak(example)}>{example} <Volume2 size={14} /></button></div>)}</div><button className="primary-button stage-next" onClick={() => setStep(2)}>Tiếp theo: kỹ năng <ArrowRight size={16} /></button></div>}
    {step === 2 && <div className="lesson-stage"><span className="eyebrow muted-eyebrow">NGHE · ĐỌC · NÓI · VIẾT</span><h3 className="grammar-title">Luyện kỹ năng trong ngữ cảnh</h3>{unit.reading && <section className="skill-practice technical-reading"><strong><BookOpen size={18}/> {unit.reading.title}</strong><pre>{unit.reading.code}</pre><p>{unit.reading.explanation}</p></section>}<div className="skill-practice-grid"><section className="skill-practice"><Headphones size={19} /><strong>Nghe & chép chính tả</strong><p>Nghe câu mẫu bằng giọng đọc tiếng Anh trong trình duyệt.</p><button className="secondary-button" onClick={() => speak((unit.exercises.find((e) => e.type === 'listening') || unit.exercises[4])?.answer || unit.grammar.examples[0])}><Volume2 size={15} /> Nghe câu mẫu</button></section><section className="skill-practice"><BookOpen size={19} /><strong>Đọc & tra từ</strong><p className="reading-sentence">{(unit.reading?.code || unit.grammar.examples[0]).split(/(\s+)/).map((word, index) => /^\s+$/.test(word) ? word : <button key={`${word}-${index}`} onClick={() => setHeard(lookup(word))}>{word}</button>)}</p>{heard && <small className="lookup-result">{heard}</small>}</section><section className="skill-practice"><Mic size={19} /><strong>Nói & luyện phát âm</strong><p>Cho phép trình duyệt nhận dạng giọng nói để so sánh câu mẫu. Cần kết nối internet và quyền microphone.</p><SpeechPractice phrase={unit.grammar.examples[0]} /></section><section className="skill-practice"><AudioLines size={19} /><strong>Viết & tự kiểm tra</strong><p>Gõ một câu của riêng bạn bằng tiếng Anh. Bản mẫu sẽ đưa ra gợi ý về dấu câu và viết hoa.</p><WritingPractice /></section></div><button className="primary-button stage-next" onClick={() => { setStep(3); setExerciseIndex(0); setAnswer(''); setResult(null); }}>Bắt đầu {unit.exercises.length} bài tập <ArrowRight size={16} /></button></div>}
    {(step === 3 || step === 4) && <div className="lesson-stage exercise-stage">{step === 4 ? <div className="result-hero"><span className="result-icon"><Trophy size={26} /></span><span className="eyebrow muted-eyebrow">HOÀN THÀNH BÀI HỌC</span><strong>{queued?'Chờ đồng bộ':finalScore+'%'}</strong>{serverEmail && <small>{queued?'Bài làm đã được lưu trên thiết bị. Điểm và XP chỉ được cập nhật sau khi máy chủ xác nhận.':'Điểm và XP bài học đã được máy chủ xác nhận.'}</small>}{gradeError&&<p role="alert">{gradeError}</p>}<b>{queued?'Kết nối lại để gửi bài.':progress.unitScores[unit.id] >= 70 ? 'Bài học tiếp theo đã được mở khóa!' : 'Tiếp tục ôn luyện để đạt 70% mở khóa bài sau.'}</b><button className="primary-button" onClick={onClose}>Hoàn tất <Check size={16} /></button></div> : <><div className="exercise-counter">BÀI TẬP {exerciseIndex + 1} / {unit.exercises.length} <span>{exercise.skill === 'reading' ? 'ĐỌC HIỂU' : exercise.type === 'choice' ? 'TRẮC NGHIỆM' : exercise.type === 'fill' ? 'ĐIỀN TỪ' : exercise.type === 'order' ? 'SẮP XẾP CÂU' : 'NGHE & CHÉP'}</span></div><div className="exercise-progress">{unit.exercises.map((_, i) => <i key={i} className={i < exerciseIndex ? 'exercise-done' : ''} />)}</div><h3 className="exercise-question">{exercise.prompt}</h3>{exercise.type === 'listening' && <button className="listen-button" onClick={handleListen}><Volume2 size={18} /> Nghe câu tiếng Anh</button>}{heard && exercise.type === 'listening' && <p className="error-hint">{heard}</p>}<form onSubmit={grade}>{exercise.type === 'choice' ? <div className="answer-list">{exercise.options.map((option) => <button type="button" className={`answer-option ${answer === option ? 'answer-selected' : ''} ${result !== null && option === exercise.answer ? 'answer-correct' : ''}`} key={option} onClick={() => { if (result === null) setAnswer(option); }}>{option}</button>)}</div> : <input className="exercise-input" autoComplete="off" value={answer} onChange={(event) => { setAnswer(event.target.value); if (result !== null) setResult(null); }} placeholder={exercise.type === 'order' ? 'Nhập câu theo đúng thứ tự…' : exercise.type === 'listening' ? 'Gõ lại câu bạn vừa nghe…' : 'Nhập câu trả lời…'} />}{result !== null && <div className={`feedback-box ${result ? 'correct-feedback' : 'incorrect-feedback'}`}>{result ? <CheckCircle2 size={16} /> : <Lightbulb size={16} />}<span>{result ? 'Chính xác! Giỏi lắm.' : `Chưa đúng. Đáp án: ${exercise.answer}`}</span></div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={() => { setStep(2); setResult(null); }}><ArrowLeft size={15} /> Quay lại</button>{gradeError && <p role="alert" className="error-hint">{gradeError}</p>}<button className="primary-button" type="submit" disabled={!answer.trim() || gradeBusy}>{result === true ? 'Câu tiếp theo' : result === false ? 'Thử lại' : 'Kiểm tra'} <Check size={15} /></button></div></form></>}</div>}
  </Modal>;
}

export function VocabularyReview({ progress, setProgress, onClose, verifiedXp = false, serverEmail }) {
  const words = useMemo(() => [...new Map([...CEFR_COURSE, ...itCourse.levels].flatMap((level) => level.units.flatMap((unit) => unit.vocabulary.map(([word, ipa, meaning, example]) => [word,{ word, ipa, meaning, example, unit: unit.title }])))).values()], []);
  const today = new Date(); const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const due = useMemo(() => dueVocabulary(words,progress,todayKey), [words, progress, todayKey]);
  const [reviewedCount,setReviewedCount]=useState(0); const rated=useRef(new Set()); const [flipped, setFlipped] = useState(false);const [recall,setRecall]=useState('');const [recallBusy,setRecallBusy]=useState(false);const [recallError,setRecallError]=useState('');
  if (!due.length) return <Modal title="Ôn tập từ vựng" onClose={onClose}><div className="empty-reviews"><CheckCircle2 size={38} /><h3>Bạn đã ôn hết từ hôm nay!</h3><p>Quay lại vào ngày mai để tiếp tục ôn theo lịch spaced repetition.</p><button className="primary-button" onClick={onClose}>Đóng</button></div></Modal>;
  const word = due[0];
  const rate = async (quality) => { if(rated.current.has(word.word)||recallBusy)return;let serverXp,verified; if(serverEmail&&quality>=3){setRecallBusy(true);setRecallError('');try{const result=await submitOrQueueActivity(serverEmail,'review-recall',{word:word.word,answer:recall,quality},{deferAck:true});if(result.queued){window.dispatchEvent(new Event('lingua-lesson-queued'));onClose();return;}if(!result.correct){if(result.stored)await acknowledgeActivity({email:serverEmail},result.eventId).catch(()=>{});setRecallError('Chưa khớp từ tiếng Anh. Hãy thử lại hoặc chọn ôn lại sớm.');return;}serverXp=result.xp;verified=result;}catch(error){setRecallError(error.message+' Bạn vẫn có thể chọn ôn lại sớm.');return;}finally{setRecallBusy(false);}} rated.current.add(word.word); setFlipped(false);setRecall('');setRecallError('');setReviewedCount(n=>n+1); const old = progress.reviews[word.word] || {}; const next = scheduleReview(old,quality,new Date(),progress.reviewRetention?.value); const persisted=await setProgress((p) => ({ ...addStudy(p, 0), xp: verifiedXp?Math.max(p.xp,serverXp??0):p.xp+(quality>=3?5:0), learnedWords: [...new Set([...p.learnedWords, word.word])], reviews: { ...p.reviews, [word.word]: { ...next, due: next.due, lastReviewed: todayKey } } }),{requireDurable:Boolean(verified)});if(verified?.stored){if(persisted)await acknowledgeActivity({email:serverEmail},verified.eventId).catch(()=>{});else window.dispatchEvent(new Event('lingua-lesson-queued'));} };
  return <Modal title="Ôn tập từ vựng" onClose={onClose}><div className="review-progress">TỪ {reviewedCount + 1} / {reviewedCount + due.length}<span>FSRS · Ôn theo trí nhớ</span></div><button className={`flashcard ${flipped ? 'flashcard-flipped' : ''}`} onClick={() => setFlipped(!flipped)}><span className="eyebrow muted-eyebrow">{flipped ? 'NGHĨA TIẾNG VIỆT' : word.unit.toUpperCase()}</span>{flipped ? <><strong>{word.meaning}</strong><p>{word.example}</p><span className="ipa">{word.ipa}</span></> : <><strong>{word.word}</strong><span className="ipa">{word.ipa}</span><Volume2 size={20} onClick={(event) => { event.stopPropagation(); speak(word.word); }} /><small>Chạm để xem nghĩa</small></>}</button>{flipped && <form className="review-ratings" onSubmit={(e) => { e.preventDefault(); if (!recallBusy && (!serverEmail || recall.trim())) rate(3); }}><span>Bạn nhớ từ này?</span>{serverEmail&&<label>Nhập lại từ tiếng Anh để nhận XP xác minh<input className="exercise-input" autoComplete="off" value={recall} onChange={e=>setRecall(e.target.value)} maxLength={200}/></label>}{recallError&&<p role="alert">{recallError}</p>}<div><button type="button" disabled={recallBusy} onClick={() => rate(1)}><RotateCcw size={15} /> Ôn lại sớm</button><button type="submit" disabled={recallBusy||(Boolean(serverEmail)&&!recall.trim())}><CheckCircle2 size={15} /> Đã nhớ</button><button type="button" disabled={recallBusy} onClick={()=>rate(2)}>Khó</button><button type="button" disabled={recallBusy||(Boolean(serverEmail)&&!recall.trim())} onClick={()=>rate(4)}>Dễ</button></div></form>}</Modal>;
}

function SpeechPractice({ phrase }) {
  const [state, setState] = useState('');
  const start = () => { const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SpeechRecognition) { setState('Trình duyệt chưa hỗ trợ nhận dạng giọng nói. Hãy dùng Chrome và cho phép microphone.'); return; } const recognition = new SpeechRecognition(); recognition.lang = 'en-US'; recognition.interimResults = false; recognition.onresult = (event) => { const heard = event.results[0][0].transcript; const similarity=wordMatchScore(phrase,heard); setState(`Bạn nói: “${heard}” · Độ khớp chuỗi từ: ${similarity}%. Đây là phản hồi tham khảo, không thay thế đánh giá phát âm chuyên sâu.`); }; recognition.onerror = (event) => setState(`Không nhận được giọng nói (${event.error}). Vui lòng kiểm tra quyền microphone.`); recognition.start(); };
  return <><button className="secondary-button" onClick={start}><Mic size={15} /> Bắt đầu nói</button>{state && <small className="lookup-result">{state}</small>}</>;
}

function WritingPractice() {
  const [text, setText] = useState(''); const [tip, setTip] = useState('');
  return <><textarea className="writing-input" value={text} onChange={(event) => setText(event.target.value)} placeholder="Write a sentence…" rows={2} /><button className="secondary-button" onClick={() => setTip(!text.trim() ? 'Hãy nhập một câu tiếng Anh để nhận gợi ý.' : `${/^[A-Z]/.test(text.trim()) ? '✓ Viết hoa đầu câu.' : 'Gợi ý: viết hoa chữ cái đầu câu.'} ${/[.!?]$/.test(text.trim()) ? '✓ Có dấu câu cuối câu.' : 'Gợi ý: thêm dấu chấm hoặc dấu hỏi ở cuối câu.'}`)}>Nhận gợi ý viết</button>{tip && <small className="lookup-result">{tip}</small>}</>;
}

export function ProgressPage({ progress, setProgress, onPlacement, onReview }) {
  const learned = progress.learnedWords.length; const scores = progress.scores.slice(-7);
  return <section className="feature-page"><div className="feature-title"><span className="eyebrow muted-eyebrow">TỔNG QUAN CÁ NHÂN</span><h2>Tiến độ học tập</h2><p>Theo dõi sự tiến bộ của bạn từng ngày — mỗi phút học đều có giá trị.</p></div><div className="feature-stats"><article><Clock3 /><span>Thời gian học</span><strong>{Math.floor(progress.studyMinutes / 60)}g {progress.studyMinutes % 60}p</strong></article><article><BookOpen /><span>Từ đã học</span><strong>{learned}</strong></article><article><Trophy /><span>Kinh nghiệm</span><strong>{progress.xp} XP</strong></article><article><span className="flame-stat">✳</span><span>Chuỗi học</span><strong>{currentStreak(progress)} ngày</strong></article></div><div className="panel feature-panel"><div className="section-heading"><div><span className="eyebrow muted-eyebrow">KẾT QUẢ GẦN ĐÂY</span><h3>Điểm kiểm tra</h3></div><span className="level-name">{scores.length} bài gần nhất</span></div>{scores.length ? <div className="score-chart">{scores.map((item, index) => <div className="score-column" key={`${index}-${item.date}`}><strong>{item.score}%</strong><i style={{ height: `${Math.max(8, item.score)}%` }} /><span>{item.date}</span></div>)}</div> : <div className="empty-state"><Trophy size={27} /><span>Hoàn thành bài kiểm tra trong unit để xem điểm số tại đây.</span></div>}</div><div className="panel feature-panel"><h3>Thống kê chi tiết</h3><p>Bài đã hoàn thành: {learningStatistics(progress).completed} · Điểm trung bình (điểm cao nhất từng bài): {learningStatistics(progress).averageScore??'—'} · Lịch ôn đến hạn: {learningStatistics(progress).reviewDue} · Hôm nay: {learningStatistics(progress).todayMinutes} phút</p></div><LearningLab progress={progress} setProgress={setProgress}/><div className="feature-actions"><button className="primary-button" onClick={onPlacement}>Làm test xếp lớp <ArrowRight size={16} /></button><button className="secondary-button" onClick={onReview}>Ôn từ đến hạn <AudioLines size={16} /></button></div></section>;
}

export function Roadmap({ progress, onOpenLesson, onPlacement, onLevel, itLevels = [] }) {
  const [branch, setBranch] = useState('General English');
  const [selected, setSelected] = useState(progress.level);
  const levels = branch === 'IT English' ? itLevels : CEFR_COURSE;
  const level = levels.find((item) => item.id === selected) || levels[0];
  const changeBranch = (nextBranch) => {
    const nextLevels = nextBranch === 'IT English' ? itLevels : CEFR_COURSE;
    const nextLevel = nextLevels.find((item) => item.id === selected) || nextLevels[0];
    setBranch(nextBranch);
    setSelected(nextLevel?.id || 'A1');
    if (nextBranch === 'General English') onLevel(nextLevel?.id || 'A1');
  };
  return <section className="feature-page"><div className="feature-title"><span className="eyebrow muted-eyebrow">HỌC THEO KHUNG CEFR</span><h2>Lộ trình học của bạn</h2><p>Mỗi nhánh có 10 unit ở từng cấp, mỗi unit gồm từ vựng, ngữ pháp, kỹ năng và 5–35 bài tập. Đạt 70% để mở khóa unit tiếp theo.</p></div><div className="branch-select"><button className={branch === 'General English' ? 'branch-active' : ''} onClick={() => changeBranch('General English')}><BookOpen size={17}/> General English</button><button className={branch === 'IT English' ? 'branch-active' : ''} onClick={() => changeBranch('IT English')}><span className="terminal-mark">&gt;_</span> IT English <span className="new-tag">IT</span></button></div><div className="roadmap-level-select">{levels.map((item) => <button className={selected === item.id ? 'roadmap-selected' : ''} style={{ '--level': item.color }} key={item.id} onClick={() => { setSelected(item.id); if (branch === 'General English') onLevel(item.id); }}>{item.id}<span>{item.name}</span></button>)}</div><div className="roadmap-header"><div><span className="eyebrow muted-eyebrow">{branch === 'IT English' ? 'IT ENGLISH · ' : ''}CẤP ĐỘ ĐANG HỌC</span><h3>{level.id} · {level.name}</h3></div><button className="secondary-button" onClick={onPlacement}>Làm test xếp lớp</button></div><div className="roadmap-units">{level.units.map((unit, index) => { const unlocked = eligibleUnit(level, unit, progress); const score = progress.unitScores[unit.id] || 0; return <article className={`roadmap-unit ${unlocked ? '' : 'roadmap-locked'}`} key={unit.id}><span className="unit-index">{String(index + 1).padStart(2, '0')}</span><div className="unit-main"><span className="eyebrow muted-eyebrow">UNIT {index + 1} · {unit.theme}</span><strong>{unit.title}</strong><span>{unit.vocabulary.length} từ vựng · 1 chủ điểm ngữ pháp · nghe, đọc, nói, viết</span></div><div className="unit-status">{score > 0 && <span>{score}%</span>}{unlocked ? <button className="primary-button" onClick={() => onOpenLesson(level, unit)}>{score ? 'Tiếp tục' : 'Bắt đầu'} <ArrowRight size={14} /></button> : <span className="locked-label"><LockKeyhole size={14} /> Cần đạt 70% unit trước</span>}</div></article>; })}</div></section>;
}
