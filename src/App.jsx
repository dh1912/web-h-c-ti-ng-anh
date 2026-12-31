import { createElement, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  AudioLines,
  BookOpen,
  Check,
  ChevronDown,
  CircleHelp,
  Download,
  FileText,
  House,
  Menu,
  Moon,
  NotebookPen,
  Search,
  Sparkles,
  Sun,
  UserRound,
  X,
} from 'lucide-react';
import { API_ENABLED } from './config/env.js';
import { CEFR_COURSE, IT_COURSE_LEVELS, searchUnits } from './data/catalog.js';
import { addStudy } from './services/progress.js';
import { useAuthProgress } from './hooks/useAuthProgress.js';
import { usePwaInstall } from './hooks/usePwaInstall.js';
import { useTheme } from './hooks/useTheme.js';
import { useToast } from './hooks/useToast.js';
import { AITutorModal } from './components/AITutorModal.jsx';
import AuthModal from './components/AuthModal.jsx';
import { DashboardPage } from './components/DashboardPage.jsx';
import { LessonModal } from './components/LessonModal.jsx';
import { PlacementResult, PlacementTest } from './components/PlacementTest.jsx';
import { RoadmapPage } from './components/RoadmapPage.jsx';
import { CheatSheetPage, ProfilePage, ProgressPage } from './components/SecondaryPages.jsx';
import { VocabularyReview } from './components/VocabularyReview.jsx';

const NAV_ITEMS = [
  { label: 'Trang chủ', hash: '#home', icon: House },
  { label: 'Lộ trình học', hash: '#roadmap', icon: BookOpen },
  { label: 'Dev cheat sheet', hash: '#cheatsheet', icon: FileText },
  { label: 'Ôn từ vựng', hash: '#review', icon: AudioLines },
  { label: 'Gia sư AI', hash: '#tutor', icon: Sparkles },
  { label: 'Tiến độ', hash: '#progress', icon: NotebookPen },
  { label: 'Hồ sơ', hash: '#profile', icon: UserRound },
];

const HASH_TO_LABEL = new Map(NAV_ITEMS.map((item) => [item.hash, item.label]));
const LABEL_TO_HASH = new Map(NAV_ITEMS.map((item) => [item.label, item.hash]));

function resolveLabelFromHash() {
  if (typeof window === 'undefined') return 'Trang chủ';
  const hash = window.location.hash.toLowerCase();
  return HASH_TO_LABEL.get(hash) || 'Trang chủ';
}

function getInitials(account) {
  if (!account?.name) return '👤';
  return account.name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function App() {
  const { notice, notify, clearNotice } = useToast();
  const { dark, toggleDark, textScale, setTextScale } = useTheme();
  const {
    installPrompt,
    iosInstall,
    installRecorded,
    installHelpOpen,
    setInstallHelpOpen,
    triggerInstall,
    markIosInstalled,
  } = usePwaInstall({ notify });
  const { account, progress, setProgress, submitAuth, handleLogout } = useAuthProgress({ notify });

  const [active, setActive] = useState(resolveLabelFromHash);
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState('');
  const [placementResult, setPlacementResult] = useState(null);
  const [lesson, setLesson] = useState(null);
  const [search, setSearch] = useState('');
  const [authMode, setAuthMode] = useState('');

  useEffect(() => {
    const syncFromHash = () => {
      setActive(resolveLabelFromHash());
      setMenuOpen(false);
    };
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        document.querySelector('[aria-label="Tìm kiếm bài học"]')?.focus();
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  const selectNav = useCallback((label) => {
    const targetHash = LABEL_TO_HASH.get(label) || '#home';
    setActive(label);
    setMenuOpen(false);
    setSearch('');
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  }, []);

  const closeModal = useCallback(() => setModal(''), []);

  const openPlacement = useCallback(() => {
    setPlacementResult(null);
    setModal('placement');
  }, []);

  const finishPlacement = useCallback(
    (level, score, total) => {
      setPlacementResult({ level, score, total });
      setProgress((previous) => ({
        ...addStudy(previous, 5),
        xp: previous.xp + 20,
        level,
        placementLevel: level,
        placementCompleted: true,
        scores: [
          ...previous.scores,
          {
            date: new Date().toLocaleDateString('vi-VN'),
            score: Math.round((score / total) * 100),
          },
        ],
      }));
      setModal('placement-result');
    },
    [setProgress],
  );

  const openLesson = useCallback((level, unit) => {
    setLesson({ level, unit });
    setModal('lesson');
  }, []);

  const selectLevelAndOpenRoadmap = useCallback(
    (levelId) => {
      setProgress((previous) => ({ ...previous, level: levelId }));
      selectNav('Lộ trình học');
    },
    [selectNav, setProgress],
  );

  const handleAuthSubmit = async (credentials) => {
    await submitAuth(authMode, credentials);
    setAuthMode('');
  };

  const handleSignOut = useCallback(async () => {
    const ok = await handleLogout();
    if (ok) {
      selectNav('Trang chủ');
    }
  }, [handleLogout, selectNav]);

  const filteredSearch = useMemo(() => searchUnits(search), [search]);

  const nextLesson = useMemo(() => {
    const level = CEFR_COURSE.find((item) => item.id === progress.level) || CEFR_COURSE[0];
    const unit =
      level.units.find((item) => !progress.completedUnits.includes(item.id)) || level.units[0];
    return { level, unit };
  }, [progress.level, progress.completedUnits]);

  const initials = getInitials(account);

  return (
    <div className={`app-shell ${dark ? 'theme-dark' : ''}`}>
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <a
          className="brand"
          href="#home"
          onClick={(event) => {
            event.preventDefault();
            selectNav('Trang chủ');
          }}
          aria-label="Lingua trang chủ"
        >
          <span className="brand-icon">
            <AudioLines size={21} />
          </span>
          <span>
            lingua<span className="brand-dot">.</span>
          </span>
        </a>

        <div className="sidebar-label">KHÔNG GIAN HỌC TẬP</div>
        <nav className="main-nav" aria-label="Điều hướng chính">
          {NAV_ITEMS.map(({ label, icon }) => (
            <button
              type="button"
              key={label}
              className={`nav-link ${active === label ? 'selected' : ''}`}
              onClick={() => selectNav(label)}
            >
              {createElement(icon, { size: 18, strokeWidth: 1.8 })}
              <span>{label}</span>
              {label === 'Gia sư AI' && <span className="new-tag">AI</span>}
              {label === 'Ôn từ vựng' && progress.learnedWords.length > 0 && (
                <span className="new-tag">{progress.learnedWords.length}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-label level-label">
          CẤP ĐỘ CỦA BẠN <ChevronDown size={14} />
        </div>
        <div className="level-list">
          {CEFR_COURSE.map((level) => (
            <button
              type="button"
              key={level.id}
              className={`level-link ${progress.level === level.id ? 'current-level' : ''}`}
              onClick={() => selectLevelAndOpenRoadmap(level.id)}
            >
              <span className="level-dot" style={{ '--level': level.color }} />
              <span>{level.id}</span>
              <span className="level-name">{level.name}</span>
              {progress.level === level.id && (
                <span className="level-check">
                  <Check size={12} />
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">
              <CircleHelp size={19} />
            </div>
            <strong>Cần một chút trợ giúp?</strong>
            <p>Khám phá hướng dẫn học tập dành cho bạn.</p>
            <button
              type="button"
              onClick={() =>
                notify('Chọn cấp độ, học unit theo thứ tự và ôn lại từ vựng thường xuyên.')
              }
            >
              Xem hướng dẫn <ArrowRight size={14} />
            </button>
          </div>

          <div className="account-controls">
            {account && (
              <button type="button" className="account-logout" onClick={handleSignOut}>
                Đăng xuất
              </button>
            )}
            <button
              type="button"
              className="profile-button"
              onClick={() => (account ? selectNav('Hồ sơ') : setAuthMode('login'))}
              aria-label={account ? `Hồ sơ ${account.name}` : 'Đăng nhập hoặc đăng ký'}
            >
              <span className="avatar">{initials}</span>
              <span className="profile-copy">
                <strong>{account?.name || 'Đăng nhập'}</strong>
                <small>
                  {account ? `${progress.level} · Tài khoản của tôi` : 'Đăng ký miễn phí'}
                </small>
              </span>
              <ChevronDown size={16} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-content" id="home">
        <header className="topbar">
          <button
            type="button"
            className="mobile-menu icon-button"
            aria-label="Mở menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <div className="breadcrumb">
            Không gian học tập <span>/</span> <strong>{active}</strong>
          </div>

          <div className="topbar-actions">
            <div className="search-wrapper">
              <label className="search-button">
                <Search size={17} />
                <input
                  className="search-input"
                  aria-label="Tìm kiếm bài học"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Tìm kiếm bài học..."
                />
                <kbd>Ctrl K</kbd>
              </label>
              {search.trim() && (
                <div className="search-results">
                  {filteredSearch.length ? (
                    filteredSearch.map(({ level, unit }) => (
                      <button
                        type="button"
                        key={unit.id}
                        onClick={() => {
                          openLesson(level, unit);
                          setSearch('');
                        }}
                      >
                        <span className="level-code">{level.id}</span>
                        <span>
                          <strong>{unit.title}</strong>
                          <small>
                            {unit.theme} · {unit.grammar.title}
                          </small>
                        </span>
                        <ArrowRight size={15} />
                      </button>
                    ))
                  ) : (
                    <span className="search-empty">Chưa tìm thấy bài học phù hợp.</span>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              className="icon-button theme-toggle"
              aria-label="Đổi giao diện sáng tối"
              onClick={toggleDark}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <button
              type="button"
              className="notification-button"
              aria-label="Mục tiêu hôm nay"
              onClick={() =>
                notify(
                  `${progress.dailyGoal} phút mỗi ngày — ${progress.studyMinutes} phút đã tích lũy.`,
                )
              }
            >
              <span />
            </button>

            <button
              type="button"
              className="avatar top-avatar auth-avatar"
              aria-label={account ? 'Hồ sơ tài khoản' : 'Mở đăng nhập'}
              title={account ? account.name : 'Đăng nhập / đăng ký'}
              onClick={() => (account ? selectNav('Hồ sơ') : setAuthMode('login'))}
            >
              {initials}
            </button>
          </div>
        </header>

        <div className="page-content">
          {active === 'Trang chủ' && (
            <DashboardPage
              account={account}
              progress={progress}
              nextLesson={nextLesson}
              onSelectNav={selectNav}
              onOpenPlacement={openPlacement}
              onStartFeatured={() => openLesson(nextLesson.level, nextLesson.unit)}
              onSelectLevel={selectLevelAndOpenRoadmap}
            />
          )}

          {active === 'Lộ trình học' && (
            <RoadmapPage
              progress={progress}
              itLevels={IT_COURSE_LEVELS}
              onOpenLesson={openLesson}
              onPlacement={openPlacement}
              onLevel={(levelId) => setProgress((previous) => ({ ...previous, level: levelId }))}
            />
          )}

          {active === 'Dev cheat sheet' && <CheatSheetPage onNotify={notify} />}

          {active === 'Tiến độ' && (
            <ProgressPage
              progress={progress}
              onPlacement={openPlacement}
              onReview={() => setModal('review')}
            />
          )}

          {active === 'Hồ sơ' && (
            <ProfilePage
              progress={progress}
              setProgress={setProgress}
              account={account}
              production={API_ENABLED}
              onLogout={handleSignOut}
              textScale={textScale}
              onTextScale={setTextScale}
              onNotify={notify}
            />
          )}

          {active === 'Gia sư AI' && (
            <div className="feature-page tutor-page">
              <div className="feature-title">
                <span className="eyebrow muted-eyebrow">LUYỆN TẬP CÙNG GIA SƯ RIÊNG</span>
                <h2>Gia sư AI</h2>
                <p>
                  Hội thoại tiếng Anh theo trình độ {progress.level}, sửa lỗi và giải thích bằng
                  tiếng Việt.
                </p>
              </div>
              <div className="tutor-landing panel">
                <span className="tutor-avatar">
                  <Sparkles size={22} />
                </span>
                <div>
                  <h3>Một người bạn đồng hành trên hành trình tiếng Anh.</h3>
                  <p>Thực hành hội thoại, hỏi ngữ pháp, hoặc gửi một câu để được sửa lỗi.</p>
                </div>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => setModal('tutor')}
                >
                  Bắt đầu trò chuyện <ArrowRight size={16} />
                </button>
                <small>
                  Sẵn sàng trò chuyện ngay với AI tích hợp sẵn (hoặc kết nối Gemini / OpenAI /
                  Groq / DeepSeek trong cài đặt).
                </small>
              </div>
            </div>
          )}

          {active === 'Ôn từ vựng' && (
            <div className="feature-page">
              <div className="feature-title">
                <span className="eyebrow muted-eyebrow">ÔN TẬP THÔNG MINH</span>
                <h2>Từ vựng của bạn</h2>
                <p>
                  {progress.learnedWords.length} từ đã ghi nhớ · lịch ôn được điều chỉnh theo khả
                  năng nhớ của bạn.
                </p>
              </div>
              <div className="panel review-dashboard">
                <BookOpen size={25} />
                <strong>{progress.learnedWords.length} từ đã học</strong>
                <p>
                  Chạm vào nút bên dưới để ôn từ General English & IT English với flashcard, phát
                  âm, phiên âm và câu ví dụ.
                </p>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => setModal('review')}
                >
                  Bắt đầu ôn tập <AudioLines size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Điều hướng di động">
        {[NAV_ITEMS[0], NAV_ITEMS[1], NAV_ITEMS[5], NAV_ITEMS[6]].map(({ label, icon }) => (
          <button
            type="button"
            key={label}
            className={active === label ? 'selected' : ''}
            aria-current={active === label ? 'page' : undefined}
            onClick={() => selectNav(label)}
          >
            {createElement(icon, { size: 20 })}
            <span>{label === 'Lộ trình học' ? 'Lộ trình' : label}</span>
          </button>
        ))}
      </nav>

      {!installRecorded && (installPrompt || iosInstall) && (
        <button type="button" className="install-app-button" onClick={triggerInstall}>
          <Download size={16} /> {iosInstall ? 'Cài trên iPhone' : 'Cài ứng dụng'}
        </button>
      )}

      {installRecorded && (
        <span className="install-recorded-badge">
          <Check size={15} /> Đã cài trên thiết bị này
        </span>
      )}

      {installHelpOpen && (
        <div
          className="install-help-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setInstallHelpOpen(false);
          }}
        >
          <section
            className="install-help-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-help-title"
          >
            <button
              className="auth-close"
              type="button"
              aria-label="Đóng"
              onClick={() => setInstallHelpOpen(false)}
            >
              <X size={19} />
            </button>
            <span className="install-help-icon">
              <Download size={22} />
            </span>
            <span className="eyebrow muted-eyebrow">CÀI ỨNG DỤNG TRÊN IPHONE</span>
            <h2 id="install-help-title">Thêm Lingua vào Màn hình chính</h2>
            <ol>
              <li>
                Mở trang này bằng <strong>Safari</strong> trên iPhone.
              </li>
              <li>
                Nhấn nút <strong>Chia sẻ</strong> ở thanh công cụ.
              </li>
              <li>
                Chọn <strong>Thêm vào Màn hình chính</strong>, rồi nhấn <strong>Thêm</strong>.
              </li>
            </ol>
            <p className="install-help-note">
              Sau khi mở Lingua từ biểu tượng mới, hệ thống sẽ tự ghi nhận thiết bị đã cài ứng
              dụng.
            </p>
            <div className="modal-actions">
              <button
                className="secondary-button"
                type="button"
                onClick={() => setInstallHelpOpen(false)}
              >
                Để sau
              </button>
              <button className="primary-button" type="button" onClick={markIosInstalled}>
                Tôi đã thêm
              </button>
            </div>
          </section>
        </div>
      )}

      {menuOpen && (
        <button
          type="button"
          className="mobile-scrim"
          aria-label="Đóng menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {modal === 'placement' && (
        <PlacementTest onClose={closeModal} onComplete={finishPlacement} />
      )}

      {modal === 'placement-result' && placementResult && (
        <PlacementResult
          {...placementResult}
          onClose={closeModal}
          onLearn={() => {
            const found = CEFR_COURSE.find((item) => item.id === placementResult.level);
            selectNav('Lộ trình học');
            closeModal();
            if (found) notify(`Đã chọn lộ trình ${found.id}. Bắt đầu với Unit 1!`);
          }}
        />
      )}

      {modal === 'lesson' && lesson && (
        <LessonModal
          level={lesson.level}
          unit={lesson.unit}
          progress={progress}
          setProgress={setProgress}
          onClose={closeModal}
        />
      )}

      {modal === 'review' && (
        <VocabularyReview progress={progress} setProgress={setProgress} onClose={closeModal} />
      )}

      {modal === 'tutor' && <AITutorModal level={progress.level} onClose={closeModal} />}

      {authMode && (
        <AuthModal
          mode={authMode}
          onClose={() => setAuthMode('')}
          onSwitch={setAuthMode}
          onSubmit={handleAuthSubmit}
          production={API_ENABLED}
        />
      )}

      {notice && (
        <div className="toast" role="status">
          {notice}
          <button type="button" onClick={clearNotice} aria-label="Đóng">
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;