import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  BookOpen,
  Check,
  CheckCircle2,
  Headphones,
  Lightbulb,
  Mic,
  Trophy,
  Volume2,
} from 'lucide-react';
import { addStudy } from '../services/progress.js';
import { speak, startSpeechRecognition } from '../services/speech.js';
import { Modal } from './Modal.jsx';

function normalizeAnswer(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[.!?]/g, '')
    .replace(/\s+/g, ' ');
}

function SpeechPractice({ phrase }) {
  const [state, setState] = useState('');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  const start = () => {
    recognitionRef.current?.abort();
    setListening(true);
    const handle = startSpeechRecognition({
      lang: 'en-US',
      interimResults: false,
      onResult: (heard) => {
        const expected = phrase
          .toLowerCase()
          .replace(/[.,!?]/g, '')
          .split(/\s+/)
          .filter(Boolean);
        const spoken = heard
          .toLowerCase()
          .replace(/[.,!?]/g, '')
          .split(/\s+/)
          .filter(Boolean);
        const matched = expected.filter((word) => spoken.includes(word)).length;
        const pct = expected.length ? Math.round((matched / expected.length) * 100) : 0;
        setState(
          `Bạn nói: “${heard}” · Độ khớp từ cơ bản: ${pct}%. Đây là phản hồi tham khảo, không thay thế đánh giá phát âm chuyên sâu.`,
        );
      },
      onError: ({ message }) => {
        setState(message);
      },
      onEnd: () => {
        setListening(false);
      },
    });

    if (!handle) {
      setListening(false);
    } else {
      recognitionRef.current = handle;
    }
  };

  return (
    <>
      <button type="button" className="secondary-button" onClick={start} disabled={listening}>
        <Mic size={15} /> {listening ? 'Đang nghe…' : 'Bắt đầu nói'}
      </button>
      {state && <small className="lookup-result">{state}</small>}
    </>
  );
}

function WritingPractice() {
  const [text, setText] = useState('');
  const [tip, setTip] = useState('');

  const checkSentence = () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setTip('Hãy nhập một câu tiếng Anh để nhận gợi ý.');
      return;
    }
    const capitalTip = /^[A-Z]/.test(trimmed)
      ? '✓ Viết hoa đầu câu.'
      : 'Gợi ý: viết hoa chữ cái đầu câu.';
    const punctuationTip = /[.!?]$/.test(trimmed)
      ? '✓ Có dấu câu cuối câu.'
      : 'Gợi ý: thêm dấu chấm hoặc dấu hỏi ở cuối câu.';
    setTip(`${capitalTip} ${punctuationTip}`);
  };

  return (
    <>
      <textarea
        className="writing-input"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Write a sentence…"
        rows={2}
      />
      <button type="button" className="secondary-button" onClick={checkSentence}>
        Nhận gợi ý viết
      </button>
      {tip && <small className="lookup-result">{tip}</small>}
    </>
  );
}

function LessonModalContent({ level, unit, progress, setProgress, onClose }) {
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState(null);
  const [heard, setHeard] = useState(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [attemptedQuestions, setAttemptedQuestions] = useState(() => new Set());
  const [earnedXp, setEarnedXp] = useState(0);

  const wrongCountRef = useRef(0);
  const sessionXpRef = useRef(0);
  const awardedQuestionsRef = useRef(new Set());

  const exercise = unit.exercises[exerciseIndex] || unit.exercises[0];
  const finalScore = unit.exercises.length
    ? Math.round((correctCount / unit.exercises.length) * 100)
    : 0;
  const listeningSample =
    unit.exercises.find((item) => item.type === 'listening')?.answer || unit.grammar.examples[0];

  const recordUnitVocabulary = () => {
    const unitWords = unit.vocabulary.map((word) => word[0]);
    setProgress((previous) => ({
      ...previous,
      learnedWords: [...new Set([...previous.learnedWords, ...unitWords])],
    }));
  };

  const resetExercises = () => {
    setStep(3);
    setExerciseIndex(0);
    setAnswer('');
    setResult(null);
    setHeard(null);
    setCorrectCount(0);
    setAttemptedQuestions(new Set());
    wrongCountRef.current = 0;
    sessionXpRef.current = 0;
    setEarnedXp(0);
  };

  const nextExercise = () => {
    if (exerciseIndex >= unit.exercises.length - 1) {
      const wasAlreadyCompleted = progress.completedUnits.includes(unit.id);
      const updatedScore = Math.max(progress.unitScores[unit.id] || 0, finalScore);
      const qualifiesForBonus = !wasAlreadyCompleted && updatedScore >= 70;
      const completionBonus = qualifiesForBonus ? 25 : 0;
      const totalEarned = sessionXpRef.current + completionBonus;
      const unitWords = unit.vocabulary.map((word) => word[0]);

      setEarnedXp(totalEarned);
      setProgress((previous) => {
        const nextUnitScore = Math.max(previous.unitScores[unit.id] || 0, finalScore);
        const alreadyCompleted = previous.completedUnits.includes(unit.id);
        const bonus = !alreadyCompleted && nextUnitScore >= 70 ? 25 : 0;
        return {
          ...addStudy(previous, 5),
          xp: previous.xp + bonus,
          unitScores: { ...previous.unitScores, [unit.id]: nextUnitScore },
          completedUnits:
            nextUnitScore >= 70
              ? [...new Set([...previous.completedUnits, unit.id])]
              : previous.completedUnits,
          learnedWords: [...new Set([...previous.learnedWords, ...unitWords])],
          scores: [
            ...previous.scores,
            {
              date: new Date().toLocaleDateString('vi-VN'),
              score: finalScore,
              mistakes: wrongCountRef.current,
            },
          ],
        };
      });
      setStep(4);
      return;
    }

    setExerciseIndex((index) => index + 1);
    setAnswer('');
    setResult(null);
    setHeard(null);
  };

  const submit = () => {
    const correct = normalizeAnswer(answer) === normalizeAnswer(exercise.answer);
    const firstAttempt = !attemptedQuestions.has(exerciseIndex);

    setResult(correct);
    setAttemptedQuestions((previous) => new Set(previous).add(exerciseIndex));

    if (!correct) {
      wrongCountRef.current += 1;
      return;
    }

    if (firstAttempt) {
      setCorrectCount((count) => count + 1);
      if (!awardedQuestionsRef.current.has(exerciseIndex)) {
        awardedQuestionsRef.current.add(exerciseIndex);
        sessionXpRef.current += 10;
        setProgress((previous) => ({
          ...addStudy(previous, 2),
          xp: previous.xp + 10,
        }));
      }
    }
  };

  const grade = (event) => {
    event.preventDefault();
    if (result === true) {
      nextExercise();
      return;
    }
    if (result === false) {
      setAnswer('');
      setResult(null);
      return;
    }
    if (!answer.trim()) return;
    submit();
  };

  const lookup = (word) => {
    const clean = word.toLowerCase().replace(/[.,!?]/g, '');
    const entry = unit.vocabulary.find((item) => item[0].toLowerCase() === clean);
    return entry
      ? `${entry[0]} ${entry[1]} — ${entry[2]}`
      : `${word}: nhấn vào từ vựng trong danh sách để xem nghĩa.`;
  };

  const handleListen = () => {
    const ok = speak(exercise.answer);
    setHeard(ok ? null : 'Trình duyệt này chưa hỗ trợ Web Speech API.');
  };

  const exerciseTypeLabel =
    exercise.type === 'choice'
      ? 'TRẮC NGHIỆM'
      : exercise.type === 'fill'
        ? 'ĐIỀN TỪ'
        : exercise.type === 'order'
          ? 'SẮP XẾP CÂU'
          : 'NGHE & CHÉP';

  return (
    <Modal title={`${level.id} · ${unit.title}`} onClose={onClose} wide>
      <div className="lesson-tabs">
        {['Từ vựng', 'Ngữ pháp', 'Kỹ năng', 'Luyện tập'].map((name, tabIndex) => (
          <button
            key={name}
            type="button"
            className={step === tabIndex || (step === 4 && tabIndex === 3) ? 'active-lesson-tab' : ''}
            onClick={() => {
              if (tabIndex === 3 && step === 4) {
                resetExercises();
                return;
              }
              setStep(tabIndex);
              setResult(null);
            }}
          >
            {name}
          </button>
        ))}
      </div>

      {step === 0 && (
        <div className="lesson-stage">
          <div className="lesson-stage-head">
            <span className="eyebrow muted-eyebrow">
              {unit.vocabulary.length} TỪ VỰNG · {unit.theme}
            </span>
            <button
              type="button"
              className="sound-button"
              onClick={() => speak(unit.vocabulary[0]?.[0] || '')}
            >
              <Volume2 size={16} /> Nghe phát âm
            </button>
          </div>
          <div className="vocabulary-grid">
            {unit.vocabulary.map(([word, ipa, meaning, example]) => (
              <article className="vocabulary-card" key={word}>
                <div className="word-heading">
                  <strong>{word}</strong>
                  <button
                    type="button"
                    className="sound-icon"
                    aria-label={`Phát âm ${word}`}
                    onClick={() => speak(word)}
                  >
                    <Volume2 size={15} />
                  </button>
                </div>
                <span className="ipa">{ipa}</span>
                <span className="word-meaning">{meaning}</span>
                <span className="word-example">{example}</span>
              </article>
            ))}
          </div>
          <button
            type="button"
            className="primary-button stage-next"
            onClick={() => {
              recordUnitVocabulary();
              setStep(1);
            }}
          >
            Tiếp theo: ngữ pháp <ArrowRight size={16} />
          </button>
        </div>
      )}

      {step === 1 && (
        <div className="lesson-stage">
          <span className="eyebrow muted-eyebrow">GIẢI THÍCH BẰNG TIẾNG VIỆT</span>
          <h3 className="grammar-title">
            <BookOpen size={20} /> {unit.grammar.title}
          </h3>
          <p className="grammar-explanation">{unit.grammar.explanation}</p>
          <div className="example-list">
            {unit.grammar.examples.map((example) => (
              <div className="example-row" key={example}>
                <span>EN</span>
                <button type="button" onClick={() => speak(example)}>
                  {example} <Volume2 size={14} />
                </button>
              </div>
            ))}
          </div>
          <button type="button" className="primary-button stage-next" onClick={() => setStep(2)}>
            Tiếp theo: kỹ năng <ArrowRight size={16} />
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="lesson-stage">
          <span className="eyebrow muted-eyebrow">NGHE · ĐỌC · NÓI · VIẾT</span>
          <h3 className="grammar-title">Luyện kỹ năng trong ngữ cảnh</h3>
          {unit.reading && (
            <section className="skill-practice technical-reading">
              <strong>
                <BookOpen size={18} /> {unit.reading.title}
              </strong>
              <pre>{unit.reading.code}</pre>
              <p>{unit.reading.explanation}</p>
            </section>
          )}
          <div className="skill-practice-grid">
            <section className="skill-practice">
              <Headphones size={19} />
              <strong>Nghe & chép chính tả</strong>
              <p>Nghe câu mẫu bằng giọng đọc tiếng Anh trong trình duyệt.</p>
              <button
                type="button"
                className="secondary-button"
                onClick={() => speak(listeningSample)}
              >
                <Volume2 size={15} /> Nghe câu mẫu
              </button>
            </section>

            <section className="skill-practice">
              <BookOpen size={19} />
              <strong>Đọc & tra từ</strong>
              <p className="reading-sentence">
                {(unit.reading?.code || unit.grammar.examples[0])
                  .split(/(\s+)/)
                  .map((word, index) =>
                    /^\s+$/.test(word) ? (
                      word
                    ) : (
                      <button
                        type="button"
                        key={`${word}-${index}`}
                        onClick={() => setHeard(lookup(word))}
                      >
                        {word}
                      </button>
                    ),
                  )}
              </p>
              {heard && <small className="lookup-result">{heard}</small>}
            </section>

            <section className="skill-practice">
              <Mic size={19} />
              <strong>Nói & luyện phát âm</strong>
              <p>
                Cho phép trình duyệt nhận dạng giọng nói để so sánh câu mẫu. Cần kết nối internet và
                quyền microphone.
              </p>
              <SpeechPractice phrase={unit.grammar.examples[0]} />
            </section>

            <section className="skill-practice">
              <AudioLines size={19} />
              <strong>Viết & tự kiểm tra</strong>
              <p>
                Gõ một câu của riêng bạn bằng tiếng Anh. Bản mẫu sẽ đưa ra gợi ý về dấu câu và viết
                hoa.
              </p>
              <WritingPractice />
            </section>
          </div>

          <button type="button" className="primary-button stage-next" onClick={resetExercises}>
            Bắt đầu {unit.exercises.length} bài tập <ArrowRight size={16} />
          </button>
        </div>
      )}

      {(step === 3 || step === 4) && (
        <div className="lesson-stage exercise-stage">
          {step === 4 ? (
            <div className="result-hero">
              <span className="result-icon">
                <Trophy size={26} />
              </span>
              <span className="eyebrow muted-eyebrow">HOÀN THÀNH BÀI HỌC · {finalScore}%</span>
              <strong>+{earnedXp} XP</strong>
              <b>
                {(progress.unitScores[unit.id] || 0) >= 70
                  ? 'Unit tiếp theo đã được mở khóa!'
                  : 'Tiếp tục ôn luyện để đạt 70% mở khóa bài sau.'}
              </b>
              <button type="button" className="primary-button" onClick={onClose}>
                Hoàn tất <Check size={16} />
              </button>
            </div>
          ) : (
            <>
              <div className="exercise-counter">
                BÀI TẬP {exerciseIndex + 1} / {unit.exercises.length} <span>{exerciseTypeLabel}</span>
              </div>
              <div className="exercise-progress">
                {unit.exercises.map((_, i) => (
                  <i key={i} className={i < exerciseIndex ? 'exercise-done' : ''} />
                ))}
              </div>
              <h3 className="exercise-question">{exercise.prompt}</h3>

              {exercise.type === 'listening' && (
                <button type="button" className="listen-button" onClick={handleListen}>
                  <Volume2 size={18} /> Nghe câu tiếng Anh
                </button>
              )}
              {heard && exercise.type === 'listening' && <p className="error-hint">{heard}</p>}

              <form onSubmit={grade}>
                {exercise.type === 'choice' ? (
                  <div className="answer-list">
                    {exercise.options.map((option) => (
                      <button
                        type="button"
                        className={`answer-option ${answer === option ? 'answer-selected' : ''} ${
                          result !== null && option === exercise.answer ? 'answer-correct' : ''
                        } ${
                          result === false && answer === option && option !== exercise.answer
                            ? 'answer-wrong'
                            : ''
                        }`}
                        key={option}
                        onClick={() => {
                          if (result === null) setAnswer(option);
                        }}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                ) : (
                  <input
                    className="exercise-input"
                    autoComplete="off"
                    value={answer}
                    onChange={(event) => {
                      setAnswer(event.target.value);
                      if (result !== null) setResult(null);
                    }}
                    placeholder={
                      exercise.type === 'order'
                        ? 'Nhập câu theo đúng thứ tự…'
                        : exercise.type === 'listening'
                          ? 'Gõ lại câu bạn vừa nghe…'
                          : 'Nhập câu trả lời…'
                    }
                  />
                )}

                {result !== null && (
                  <div
                    className={`feedback-box ${result ? 'correct-feedback' : 'incorrect-feedback'}`}
                  >
                    {result ? <CheckCircle2 size={16} /> : <Lightbulb size={16} />}
                    <span>
                      {result ? 'Chính xác! Giỏi lắm.' : `Chưa đúng. Đáp án: ${exercise.answer}`}
                    </span>
                  </div>
                )}

                <div className="modal-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      setStep(2);
                      setResult(null);
                    }}
                  >
                    <ArrowLeft size={15} /> Quay lại
                  </button>
                  <button
                    className="primary-button"
                    type="submit"
                    disabled={result === null && !answer.trim()}
                  >
                    {result === true ? 'Câu tiếp theo' : result === false ? 'Thử lại' : 'Kiểm tra'}{' '}
                    <Check size={15} />
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

export function LessonModal(props) {
  return <LessonModalContent key={props.unit.id} {...props} />;
}
