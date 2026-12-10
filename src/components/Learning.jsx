import itCourse from '../data/it-course.json';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, AudioLines, BookOpen, Check, CheckCircle2, Clock3, Headphones, Lightbulb, LockKeyhole, Mic, RotateCcw, Send, Settings, Sparkles, Trophy, Volume2, X } from 'lucide-react';
import { CEFR_COURSE } from '../data/course-data.js';
import { recommendLevel, wordMatchScore } from '../utils/learning-algorithms.js';
import { addStudy, eligibleUnit, reviewInterval, rewardExercise, submitLessonGrade, readBackupRecords, initialProgress } from '../utils/progress.js';
import { callAITutor, getAiSettings, setAiSettings } from '../utils/ai-tutor.js';
import { AccountSecurity } from './AccountSecurity.jsx';


function speak(text, rate = 0.85) {
  if (!('speechSynthesis' in window)) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US'; utterance.rate = rate; window.speechSynthesis.speak(utterance);
  return true;
}

export function PlacementTest({ onComplete, onClose }) {
  const questionBank = useMemo(() => [
    // A1
    { level: 'A1', prompt: 'Choose the correct greeting.', options: ['Good night! (at noon)', 'Good morning!', 'Goodbye!'], answer: 1, hint: '“Good morning” là lời chào buổi sáng.' },
    { level: 'A1', prompt: 'She ___ a student.', options: ['am', 'is', 'are'], answer: 1, hint: 'Dùng is với chủ ngữ she.' },
    { level: 'A1', prompt: 'What is the opposite of “small”?', options: ['short', 'large', 'slow'], answer: 1, hint: 'Large nghĩa là lớn, trái nghĩa với small.' },
    { level: 'A1', prompt: 'I ___ coffee every morning.', options: ['drink', 'drinks', 'drinking'], answer: 0, hint: 'Với I, dùng động từ nguyên mẫu drink.' },
    { level: 'A1', prompt: 'They ___ from Vietnam.', options: ['is', 'am', 'are'], answer: 2, hint: 'They đi với are.' },
    { level: 'A1', prompt: 'This is ___ apple.', options: ['a', 'an', 'the'], answer: 1, hint: 'Apple bắt đầu bằng nguyên âm nên dùng an.' },
    // A2
    { level: 'A2', prompt: 'We ___ to Da Nang last summer.', options: ['go', 'went', 'gone'], answer: 1, hint: 'Last summer là dấu hiệu của quá khứ đơn; go → went.' },
    { level: 'A2', prompt: 'There ___ three books on the desk.', options: ['is', 'are', 'was'], answer: 1, hint: 'Three books là số nhiều nên dùng are.' },
    { level: 'A2', prompt: 'If it rains, we ___ at home.', options: ['will stay', 'stayed', 'would stayed'], answer: 0, hint: 'Câu điều kiện loại 1: If + hiện tại đơn, will + động từ.' },
    { level: 'A2', prompt: 'I have lived here ___ five years.', options: ['since', 'for', 'during'], answer: 1, hint: 'For đi với một khoảng thời gian.' },
    { level: 'A2', prompt: 'She is ___ than her brother.', options: ['tall', 'taller', 'tallest'], answer: 1, hint: 'So sánh hơn với tính từ ngắn dùng -er.' },
    // B1
    { level: 'B1', prompt: 'She has worked here ___ 2022.', options: ['for', 'since', 'during'], answer: 1, hint: 'Since đi với thời điểm bắt đầu cụ thể.' },
    { level: 'B1', prompt: 'The report ___ yesterday.', options: ['was written', 'wrote', 'has write'], answer: 0, hint: 'Bị động quá khứ: was + quá khứ phân từ.' },
    { level: 'B1', prompt: 'Despite ___ tired, he finished the task.', options: ['be', 'being', 'was'], answer: 1, hint: 'Despite đi với danh từ hoặc V-ing.' },
    { level: 'B1', prompt: 'By the time we arrived, the film ___.', options: ['starts', 'had started', 'has started'], answer: 1, hint: 'Past perfect diễn tả hành động xảy ra trước một mốc quá khứ.' },
    { level: 'B1', prompt: 'You ___ wear a helmet when riding a motorbike.', options: ['should', 'would', 'might'], answer: 0, hint: 'Should dùng để đưa ra lời khuyên.' },
    // B2
    { level: 'B2', prompt: 'Rarely ___ such a beautiful view.', options: ['I have seen', 'have I seen', 'I saw'], answer: 1, hint: 'Rarely đầu câu cần đảo ngữ: trợ động từ + chủ ngữ.' },
    { level: 'B2', prompt: 'A server receives a request and returns a ___.', options: ['response', 'keyboard', 'folder'], answer: 0, hint: 'Server xử lý request và gửi response về client.' },
    { level: 'B2', prompt: 'Which practice helps protect a user account?', options: ['Reuse one password', 'Enable two-factor authentication', 'Share the password'], answer: 1, hint: 'Xác thực hai yếu tố tăng cường bảo mật tài khoản.' },
    { level: 'B2', prompt: 'The new system is expected ___ costs.', options: ['reduce', 'to reduce', 'reducing'], answer: 1, hint: 'Expected đi với to + động từ nguyên mẫu.' },
    { level: 'B2', prompt: 'No sooner had we arrived ___ it started raining.', options: ['when', 'than', 'then'], answer: 1, hint: 'Cấu trúc No sooner ... than ... .' },
    // C1
    { level: 'C1', prompt: 'Had she known, she ___ differently.', options: ['would act', 'would have acted', 'will act'], answer: 1, hint: 'Đảo ngữ loại 3: Had + S + PII, S + would have + PII.' },
    { level: 'C1', prompt: 'The proposal, ___ merits are considerable, was approved.', options: ['whose', 'which', 'that'], answer: 0, hint: 'Whose chỉ sự sở hữu và có thể dùng cho vật.' },
    { level: 'C1', prompt: 'What the findings ___ is still unclear.', options: ['imply', 'implies', 'implied'], answer: 0, hint: 'What the findings imply là mệnh đề danh từ; chủ ngữ động từ là findings.' },
    { level: 'C1', prompt: 'Were the data ___, the conclusion would be different.', options: ['reliable', 'reliably', 'reliance'], answer: 0, hint: 'Were the data reliable là đảo ngữ của If the data were reliable.' },
    { level: 'C1', prompt: 'The report recommends that the policy ___ revised.', options: ['is', 'be', 'was'], answer: 1, hint: 'Sau recommend that dùng subjunctive: động từ nguyên mẫu be.' },
    // C2
    { level: 'C2', prompt: 'The evidence is compelling, ___ the conclusion remains tentative.', options: ['nevertheless', 'because', 'likewise'], answer: 0, hint: 'Nevertheless thể hiện sự tương phản với ý phía trước.' },
    { level: 'C2', prompt: 'The findings are ___ with the original hypothesis.', options: ['congruent', 'congruence', 'congruently'], answer: 0, hint: 'Congruent là tính từ, nghĩa là phù hợp hoặc nhất quán.' },
    { level: 'C2', prompt: 'The decision was made ___ the available evidence.', options: ['in light of', 'in spite', 'according'], answer: 0, hint: 'In light of nghĩa là dựa trên hoặc xét theo.' },
  ], []);
  const [questions] = useState(() => {
    const shuffle = (items) => {
      const shuffled = [...items];
      for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const randomBytes = new Uint32Array(1);
        globalThis.crypto?.getRandomValues(randomBytes);
        const randomIndex = randomBytes[0] % (index + 1);
        [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
      }
      return shuffled;
    };
    // Keep at least three questions from each CEFR band, then shuffle the full 20-question test.
    const required = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].flatMap((level) => shuffle(questionBank.filter((question) => question.level === level)).slice(0, 3));
    const remaining = shuffle(questionBank.filter((question) => !required.includes(question))).slice(0, 2);
    return shuffle([...required, ...remaining]).slice(0, 20).map(({ prompt, options, answer, hint, level }) => [prompt, options, answer, hint, level]);
  });
  const [index, setIndex] = useState(0); const [answers, setAnswers] = useState([]); const [picked, setPicked] = useState(null);
  const question = questions[index];
  const choose = (option) => { if (picked !== null) return; setPicked(option); setAnswers((previous) => [...previous.slice(0, index), option]); };
  const next = () => { if (index < questions.length - 1) { setIndex(index + 1); setPicked(null); return; } const finalAnswers = [...answers.slice(0, index), picked]; const score = finalAnswers.reduce((sum, answer, i) => sum + (answer === questions[i][2] ? 1 : 0), 0); onComplete(recommendLevel(questions,finalAnswers), score, questions.length); };
  if (!questions.length) return <Modal title="Bài kiểm tra xếp lớp" onClose={onClose}><p>Đang tạo bộ câu hỏi…</p></Modal>;
  return <Modal title="Bài kiểm tra xếp lớp" onClose={onClose}><div className="quiz-progress-row"><span>Câu {index + 1} / {questions.length}</span><strong>{Math.round((index / questions.length) * 100)}%</strong></div><div className="quiz-progress"><i style={{ width: `${(index / questions.length) * 100}%` }} /></div><p className="quiz-prompt">{question[0]}</p><div className="answer-list">{question[1].map((answer, option) => <button key={answer} onClick={() => choose(option)} className={`answer-option ${picked === option ? (option === question[2] ? 'answer-correct' : 'answer-wrong') : ''}`}>{answer}{picked === option && <span>{option === question[2] ? '✓' : '×'}</span>}</button>)}</div>{picked !== null && <div className="feedback-box"><Lightbulb size={16} /><span>{question[3]}</span></div>}<div className="modal-actions"><span className="quiet-hint">Chọn một đáp án để tiếp tục</span><button className="primary-button" disabled={picked === null} onClick={next}>{index === questions.length - 1 ? 'Xem kết quả' : 'Câu tiếp theo'} <ArrowRight size={16} /></button></div></Modal>;
}

export function PlacementResult({ level, score, total, onClose, onLearn }) {
  return <Modal title="Kết quả bài kiểm tra" onClose={onClose}><div className="result-hero"><span className="result-icon"><Trophy size={26} /></span><span className="eyebrow muted-eyebrow">CẤP ĐỘ GỢI Ý</span><strong>{level}</strong><b>{CEFR_COURSE.find((item) => item.id === level)?.name}</b><span>{score}/{total} câu đúng · Gợi ý dựa trên nhóm câu hỏi từng cấp độ, không phải chứng chỉ CEFR</span></div><div className="feedback-box"><Lightbulb size={16} /><span>Bạn có thể làm quen với Unit 1 ở cấp độ {level}. Hãy chọn bất kỳ cấp độ nào phù hợp với mục tiêu của mình.</span></div><div className="modal-actions"><button className="secondary-button" onClick={onClose}>Để sau</button><button className="primary-button" onClick={onLearn}>Bắt đầu học <ArrowRight size={16} /></button></div></Modal>;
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
  const [gradeBusy,setGradeBusy] = useState(false);
  const finalScore = verifiedScore ?? Math.round((correctCount / unit.exercises.length) * 100);
  const exercise = unit.exercises[exerciseIndex];
  const correctText = exercise.answer.toLowerCase().trim().replace(/[.!?]/g, '').replace(/\s+/g, ' ');
  const nextExercise = async () => {
    if (saving.current) return;
    if (exerciseIndex >= unit.exercises.length - 1) {
      let score=finalScore, serverXp;
      if(serverEmail){
        saving.current=true; setGradeBusy(true); setGradeError('');
        try { attemptId.current ??= globalThis.crypto.randomUUID(); const grade=await submitLessonGrade(serverEmail,unit.id,firstAnswers.current,attemptId.current); score=grade.score; serverXp=grade.xp; setVerifiedScore(score); }
        catch(error){setGradeError(error.message);return;}
        finally{saving.current=false;setGradeBusy(false);}
      }
      setProgress((previous) => {
        const updated = Math.max(previous.unitScores[unit.id] || 0, score);
        const alreadyCompleted = previous.completedUnits.includes(unit.id);
        return { ...addStudy(previous, 0), xp: serverEmail ? Math.max(previous.xp,serverXp??0) : previous.xp + (!alreadyCompleted && updated >= 70 ? 25 : 0), unitScores: { ...previous.unitScores, [unit.id]: updated }, completedUnits: updated >= 70 ? [...new Set([...previous.completedUnits, unit.id])] : previous.completedUnits, scores: [...previous.scores, { date: new Date().toLocaleDateString('vi-VN'), score, mistakes: wrongCountRef.current }] };
      });
      setStep(4);
      return;
    }
    setExerciseIndex((index) => index + 1);
    setAnswer(''); setResult(null); setHeard(null);
  };
  const submit = () => {
    const normalized = answer.toLowerCase().trim().replace(/[.!?]/g, '').replace(/\s+/g, ' ');
    const correct = normalized === correctText; setResult(correct);
    const firstAttempt = !attemptedQuestions.has(exerciseIndex);
    if (firstAttempt) firstAnswers.current[exerciseIndex]=answer;
    if (correct && firstAttempt) setCorrectCount((count) => count + 1);
    setAttemptedQuestions((previous) => new Set(previous).add(exerciseIndex));
    if (correct && firstAttempt) { setProgress((previous) => ({ ...(serverEmail ? addStudy(previous,0) : rewardExercise(addStudy(previous, 0), unit.id, exerciseIndex)), learnedWords: [...new Set([...previous.learnedWords, ...unit.vocabulary.map((word) => word[0])])] })); }
    else if (!correct) { wrongCountRef.current += 1; }
  };
  const grade = (event) => { event.preventDefault(); if (!answer.trim()) return; if (result === true) nextExercise(); else if (result === false && exercise.type === 'choice') { setAnswer(''); setResult(null); } else if (result === null) submit(); };
  const lookup = (word) => { const entry = unit.vocabulary.find((item) => item[0].toLowerCase() === word.toLowerCase().replace(/[.,!?]/g, '')); return entry ? `${entry[0]} ${entry[1]} — ${entry[2]}` : `${word}: nhấn vào từ vựng trong danh sách để xem nghĩa.`; };
  const handleListen = () => { const ok = speak(exercise.answer); setHeard(ok ? null : 'Trình duyệt này chưa hỗ trợ Web Speech API.'); };
  return <Modal title={`${level.id} · ${unit.title}`} onClose={onClose} wide><div className="lesson-tabs">{['Từ vựng', 'Ngữ pháp', 'Kỹ năng', 'Luyện tập'].map((name, i) => <button key={name} className={step === i ? 'active-lesson-tab' : ''} onClick={() => { setStep(i); setResult(null); }}>{name}</button>)}</div>
    {step === 0 && <div className="lesson-stage"><div className="lesson-stage-head"><span className="eyebrow muted-eyebrow">10 TỪ VỰNG · {unit.theme}</span><button className="sound-button" onClick={() => speak(unit.vocabulary[0][0])}><Volume2 size={16} /> Nghe phát âm</button></div><div className="vocabulary-grid">{unit.vocabulary.map(([word, ipa, meaning, example]) => <article className="vocabulary-card" key={word}><div className="word-heading"><strong>{word}</strong><button className="sound-icon" aria-label={`Phát âm ${word}`} onClick={() => speak(word)}><Volume2 size={15} /></button></div><span className="ipa">{ipa}</span><span className="word-meaning">{meaning}</span><span className="word-example">{example}</span></article>)}</div><button className="primary-button stage-next" onClick={() => setStep(1)}>Tiếp theo: ngữ pháp <ArrowRight size={16} /></button></div>}
    {step === 1 && <div className="lesson-stage"><span className="eyebrow muted-eyebrow">GIẢI THÍCH BẰNG TIẾNG VIỆT</span><h3 className="grammar-title"><BookOpen size={20} /> {unit.grammar.title}</h3><p className="grammar-explanation">{unit.grammar.explanation}</p><div className="example-list">{unit.grammar.examples.map((example) => <div className="example-row" key={example}><span>EN</span><button onClick={() => speak(example)}>{example} <Volume2 size={14} /></button></div>)}</div><button className="primary-button stage-next" onClick={() => setStep(2)}>Tiếp theo: kỹ năng <ArrowRight size={16} /></button></div>}
    {step === 2 && <div className="lesson-stage"><span className="eyebrow muted-eyebrow">NGHE · ĐỌC · NÓI · VIẾT</span><h3 className="grammar-title">Luyện kỹ năng trong ngữ cảnh</h3>{unit.reading && <section className="skill-practice technical-reading"><strong><BookOpen size={18}/> {unit.reading.title}</strong><pre>{unit.reading.code}</pre><p>{unit.reading.explanation}</p></section>}<div className="skill-practice-grid"><section className="skill-practice"><Headphones size={19} /><strong>Nghe & chép chính tả</strong><p>Nghe câu mẫu bằng giọng đọc tiếng Anh trong trình duyệt.</p><button className="secondary-button" onClick={() => speak(unit.exercises[4].answer)}><Volume2 size={15} /> Nghe câu mẫu</button></section><section className="skill-practice"><BookOpen size={19} /><strong>Đọc & tra từ</strong><p className="reading-sentence">{(unit.reading?.code || unit.grammar.examples[0]).split(/(\s+)/).map((word, index) => /^\s+$/.test(word) ? word : <button key={`${word}-${index}`} onClick={() => setHeard(lookup(word))}>{word}</button>)}</p>{heard && <small className="lookup-result">{heard}</small>}</section><section className="skill-practice"><Mic size={19} /><strong>Nói & luyện phát âm</strong><p>Cho phép trình duyệt nhận dạng giọng nói để so sánh câu mẫu. Cần kết nối internet và quyền microphone.</p><SpeechPractice phrase={unit.grammar.examples[0]} /></section><section className="skill-practice"><AudioLines size={19} /><strong>Viết & tự kiểm tra</strong><p>Gõ một câu của riêng bạn bằng tiếng Anh. Bản mẫu sẽ đưa ra gợi ý về dấu câu và viết hoa.</p><WritingPractice /></section></div><button className="primary-button stage-next" onClick={() => { setStep(3); setExerciseIndex(0); setAnswer(''); setResult(null); }}>Bắt đầu 5 bài tập <ArrowRight size={16} /></button></div>}
    {(step === 3 || step === 4) && <div className="lesson-stage exercise-stage">{step === 4 ? <div className="result-hero"><span className="result-icon"><Trophy size={26} /></span><span className="eyebrow muted-eyebrow">HOÀN THÀNH BÀI HỌC</span><strong>{finalScore}%</strong>{serverEmail && <small>Điểm và XP bài học đã được máy chủ xác nhận.</small>}<b>{progress.unitScores[unit.id] >= 70 ? 'Bài học tiếp theo đã được mở khóa!' : 'Tiếp tục ôn luyện để đạt 70% mở khóa bài sau.'}</b><button className="primary-button" onClick={onClose}>Hoàn tất <Check size={16} /></button></div> : <><div className="exercise-counter">BÀI TẬP {exerciseIndex + 1} / {unit.exercises.length} <span>{exercise.type === 'choice' ? 'TRẮC NGHIỆM' : exercise.type === 'fill' ? 'ĐIỀN TỪ' : exercise.type === 'order' ? 'SẮP XẾP CÂU' : 'NGHE & CHÉP'}</span></div><div className="exercise-progress">{unit.exercises.map((_, i) => <i key={i} className={i < exerciseIndex ? 'exercise-done' : ''} />)}</div><h3 className="exercise-question">{exercise.prompt}</h3>{exercise.type === 'listening' && <button className="listen-button" onClick={handleListen}><Volume2 size={18} /> Nghe câu tiếng Anh</button>}{heard && exercise.type === 'listening' && <p className="error-hint">{heard}</p>}<form onSubmit={grade}>{exercise.type === 'choice' ? <div className="answer-list">{exercise.options.map((option) => <button type="button" className={`answer-option ${answer === option ? 'answer-selected' : ''} ${result !== null && option === exercise.answer ? 'answer-correct' : ''}`} key={option} onClick={() => { if (result === null) setAnswer(option); }}>{option}</button>)}</div> : <input className="exercise-input" autoComplete="off" value={answer} onChange={(event) => { setAnswer(event.target.value); if (result !== null) setResult(null); }} placeholder={exercise.type === 'order' ? 'Nhập câu theo đúng thứ tự…' : exercise.type === 'listening' ? 'Gõ lại câu bạn vừa nghe…' : 'Nhập câu trả lời…'} />}{result !== null && <div className={`feedback-box ${result ? 'correct-feedback' : 'incorrect-feedback'}`}>{result ? <CheckCircle2 size={16} /> : <Lightbulb size={16} />}<span>{result ? 'Chính xác! Giỏi lắm.' : `Chưa đúng. Đáp án: ${exercise.answer}`}</span></div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={() => { setStep(2); setResult(null); }}><ArrowLeft size={15} /> Quay lại</button>{gradeError && <p role="alert" className="error-hint">{gradeError}</p>}<button className="primary-button" type="submit" disabled={!answer.trim() || gradeBusy}>{result === true ? 'Câu tiếp theo' : result === false ? 'Thử lại' : 'Kiểm tra'} <Check size={15} /></button></div></form></>}</div>}
  </Modal>;
}

export function VocabularyReview({ progress, setProgress, onClose, verifiedXp = false }) {
  const words = useMemo(() => [...new Map([...CEFR_COURSE, ...itCourse.levels].flatMap((level) => level.units.flatMap((unit) => unit.vocabulary.map(([word, ipa, meaning, example]) => [word,{ word, ipa, meaning, example, unit: unit.title }])))).values()], []);
  const today = new Date(); const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const due = useMemo(() => words.filter((item) => progress.learnedWords.includes(item.word) && (!progress.reviews[item.word] || progress.reviews[item.word].due <= todayKey)), [words, progress.learnedWords, progress.reviews, todayKey]);
  const [reviewedCount,setReviewedCount]=useState(0); const rated=useRef(new Set()); const [flipped, setFlipped] = useState(false);
  if (!due.length) return <Modal title="Ôn tập từ vựng" onClose={onClose}><div className="empty-reviews"><CheckCircle2 size={38} /><h3>Bạn đã ôn hết từ hôm nay!</h3><p>Quay lại vào ngày mai để tiếp tục ôn theo lịch spaced repetition.</p><button className="primary-button" onClick={onClose}>Đóng</button></div></Modal>;
  const word = due[0];
  const rate = (quality) => { if(rated.current.has(word.word))return; rated.current.add(word.word); setReviewedCount(n=>n+1); const old = progress.reviews[word.word] || {}; const next = reviewInterval(quality, old.interval || 0, old.repetitions || 0); const date = new Date(); date.setDate(date.getDate() + next.interval); const dueDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; setProgress((p) => ({ ...addStudy(p, 0), xp: p.xp + (!verifiedXp && quality >= 3 ? 5 : 0), learnedWords: [...new Set([...p.learnedWords, word.word])], reviews: { ...p.reviews, [word.word]: { ...next, due: dueDate, lastReviewed: todayKey } } })); setFlipped(false); };
  return <Modal title="Ôn tập từ vựng" onClose={onClose}><div className="review-progress">TỪ {reviewedCount + 1} / {reviewedCount + due.length}<span>Spaced repetition · Ôn theo trí nhớ</span></div><button className={`flashcard ${flipped ? 'flashcard-flipped' : ''}`} onClick={() => setFlipped(!flipped)}><span className="eyebrow muted-eyebrow">{flipped ? 'NGHĨA TIẾNG VIỆT' : word.unit.toUpperCase()}</span>{flipped ? <><strong>{word.meaning}</strong><p>{word.example}</p><span className="ipa">{word.ipa}</span></> : <><strong>{word.word}</strong><span className="ipa">{word.ipa}</span><Volume2 size={20} onClick={(event) => { event.stopPropagation(); speak(word.word); }} /><small>Chạm để xem nghĩa</small></>}</button>{flipped && <div className="review-ratings"><span>Bạn nhớ từ này?</span><div><button onClick={() => rate(1)}><RotateCcw size={15} /> Ôn lại sớm</button><button onClick={() => rate(4)}><CheckCircle2 size={15} /> Đã nhớ</button></div></div>}</Modal>;
}

export function AITutor({ level, onClose, production = false }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `Xin chào! Mình là Gia sư AI của Lingua, luôn đồng hành cùng bạn ở trình độ **${level}**.\n\nBạn có thể hỏi mình về **ngữ pháp**, **sửa lỗi câu**, **từ vựng CNTT**, hoặc gõ tiếng Anh để luyện đàm thoại nhé!`,
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [provider, setProvider] = useState(()=>production?'builtin':getAiSettings().provider);
  const [customKey, setCustomKey] = useState(()=>production?'':getAiSettings().key);
  const [savedNotice, setSavedNotice] = useState('');

  const saveAiSettings = (event) => {
    event.preventDefault();
    try {
      setAiSettings(production?'builtin':provider,production?'':customKey);
      setSavedNotice('Đã lưu cấu hình AI!');
      setTimeout(() => setSavedNotice(''), 2500);
      setShowSettings(false);
    } catch {
      setSavedNotice('Không thể lưu cài đặt.');
    }
  };

  const send = async (event) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    const conversation = [...messages, { role: 'user', content: text }];
    setMessages(conversation);
    setInput('');
    setBusy(true);
    try {
      const result = await callAITutor({ messages: conversation, level });
      setMessages((current) => [...current, { role: 'assistant', content: result.reply, source:result.source }]);
    } catch {
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: 'Xin lỗi, mình đang gặp trục trặc tạm thời. Bạn hãy thử gửi lại câu hỏi nhé!',
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const providerLabel = production?'Máy chủ / trợ lý theo luật':provider === 'gemini' ? 'Google Gemini' : provider === 'openai' ? 'OpenAI' : provider === 'groq' ? 'Groq' : 'Máy chủ / trợ lý theo luật';

  return (
    <Modal title="Gia sư AI · Lingua" onClose={onClose} wide>
      <div className="tutor-intro">
        <span className="tutor-avatar"><Sparkles size={19} /></span>
        <div style={{ flex: 1 }}>
          <strong>Luyện tập cùng AI</strong>
          <span>Trình độ {level} · {providerLabel}</span>
        </div>
        {!production && <button
          type="button"
          className="icon-button"
          title="Cài đặt mô hình AI"
          aria-label="Cài đặt mô hình AI"
          onClick={() => setShowSettings(!showSettings)}
        >
          <Settings size={18} />
        </button>}
      </div>

      {showSettings && (
        <form className="tutor-settings-panel" onSubmit={saveAiSettings}>
          <div className="settings-header">
            <strong>Cấu hình nguồn AI</strong>
            <small>Chế độ mặc định gọi máy chủ khi khả dụng, nếu không sẽ dùng trợ lý theo luật. Khóa cá nhân chỉ giữ trong RAM của trang; nhà cung cấp có thể tính phí.</small>
          </div>
          <label>
            Nhà cung cấp:
            <select value={provider} onChange={(e) => setProvider(e.target.value)}>
              <option value="builtin">Máy chủ / trợ lý theo luật (mặc định)</option>
              <option value="gemini">Google Gemini (khóa cá nhân)</option>
              <option value="openai">OpenAI (GPT-4o-mini / GPT-4o)</option>
              <option value="groq">Groq (Llama-3.3-70B - Tốc độ cao)</option>
            </select>
          </label>
          {provider !== 'builtin' && (
            <label>
              API Key ({provider === 'gemini' ? 'Từ aistudio.google.com' : 'Khóa bí mật'}):
              <input
                type="password"
                value={customKey}
                onChange={(e) => setCustomKey(e.target.value)}
                placeholder={provider === 'gemini' ? 'AIzaSy...' : 'sk-...'}
                autoComplete="off"
              />
            </label>
          )}
          <div className="settings-actions">
            <button type="submit" className="primary-button">Lưu cài đặt</button>
            <button type="button" className="secondary-button" onClick={() => setShowSettings(false)}>Đóng</button>
          </div>
          {savedNotice && <small className="settings-saved">{savedNotice}</small>}
        </form>
      )}

      <p className="quiet-hint">Tin nhắn có thể được gửi tới nhà cung cấp AI. Không nhập mật khẩu, mã khôi phục hoặc thông tin nhạy cảm.</p>
      <div className="chat-messages">
        {messages.map((message, i) => (
          <article key={i} className={`chat-message ${message.role === 'user' ? 'chat-user' : 'chat-ai'}`}>
            <span style={{ whiteSpace: 'pre-wrap' }}>{message.content}</span>
            {message.source && <small className="ai-source">Nguồn: {message.source==='builtin'?'Trợ lý theo quy tắc (ngoại tuyến)':message.source}</small>}
            {message.role === 'assistant' && i > 0 && (
              <button aria-label="Nghe câu trả lời" onClick={() => speak(message.content)}>
                <Volume2 size={13} />
              </button>
            )}
          </article>
        ))}
        {busy && <div className="chat-message chat-ai chat-typing">Gia sư đang suy nghĩ…</div>}
      </div>

      <div className="quick-prompts">
        {[
          'Giải thích thì hiện tại đơn',
          'Sửa lỗi: I go to work yesterday',
          'Let’s practise speaking',
          '5 từ vựng IT thông dụng',
          'Câu điều kiện loại 2',
        ].map((prompt) => (
          <button key={prompt} type="button" onClick={() => setInput(prompt)}>
            {prompt}
          </button>
        ))}
      </div>

      <form className="chat-form" onSubmit={send}>
        <input
          value={input}
          maxLength={4000}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Nhập tin nhắn bằng tiếng Việt hoặc tiếng Anh…"
        />
        <button aria-label="Gửi tin nhắn" disabled={busy || !input.trim()}>
          <Send size={17} />
        </button>
      </form>
    </Modal>
  );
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

export function ProgressPage({ progress, onPlacement, onReview }) {
  const learned = progress.learnedWords.length; const scores = progress.scores.slice(-7);
  return <section className="feature-page"><div className="feature-title"><span className="eyebrow muted-eyebrow">TỔNG QUAN CÁ NHÂN</span><h2>Tiến độ học tập</h2><p>Theo dõi sự tiến bộ của bạn từng ngày — mỗi phút học đều có giá trị.</p></div><div className="feature-stats"><article><Clock3 /><span>Thời gian học</span><strong>{Math.floor(progress.studyMinutes / 60)}g {progress.studyMinutes % 60}p</strong></article><article><BookOpen /><span>Từ đã học</span><strong>{learned}</strong></article><article><Trophy /><span>Kinh nghiệm</span><strong>{progress.xp} XP</strong></article><article><span className="flame-stat">✳</span><span>Chuỗi học</span><strong>{progress.streak} ngày</strong></article></div><div className="panel feature-panel"><div className="section-heading"><div><span className="eyebrow muted-eyebrow">KẾT QUẢ GẦN ĐÂY</span><h3>Điểm kiểm tra</h3></div><span className="level-name">{scores.length} bài gần nhất</span></div>{scores.length ? <div className="score-chart">{scores.map((item, index) => <div className="score-column" key={`${index}-${item.date}`}><strong>{item.score}%</strong><i style={{ height: `${Math.max(8, item.score)}%` }} /><span>{item.date}</span></div>)}</div> : <div className="empty-state"><Trophy size={27} /><span>Hoàn thành bài kiểm tra trong unit để xem điểm số tại đây.</span></div>}</div><div className="feature-actions"><button className="primary-button" onClick={onPlacement}>Làm test xếp lớp <ArrowRight size={16} /></button><button className="secondary-button" onClick={onReview}>Ôn từ đến hạn <AudioLines size={16} /></button></div></section>;
}

function BackupRestore({account,onRestore}) {
  const [records,setRecords]=useState([]);const [index,setIndex]=useState('');const [error,setError]=useState('');
  return <section className="backup-restore"><label>Chọn tệp sao lưu tiến độ<input type="file" accept="application/json,.json" onChange={async e=>{setError('');setRecords([]);setIndex('');const file=e.target.files?.[0];if(!file)return;try{if(file.size>5000000)throw new Error('Tệp quá lớn.');const found=readBackupRecords(account,await file.text());setRecords(found);if(!found.length)setError('Không có bản sao hợp lệ thuộc tài khoản hiện tại.');}catch(err){setError(err.message);}}}/></label>{records.length>0&&<><select aria-label="Bản sao cần khôi phục" value={index} onChange={e=>setIndex(e.target.value)}><option value="">Chọn bản sao</option>{records.map((r,i)=><option key={i} value={i}>Bản {i+1}: {r.progress.xp} XP · {r.progress.studyMinutes} phút</option>)}</select><button type="button" className="secondary-button" disabled={index===''} onClick={()=>{if(window.confirm('Khôi phục bản đã chọn? Tiến độ hiện tại sẽ được lưu vào bản sao trước.'))onRestore(records[Number(index)].progress);}}>Khôi phục bản sao</button></>}{error&&<p role="alert">{error}</p>}</section>;
}
export function ProfilePage({ progress, setProgress, account, production = false, onLogout, textScale = 'normal', onTextScale = () => {}, onExportBackup = () => {}, onRestoreBackup = () => {} }) {
  const name = account?.name?.trim() || 'Người học';
  const initials = name.trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  return <section className="feature-page"><div className="feature-title"><span className="eyebrow muted-eyebrow">HỒ SƠ NGƯỜI HỌC</span><h2>Xin chào, {name} 👋</h2><p>{production ? 'Tiến độ của bạn được đồng bộ an toàn giữa các thiết bị.' : 'Tiến độ cá nhân được lưu riêng trên thiết bị này.'}</p></div><div className="panel profile-settings"><div className="profile-large"><span className="avatar">{initials}</span><div><strong>{name}</strong><span>Người học tiếng Anh · Cấp độ {progress.level}{account?.email ? ` · ${account.email}` : ''}</span></div></div><button className="secondary-button" onClick={onExportBackup}>Xuất bản sao tiến độ</button>{!production && <BackupRestore key={account?.email || 'guest'} account={account} onRestore={onRestoreBackup} />}<label className="goal-setting">Cỡ chữ giao diện <select value={textScale} onChange={(event) => onTextScale(event.target.value)}><option value="normal">Mặc định</option><option value="large">Lớn</option><option value="larger">Rất lớn</option></select></label><label className="goal-setting">Mục tiêu học tập mỗi ngày <select value={progress.dailyGoal} onChange={(event) => setProgress((p) => ({ ...p, dailyGoal: Number(event.target.value) }))}><option value={10}>10 phút</option><option value={20}>20 phút</option><option value={30}>30 phút</option><option value={60}>60 phút</option></select></label><div className="privacy-note"><CheckCircle2 size={18} /> {production ? 'Tiến độ được đồng bộ an toàn giữa các thiết bị.' : 'Tiến độ và dữ liệu học tập được lưu trên trình duyệt. Xóa dữ liệu trình duyệt sẽ xóa tiến độ.'}</div>{!production && <button className="secondary-button" onClick={() => { if (window.confirm('Đặt lại tiến độ học tập trên thiết bị? Bản hiện tại sẽ được sao lưu trước.')) onRestoreBackup({...initialProgress}); }}>Đặt lại tiến độ</button>}{production && account && <AccountSecurity key={account.email} account={account} />}{account && <button className="secondary-button" onClick={onLogout}>Đăng xuất</button>}</div></section>;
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
  return <section className="feature-page"><div className="feature-title"><span className="eyebrow muted-eyebrow">HỌC THEO KHUNG CEFR</span><h2>Lộ trình học của bạn</h2><p>Mỗi nhánh có 2 unit ở từng cấp, mỗi unit gồm 10 từ, ngữ pháp, kỹ năng và 5 bài tập. Đạt 70% để mở khóa unit tiếp theo.</p></div><div className="branch-select"><button className={branch === 'General English' ? 'branch-active' : ''} onClick={() => changeBranch('General English')}><BookOpen size={17}/> General English</button><button className={branch === 'IT English' ? 'branch-active' : ''} onClick={() => changeBranch('IT English')}><span className="terminal-mark">&gt;_</span> IT English <span className="new-tag">IT</span></button></div><div className="roadmap-level-select">{levels.map((item) => <button className={selected === item.id ? 'roadmap-selected' : ''} style={{ '--level': item.color }} key={item.id} onClick={() => { setSelected(item.id); if (branch === 'General English') onLevel(item.id); }}>{item.id}<span>{item.name}</span></button>)}</div><div className="roadmap-header"><div><span className="eyebrow muted-eyebrow">{branch === 'IT English' ? 'IT ENGLISH · ' : ''}CẤP ĐỘ ĐANG HỌC</span><h3>{level.id} · {level.name}</h3></div><button className="secondary-button" onClick={onPlacement}>Làm test xếp lớp</button></div><div className="roadmap-units">{level.units.map((unit, index) => { const unlocked = eligibleUnit(level, unit, progress); const score = progress.unitScores[unit.id] || 0; return <article className={`roadmap-unit ${unlocked ? '' : 'roadmap-locked'}`} key={unit.id}><span className="unit-index">{String(index + 1).padStart(2, '0')}</span><div className="unit-main"><span className="eyebrow muted-eyebrow">UNIT {index + 1} · {unit.theme}</span><strong>{unit.title}</strong><span>{unit.vocabulary.length} từ vựng · 1 chủ điểm ngữ pháp · nghe, đọc, nói, viết</span></div><div className="unit-status">{score > 0 && <span>{score}%</span>}{unlocked ? <button className="primary-button" onClick={() => onOpenLesson(level, unit)}>{score ? 'Tiếp tục' : 'Bắt đầu'} <ArrowRight size={14} /></button> : <span className="locked-label"><LockKeyhole size={14} /> Cần đạt 70% unit trước</span>}</div></article>; })}</div></section>;
}

function Modal({ title, children, onClose, wide = false }) {
  useEffect(() => { const onKey = (event) => { if (event.key === 'Escape') onClose(); }; window.addEventListener('keydown', onKey); const old = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = old; }; }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className={`modal-card ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}><header className="modal-header"><h2>{title}</h2><button aria-label="Đóng" className="icon-button" onClick={onClose}><X size={19} /></button></header><div className="modal-body">{children}</div></section></div>;
}