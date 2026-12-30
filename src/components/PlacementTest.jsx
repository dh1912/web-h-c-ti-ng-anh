import { useState } from 'react';
import { ArrowRight, Lightbulb, Trophy } from 'lucide-react';
import { CEFR_COURSE, LEVEL_ORDER } from '../data/catalog.js';
import { Modal } from './Modal.jsx';

const QUESTION_BANK = [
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
];

function randomInt(maxExclusive) {
  if (globalThis.crypto?.getRandomValues) {
    const buffer = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buffer);
    return buffer[0] % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

function shuffleItems(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = randomInt(index + 1);
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }
  return shuffled;
}

function buildPlacementQuestions() {
  // Keep at least three questions from each CEFR band, then shuffle the full 20-question test.
  const required = LEVEL_ORDER.flatMap((band) =>
    shuffleItems(QUESTION_BANK.filter((question) => question.level === band)).slice(0, 3),
  );
  const remaining = shuffleItems(
    QUESTION_BANK.filter((question) => !required.includes(question)),
  ).slice(0, 2);

  return shuffleItems([...required, ...remaining]).slice(0, 20);
}

export function PlacementTest({ onComplete, onClose }) {
  const [questions] = useState(buildPlacementQuestions);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [picked, setPicked] = useState(null);

  const question = questions[index];

  const choose = (option) => {
    if (picked !== null) return;
    setPicked(option);
    setAnswers((previous) => [...previous.slice(0, index), option]);
  };

  const next = () => {
    if (index < questions.length - 1) {
      setIndex((prev) => prev + 1);
      setPicked(null);
      return;
    }

    const finalAnswers = [...answers.slice(0, index), picked];
    const score = finalAnswers.reduce(
      (sum, answer, questionIndex) => sum + (answer === questions[questionIndex].answer ? 1 : 0),
      0,
    );
    const levelIndex = Math.min(LEVEL_ORDER.length - 1, Math.floor((score / questions.length) * LEVEL_ORDER.length));
    onComplete(LEVEL_ORDER[levelIndex], score, questions.length);
  };

  if (!questions.length) {
    return (
      <Modal title="Bài kiểm tra xếp lớp" onClose={onClose}>
        <p>Đang tạo bộ câu hỏi…</p>
      </Modal>
    );
  }

  return (
    <Modal title="Bài kiểm tra xếp lớp" onClose={onClose}>
      <div className="quiz-progress-row">
        <span>
          Câu {index + 1} / {questions.length}
        </span>
        <strong>{Math.round((index / questions.length) * 100)}%</strong>
      </div>
      <div className="quiz-progress">
        <i style={{ width: `${(index / questions.length) * 100}%` }} />
      </div>

      <p className="quiz-prompt">{question.prompt}</p>

      <div className="answer-list">
        {question.options.map((answerText, option) => (
          <button
            key={answerText}
            type="button"
            onClick={() => choose(option)}
            className={`answer-option ${
              picked === option
                ? option === question.answer
                  ? 'answer-correct'
                  : 'answer-wrong'
                : ''
            }`}
          >
            {answerText}
            {picked === option && <span>{option === question.answer ? '✓' : '×'}</span>}
          </button>
        ))}
      </div>

      {picked !== null && (
        <div className="feedback-box">
          <Lightbulb size={16} />
          <span>{question.hint}</span>
        </div>
      )}

      <div className="modal-actions">
        <span className="quiet-hint">Chọn một đáp án để tiếp tục</span>
        <button
          type="button"
          className="primary-button"
          disabled={picked === null}
          onClick={next}
        >
          {index === questions.length - 1 ? 'Xem kết quả' : 'Câu tiếp theo'}{' '}
          <ArrowRight size={16} />
        </button>
      </div>
    </Modal>
  );
}

export function PlacementResult({ level, score, total, onClose, onLearn }) {
  const levelName = CEFR_COURSE.find((item) => item.id === level)?.name;

  return (
    <Modal title="Kết quả bài kiểm tra" onClose={onClose}>
      <div className="result-hero">
        <span className="result-icon">
          <Trophy size={26} />
        </span>
        <span className="eyebrow muted-eyebrow">CẤP ĐỘ GỢI Ý</span>
        <strong>{level}</strong>
        <b>{levelName}</b>
        <span>
          {score}/{total} câu đúng · Bài kiểm tra chỉ mang tính tham khảo
        </span>
      </div>

      <div className="feedback-box">
        <Lightbulb size={16} />
        <span>
          Bạn có thể làm quen với Unit 1 ở cấp độ {level}. Hãy chọn bất kỳ cấp độ nào phù hợp với
          mục tiêu của mình.
        </span>
      </div>

      <div className="modal-actions">
        <button type="button" className="secondary-button" onClick={onClose}>
          Để sau
        </button>
        <button type="button" className="primary-button" onClick={onLearn}>
          Bắt đầu học <ArrowRight size={16} />
        </button>
      </div>
    </Modal>
  );
}
