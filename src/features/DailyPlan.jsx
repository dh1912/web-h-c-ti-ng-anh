import {dailyLearningPlan} from '../utils/daily-plan.js';
const skillLabels={grammar:'ngữ pháp',vocabulary:'từ vựng',writing:'sắp xếp câu',reading:'đọc hiểu',listening:'nghe'};
export default function DailyPlan({progress,levels,selectNav,startFeatured}){
 const p=dailyLearningPlan(progress,levels);
 return <section className="panel feature-panel daily-plan"><h3>Kế hoạch học hôm nay</h3><p>{p.remaining?('Còn '+p.remaining+' phút để đạt mục tiêu.'):'Đã đạt mục tiêu thời gian hôm nay.'}</p><div className="skill-stat-grid">
 <article><strong>{p.review} phút ôn từ</strong><p>{p.due} từ đến hạn</p><button className="secondary-button" onClick={()=>selectNav('Tiến độ')}>Mở trung tâm ôn tập</button></article>
 <article><strong>{p.practice} phút luyện điểm yếu</strong><p>{p.weakSkill?skillLabels[p.weakSkill]:'Chưa đủ dữ liệu hoặc không có kỹ năng dưới 80%'}</p><button className="secondary-button" onClick={()=>selectNav('Tiến độ')}>Mở luyện kỹ năng</button></article>
 <article><strong>{p.lesson} phút học bài</strong><p>Bài tiếp theo theo lộ trình mở khóa.</p><button className="primary-button" onClick={startFeatured}>Học theo kế hoạch</button></article>
 </div><p className="quiet-hint">Gợi ý phân bổ thời gian dựa trên lịch ôn và kết quả luyện, không phải dự đoán CEFR.</p></section>;
}
