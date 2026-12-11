import { createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, AudioLines, BookOpen, Check, ChevronDown, CircleHelp, Clock3, Flame, House, Menu, Moon, NotebookPen, Search, Sparkles, Sun, Target, Trophy, UserRound, X, Download, FileText } from 'lucide-react';
import { levels } from './data/levels.js';
import {currentStreak} from './utils/learning-stats.js';
import {loadStoredProgress,saveStoredProgress} from './utils/progress-store.js';
import { addStudy, dayKey, eligibleUnit, initialProgress, exportProgressBackup, loadRemoteProgress, saveRemoteProgress } from './utils/progress.js';
import IT_COURSE from './data/it-course.json';
import CHEATSHEET from './data/cheatsheet.json';
import { CEFR_COURSE } from './data/course-data.js';
import { AITutor, LessonModal, PlacementResult, PlacementTest, ProfilePage, ProgressPage, Roadmap, VocabularyReview } from './components/Learning.jsx';
import AuthModal from './components/AuthModal.jsx';
import { RecoveryModal } from './components/AccountSecurity.jsx';
import {rememberLatest,readDurablePending,persistPendingDurably,withAccountSyncLock,clearDurablePending,retryDelay,isRetryable,resolveSnapshot,mergeProgressSnapshots} from './utils/sync-journal.js';
import {useLessonOutbox} from './hooks/useLessonOutbox.js';
import { useStudyTimer } from './hooks/useStudyTimer.js';
import { clearAiSettings, clearPersistedAiKeys } from './utils/ai-tutor.js';
import { loadSession, loginUser, logoutRemote, registerUser, restoreSession, API_ENABLED } from './utils/auth.js';

const NAV = [{ label: 'Trang chủ', icon: House }, { label: 'Lộ trình học', icon: BookOpen }, { label: 'Sổ tay lập trình', icon: FileText }, { label: 'Ôn từ vựng', icon: AudioLines }, { label: 'Gia sư AI', icon: Sparkles }, { label: 'Tiến độ', icon: NotebookPen }, { label: 'Hồ sơ', icon: UserRound }];

function App() {
  useEffect(()=>{clearPersistedAiKeys();},[]);
  const [progress, setProgressValue] = useState({...initialProgress});
  const progressRef=useRef(progress);
  const setProgressState=useCallback(next=>{progressRef.current=next;setProgressValue(next);},[]);
  const [storageReady,setStorageReady]=useState(false);
  const [,setCalendarDay]=useState(()=>dayKey());
  useEffect(()=>{const timer=window.setInterval(()=>setCalendarDay(dayKey()),60000);return()=>window.clearInterval(timer);},[]);
  const [dark, setDark] = useState(() => { try { const saved = localStorage.getItem('lingua-theme'); return saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches; } catch { return window.matchMedia('(prefers-color-scheme: dark)').matches; } });
  const [themeExplicit, setThemeExplicit] = useState(() => { try { return localStorage.getItem('lingua-theme') !== null; } catch { return true; } });
  const [textScale, setTextScale] = useState(() => { try { return localStorage.getItem('lingua-text-scale') || 'normal'; } catch { return 'normal'; } });
  const [active, setActive] = useState('Trang chủ'); const [menuOpen, setMenuOpen] = useState(false); const [notice, setNotice] = useState('');
  const [modal, setModal] = useState(''); const [result, setResult] = useState(null); const [lesson, setLesson] = useState(null); const [search, setSearch] = useState('');
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [iosInstall] = useState(() => { try { return /iphone|ipad|ipod/i.test(window.navigator.userAgent) && !(window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches); } catch { return false; } });
  const [installRecorded, setInstallRecorded] = useState(() => { try { return localStorage.getItem('lingua-install-recorded') === 'true'; } catch { return false; } });
  const notify = useCallback((text) => { setNotice(text); window.setTimeout(() => setNotice(''), 3500); }, []);
  const [account, setAccount] = useState(() => API_ENABLED ? null : loadSession());
  const activeAccount = useRef(account);
  useEffect(()=>{activeAccount.current=account;},[account]);
  const [authMode, setAuthMode] = useState('');
  const [authReady, setAuthReady] = useState(!API_ENABLED);
  const remoteReady = useRef(!API_ENABLED);
  const sync = useRef(null);
  const [syncStatus,setSyncStatus]=useState('');
  const [syncTick,setSyncTick]=useState(0);
  const [sessionRetry,setSessionRetry]=useState(0);
  const [sessionError,setSessionError]=useState(false);
  useEffect(()=>{let cancelled=false;loadStoredProgress(API_ENABLED?null:loadSession()).then(p=>{if(!cancelled)setProgressState(p);}).catch(()=>{if(!cancelled)setSyncStatus('storage-error');}).finally(()=>{if(!cancelled)setStorageReady(true);});return()=>{cancelled=true;};},[setProgressState]);
  const initializeSync = useCallback(async (session) => {
    const remote = await loadRemoteProgress(session.email);
    const pending=await readDurablePending(session);
    const result=resolveSnapshot(remote,pending);
    const next=result.progress;
    await saveStoredProgress(next,session,{archive:true});
    sync.current = { email: session.email, revision: remote.revision, saved: JSON.stringify(remote.progress||initialProgress), queue: Promise.resolve(), conflict:result.conflict, pendingRevision:pending?.revision??null, attempts:0, latest:next };
    if(pending&&!result.conflict&&JSON.stringify(next)===JSON.stringify(remote.progress||initialProgress))await clearDurablePending(session,pending.progress);
    setSyncStatus(result.conflict?'conflict':pending&&JSON.stringify(next)!==JSON.stringify(remote.progress||initialProgress)?'pending':'saved');
    return next;
  }, []);
  const setProgress = useCallback(update=>{if(activeAccount.current?.email!==account?.email)return;const previous=progressRef.current;const next=typeof update==='function'?update(previous):update;if(next===previous)return;setProgressState(next);const context=sync.current;const own=context?.email===account?.email?context:null;if(own)rememberLatest(own,next);const revision=own?(own.conflict?own.pendingRevision:own.revision):null;saveStoredProgress(next,account,{pending:API_ENABLED&&Boolean(account),revision}).catch(()=>{if(activeAccount.current?.email===account?.email)setSyncStatus('storage-error');});},[account,setProgressState]);
  const lessonOutbox=useLessonOutbox(account,API_ENABLED&&authReady,setProgress);
  useStudyTimer(['placement','lesson','review','tutor'].includes(modal),setProgress);
  useEffect(() => {
    if (!API_ENABLED||!storageReady) return;
    let cancelled = false;
    restoreSession().then(async (session) => {
      if (cancelled) return;
      setSessionError(false);
      const changed=activeAccount.current?.email!==session?.email;
      if(changed){remoteReady.current=false;sync.current=null;activeAccount.current=session;setProgressState({...initialProgress});setModal('');setLesson(null);}
      setAccount(session);
      if(!session){sync.current=null;setProgressState(await loadStoredProgress(null).catch(()=>({...initialProgress})));setSyncStatus('');setModal('');setLesson(null);}
      if (session) {
        try { const next = await initializeSync(session); if (!cancelled) setProgressState(next); }
        catch { if (!cancelled) { setProgressState(await loadStoredProgress(session).catch(()=>({...initialProgress}))); setAuthReady(true); setSyncStatus('unavailable'); setNotice('Không tải được tiến độ từ máy chủ.'); } return; }
      }
      remoteReady.current = true;
      setAuthReady(true);
    }).catch(()=>{if(!cancelled){setSessionError(true);setAuthReady(false);setSyncStatus('unavailable');}});
    return () => { cancelled = true; };
  }, [initializeSync,sessionRetry,storageReady,setProgressState]);
  useEffect(() => {
    const context = sync.current;
    if (!API_ENABLED || !authReady || !account || !remoteReady.current || context?.email !== account.email || context.conflict || context.saved === JSON.stringify(progress)) return;
    context.latest=progress;
    let retryTimer;
    const timer = window.setTimeout(() => {
      context.queue = context.queue.then(()=>withAccountSyncLock(account,async () => {
        if (sync.current !== context || !remoteReady.current || context.conflict || context.saved === JSON.stringify(progress)) return;
        const persisted=await persistPendingDurably(account,context.revision,progress);
        if(!persisted.ok){setSyncStatus('storage-error');return;}
        if(sync.current!==context||context.conflict||!remoteReady.current)return;
        setSyncStatus('pending');
        try { const result=await saveRemoteProgress(progress,context.email,context.revision);context.revision=result.revision;context.saved=JSON.stringify(result.progress);context.attempts=0;if(sync.current!==context)return;const unchanged=JSON.stringify(context.latest)===JSON.stringify(progress);if(unchanged){context.latest=result.progress;await saveStoredProgress(result.progress,account);if(sync.current!==context)return;if(JSON.stringify(context.latest)===JSON.stringify(result.progress)){setProgressState(result.progress);setSyncStatus(await clearDurablePending(account,progress)?'saved':'pending');}else{await saveStoredProgress(context.latest,account,{pending:true,revision:context.revision});setSyncStatus('pending');}}else{try{await saveStoredProgress(context.latest,account,{pending:true,revision:context.revision});setSyncStatus('pending');}catch{setSyncStatus('storage-error');}} }
        catch (error) { if (sync.current !== context) return; if (error.status === 409) { context.pendingRevision=context.revision;context.conflict=true;setSyncStatus('conflict'); } else if(error.status===401){remoteReady.current=false;setSyncStatus('expired');} else if(isRetryable(error)){setSyncStatus('pending');context.attempts++;retryTimer=window.setTimeout(()=>setSyncTick(n=>n+1),retryDelay(context.attempts));}else{setSyncStatus('rejected');} }
      }));
    }, 700);
    return () => {window.clearTimeout(timer);window.clearTimeout(retryTimer);};
  }, [progress, account, authReady, syncTick,setProgressState]);
  useEffect(()=>{const online=()=>{setSyncTick(n=>n+1);if(sessionError||syncStatus==='unavailable')setSessionRetry(n=>n+1);};window.addEventListener('online',online);return()=>window.removeEventListener('online',online);},[sessionError,syncStatus]);
  const resolveConflict=async(merge)=>{
    const context=sync.current;if(!account||!context||context.email!==account.email||!context.conflict)return;
    try{const remote=await loadRemoteProgress(account.email);if(sync.current!==context)return;const server=remote.progress||initialProgress;const local=context.latest||progress;const next=merge?mergeProgressSnapshots(local,server):server;await saveStoredProgress(next,account,{archive:true});context.revision=remote.revision;context.saved=JSON.stringify(server);context.latest=next;context.conflict=false;context.attempts=0;if(merge)await saveStoredProgress(next,account,{pending:true,revision:context.revision});if(!merge){const pending=await readDurablePending(account);if(pending&&!await clearDurablePending(account,pending.progress)){context.conflict=true;setSyncStatus('storage-error');return;}}setProgressState(next);setSyncStatus(merge?'pending':'saved');setSyncTick(n=>n+1);}catch{notify('Không tải được bản máy chủ. Bản trên thiết bị vẫn được giữ.');}
  };
  useEffect(() => { const shortcut = (event) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); document.querySelector('[aria-label="Tìm kiếm bài học"]')?.focus(); } }; window.addEventListener('keydown', shortcut); return () => window.removeEventListener('keydown', shortcut); }, []);
  useEffect(() => { if (themeExplicit) { try { localStorage.setItem('lingua-theme', dark ? 'dark' : 'light'); } catch { /* Storage unavailable */ } } }, [dark, themeExplicit]);
  useEffect(() => { const media = window.matchMedia('(prefers-color-scheme: dark)'); const update = () => { if (!themeExplicit) setDark(media.matches); }; media.addEventListener?.('change', update); return () => media.removeEventListener?.('change', update); }, [themeExplicit]);
  useEffect(() => {
    const isStandalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
    const markInstalled = () => {
      setInstallRecorded(true);
      try { localStorage.setItem('lingua-install-recorded', 'true'); } catch { /* Storage unavailable */ }
    };
    if (isStandalone) markInstalled();
    const promptInstall = (event) => { event.preventDefault(); setInstallPrompt(event); };
    const appInstalled = () => markInstalled();
    window.addEventListener('beforeinstallprompt', promptInstall);
    window.addEventListener('appinstalled', appInstalled);
    if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js').catch(() => {});
    return () => {
      window.removeEventListener('beforeinstallprompt', promptInstall);
      window.removeEventListener('appinstalled', appInstalled);
    };
  }, []);
  const closeModal = useCallback(() => setModal(''), []);
  const openPlacement = () => { setResult(null); setModal('placement'); };
  const finishPlacement = (level, score, total, verifiedXp) => { setResult({ level, score, total }); setProgress((p) => ({ ...addStudy(p, 0), xp: API_ENABLED&&account?Math.max(p.xp,verifiedXp??0):p.xp+(p.placementCompleted?0:20), level, placementLevel: level, placementCompleted: true, scores: [...p.scores, { date: new Date().toLocaleDateString('vi-VN'), score: Math.round((score / total) * 100) }] })); setModal('placement-result'); };
  const selectNav = (label) => { setActive(label); setMenuOpen(false); setSearch(''); };
  useEffect(() => { document.documentElement.dataset.textScale = textScale; try { localStorage.setItem('lingua-text-scale', textScale); } catch { /* Storage unavailable */ } }, [textScale]);
  const submitAuth = async (credentials) => {
    if(API_ENABLED && !authReady)throw new Error('Đang kiểm tra phiên đăng nhập. Vui lòng thử lại.');
    remoteReady.current = false;
    sync.current = null;
    clearAiSettings();
    const session = authMode === 'register' ? await registerUser(credentials) : await loginUser(credentials);
    if (API_ENABLED) {
      try {
        const next = await initializeSync(session);
        setProgressState(next);
        remoteReady.current = true;
      } catch { setProgressState(await loadStoredProgress(session).catch(()=>({...initialProgress}))); setSyncStatus('unavailable'); notify('Không tải được tiến độ máy chủ; đã tạm dừng đồng bộ.'); }
    } else { setProgressState(await loadStoredProgress(session)); }
    activeAccount.current=session;setAccount(session); setAuthMode('');
  };
  const handleLogout = useCallback(async () => {
    const context = sync.current;
    const canSync = remoteReady.current;
    remoteReady.current = false;
    if (API_ENABLED && context?.email === account?.email && canSync && !context.conflict) {
      await context.queue;
      try { if (context.saved !== JSON.stringify(progress)) { const result=await saveRemoteProgress(progress,context.email,context.revision);context.revision=result.revision;context.saved=JSON.stringify(result.progress);await saveStoredProgress(result.progress,account);await clearDurablePending(account,progress); } }
      catch { notify('Tiến độ chưa đồng bộ được; bản trên thiết bị vẫn được giữ.'); }
    }
    try { await logoutRemote(); } catch { remoteReady.current = canSync; notify('Đăng xuất thất bại. Vui lòng thử lại.'); return; }
    sync.current = null;
    setSyncStatus('');
    clearAiSettings();
    activeAccount.current=null;setAccount(null); setProgressState(await loadStoredProgress(null).catch(()=>({...initialProgress}))); setActive('Trang chủ'); setModal(''); setLesson(null);
  }, [notify, account, progress,setProgressState]);
  const filteredSearch = useMemo(() => { const query = search.toLowerCase().trim(); if (!query) return []; return [...CEFR_COURSE, ...IT_COURSE.levels].flatMap((level) => level.units.filter((unit) => `${unit.title} ${unit.theme} ${unit.grammar.title} ${level.id}`.toLowerCase().includes(query)).map((unit) => ({ level, unit }))); }, [search]);
  const nextLesson = useMemo(() => { const level = CEFR_COURSE.find((item) => item.id === progress.level) || CEFR_COURSE[0]; const unit = level.units.find((item) => !progress.completedUnits.includes(item.id)) || level.units[0]; return { level, unit }; }, [progress.level, progress.completedUnits]); const startFeatured = () => { if (!eligibleUnit(nextLesson.level, nextLesson.unit, progress)) { notify('Bạn cần hoàn thành bài trước.'); return; } setLesson(nextLesson); setModal('lesson'); };
  const dashboard = <><section className="welcome-row"><div><div className="eyebrow"><span className="live-dot" /> {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase()}</div><h1>{new Date().getHours() < 12 ? 'Chào buổi sáng' : new Date().getHours() < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'}, {account?.name?.trim().split(/\s+/)[0] || 'bạn'} <span className="wave">✳</span></h1><p className="welcome-subtitle">Mỗi bước nhỏ hôm nay đưa bạn đến gần hơn với sự tự tin.</p></div><button className="goal-pill" onClick={() => selectNav('Hồ sơ')}><span className="goal-icon"><Target size={17} /></span><span>Mục tiêu hôm nay <strong>{progress.dailyGoal} phút</strong></span><ArrowRight size={15} /></button></section>
    {!progress.placementCompleted && <section className="hero-card"><div className="hero-content"><div className="hero-kicker"><span className="hero-star">✳</span> TÌM ĐÚNG ĐIỂM BẮT ĐẦU <span className="hero-kicker-line" /></div><div className="hero-title-row"><span className="hero-level">{progress.level}</span><div><h2>Học đúng trình độ,<br className="desktop-break" /> tiến bộ tự tin.</h2><p>Làm bài kiểm tra ngắn để chọn cấp độ phù hợp với bạn.</p></div></div><button className="hero-button" onClick={openPlacement}>Bắt đầu kiểm tra xếp lớp <ArrowRight size={17} /></button><div className="hero-meta"><span><Check size={14} /> 20 câu hỏi, khoảng 5 phút</span><span>Giải thích rõ bằng tiếng Việt</span></div></div><div className="hero-illustration" aria-hidden="true"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orb orb-large"><BookOpen size={49} strokeWidth={1.1} /></div><div className="orb orb-small"><Sparkles size={23} /></div><span className="float-letter letter-a">a</span><span className="float-letter letter-b">あ</span><span className="float-letter letter-c">é</span><span className="float-star">✳</span></div><div className="hero-corner-label">YOUR OWN<br />LEARNING PATH</div></section>}
    <section className="stats-grid" aria-label="Thống kê học tập"><StatCard icon={<Flame size={19} />} tone="peach" label="Chuỗi ngày học" value={`${currentStreak(progress)} ngày`} caption={currentStreak(progress) ? 'Bạn đang làm rất tốt!' : 'Bắt đầu một chuỗi mới!'} extra={<span className="streak-mini">✳ ✳ ✳ ✳ ✳ ✳ ✳</span>} /><StatCard icon={<BookOpen size={19} />} tone="lavender" label="Từ vựng đã học" value={progress.learnedWords.length} caption="Từ đã gặp trong bài học" extra={<div className="mini-progress"><i style={{ width: `${Math.min(100, progress.learnedWords.length)}%` }} /></div>} /><StatCard icon={<Clock3 size={19} />} tone="mint" label="Thời gian học" value={formatMinutes(progress.studyMinutes)} caption="Tổng thời gian tích lũy" extra={<AudioLines size={30} className="wave-icon" />} /><StatCard icon={<Trophy size={19} />} tone="yellow" label="Điểm kinh nghiệm" value={`${progress.xp} XP`} caption="Cứ học thêm để lên cấp!" extra={<div className="mini-progress xp-progress"><i style={{ width: `${progress.xp % 100 || (progress.xp ? 100 : 0)}%` }} /></div>} /></section>
    <div className="lower-grid"><section className="panel lesson-panel"><div className="section-heading"><div><span className="eyebrow muted-eyebrow">TIẾP TỤC HÀNH TRÌNH</span><h3>Bài học tiếp theo</h3></div><button className="text-link" onClick={() => selectNav('Lộ trình học')}>Xem lộ trình <ArrowRight size={15} /></button></div><div className="lesson-card"><div className="lesson-art"><span className="lesson-art-label">{nextLesson.level.id} <span>·</span> EVERYDAY ENGLISH</span><div className="lesson-sun" /><div className="lesson-book"><BookOpen size={38} /></div><span className="art-spark">✳</span><span className="art-letter">A</span><span className="art-lines">/ / /</span></div><div className="lesson-details"><div className="lesson-unit">{nextLesson.unit.id} <span>·</span> 15 phút</div><h4>{nextLesson.unit.title}</h4><p>{nextLesson.unit.theme}</p><div className="skill-tags">{['Từ vựng', 'Ngữ pháp', 'Nghe'].map((skill) => <span key={skill}>{skill}</span>)}</div><div className="lesson-footer"><span><BookOpen size={14} /> 10 từ mới</span><button onClick={startFeatured}>Bắt đầu <ArrowRight size={15} /></button></div></div></div></section>
    <section className="panel activity-panel"><div className="section-heading"><div><span className="eyebrow muted-eyebrow">BẠN ĐANG LÀM RẤT TỐT</span><h3>Hoạt động tuần này</h3></div><span className="period-select">7 ngày gần nhất <ChevronDown size={14} /></span></div><div className="activity-summary"><strong>{formatMinutes(Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return progress.dailyMinutes?.[dayKey(d)] || 0; }).reduce((a, b) => a + b, 0))} <small>tổng thời gian</small></strong><span className="trend">{Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return dayKey(d); }).filter((d) => progress.studyDays.includes(d)).length} ngày học</span></div><div className="chart" role="img" aria-label="Biểu đồ thời gian học trong 7 ngày">{Array.from({ length: 7 }, (_, i) => { const date = new Date(); date.setDate(date.getDate() - (6 - i)); const day = { day: date.toLocaleDateString('vi-VN', { weekday: 'short' }), minutes: progress.dailyMinutes?.[dayKey(date)] || 0 }; return day; }).map((day) => { const studied = day.minutes > 0; return <div className="chart-column" key={day.day}><div className="chart-track"><div className={`chart-bar ${studied ? 'bar-active' : ''}`} style={{ height: `${Math.min(100, day.minutes * 2)}%` }} title={`${day.minutes} phút`} /></div><span>{day.day}</span></div>; })}</div><div className="chart-note"><span className="chart-legend" /> Ngày có hoạt động học <span className="chart-target">Mục tiêu: {progress.dailyGoal} phút / ngày</span></div></section></div>
    <section className="levels-section"><div className="section-heading"><div><span className="eyebrow muted-eyebrow">LỘ TRÌNH CEFR</span><h3>Học theo cấp độ của bạn</h3></div><button className="text-link" onClick={() => selectNav('Lộ trình học')}>Khám phá tất cả <ArrowRight size={15} /></button></div><div className="levels-grid">{levels.map((level) => { const completed = CEFR_COURSE.find((item) => item.id === level.id)?.units.filter((unit) => progress.completedUnits.includes(unit.id)).length || 0; return <button className={`level-card ${progress.level === level.id ? 'level-current' : ''}`} key={level.id} onClick={() => { setProgress((p) => ({ ...p, level: level.id })); selectNav('Lộ trình học'); }}><span className="level-card-top"><strong>{level.id}</strong><span>{level.name}</span></span><span className="level-card-bottom"><span>{level.units} unit · {completed} hoàn thành</span><span className="level-progress"><i style={{ width: `${Math.round((completed / level.units) * 100)}%` }} /></span></span></button>; })}</div></section></>;

  const openInstallHelp = () => setInstallHelpOpen(true);
  const markIosInstalled = () => {
    setInstallRecorded(true);
    setInstallHelpOpen(false);
    try { localStorage.setItem('lingua-install-recorded', 'true'); } catch { /* Storage unavailable */ }
    notify('Đã ghi nhận bạn đã thêm Lingua vào Màn hình chính.');
  };
  if(!storageReady)return <main aria-busy="true"><p>Đang mở dữ liệu học tập…</p></main>;
  return <div className={`app-shell ${dark ? 'theme-dark' : ''}`}><aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}><a className="brand" href="#home" onClick={() => selectNav('Trang chủ')} aria-label="Lingua trang chủ"><span className="brand-icon"><AudioLines size={21} /></span><span>lingua<span className="brand-dot">.</span></span></a><div className="sidebar-label">KHÔNG GIAN HỌC TẬP</div><nav className="main-nav" aria-label="Điều hướng chính">{NAV.map(({ label, icon }) => <button key={label} className={`nav-link ${active === label ? 'selected' : ''}`} onClick={() => label === 'Ôn từ vựng' ? setModal('review') : selectNav(label)}>{createElement(icon, { size: 18, strokeWidth: 1.8 })}<span>{label}</span>{label === 'Gia sư AI' && <span className="new-tag">AI</span>}{label === 'Ôn từ vựng' && progress.learnedWords.length > 0 && <span className="new-tag">{progress.learnedWords.length}</span>}</button>)}</nav><div className="sidebar-label level-label">CẤP ĐỘ CỦA BẠN <ChevronDown size={14} /></div><div className="level-list">{CEFR_COURSE.map((level) => <button key={level.id} className={`level-link ${progress.level === level.id ? 'current-level' : ''}`} onClick={() => { setActive('Lộ trình học'); setSearch(''); }}><span className="level-dot" style={{ '--level': level.color }} /><span>{level.id}</span><span className="level-name">{level.name}</span>{progress.level === level.id && <span className="level-check"><Check size={12} /></span>}</button>)}</div><div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><CircleHelp size={19} /></div><strong>Cần một chút trợ giúp?</strong><p>Khám phá hướng dẫn học tập dành cho bạn.</p><button onClick={() => notify('Chọn cấp độ, học unit theo thứ tự và ôn lại từ vựng thường xuyên.')}>Xem hướng dẫn <ArrowRight size={14} /></button></div><div className="account-controls">{account && <button className="account-logout" onClick={handleLogout}>Đăng xuất</button>}<button className="profile-button" onClick={() => account ? selectNav('Hồ sơ') : setAuthMode('login')} aria-label={account ? `Hồ sơ ${account.name}` : 'Đăng nhập hoặc đăng ký'}><span className="avatar">{account ? account.name.trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase() : '👤'}</span><span className="profile-copy"><strong>{account?.name || 'Đăng nhập'}</strong><small>{account ? `${progress.level} · Tài khoản của tôi` : 'Đăng ký miễn phí'}</small></span><ChevronDown size={16} /></button></div></div></aside>
    <main className="main-content" id="home"><header className="topbar"><button className="mobile-menu icon-button" aria-label="Mở menu" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button><div className="breadcrumb">Không gian học tập <span>/</span> <strong>{active}</strong></div><div className="topbar-actions"><div className="search-wrapper"><label className="search-button"><Search size={17} /><input aria-label="Tìm kiếm bài học" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm kiếm bài học..." /><kbd>Ctrl K</kbd></label>{search.trim() && <div className="search-results">{filteredSearch.length ? filteredSearch.map(({ level, unit }) => <button key={unit.id} onClick={() => { if (!eligibleUnit(level, unit, progress)) { notify('Bạn cần hoàn thành bài trước.'); return; } setLesson({ level, unit }); setModal('lesson'); setSearch(''); }}><span className="level-code">{level.id}</span><span><strong>{unit.title}</strong><small>{unit.theme} · {unit.grammar.title}</small></span><ArrowRight size={15} /></button>) : <span className="search-empty">Chưa tìm thấy bài học phù hợp.</span>}</div>}</div><button className="icon-button theme-toggle" aria-label="Đổi giao diện sáng tối" onClick={() => { setThemeExplicit(true); setDark(!dark); }}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button><button className="notification-button" aria-label="Mục tiêu hôm nay" onClick={() => notify(`${progress.dailyGoal} phút mỗi ngày — ${progress.studyMinutes} phút đã tích lũy.`)}><span /></button><button className="avatar top-avatar auth-avatar" aria-label={account ? 'Hồ sơ tài khoản' : 'Mở đăng nhập'} title={account ? account.name : 'Đăng nhập / đăng ký'} onClick={() => account ? selectNav('Hồ sơ') : setAuthMode('login')}>{account ? account.name.trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase() : '👤'}</button></div></header>
    <div className="page-content">{lessonOutbox.pending>0&&<section className="sync-panel" role="status"><p>{lessonOutbox.pending} hoạt động đang chờ máy chủ xác minh.{lessonOutbox.blocked>0?' Một số bài chưa được chấp nhận; bản làm vẫn được giữ.':''}</p><button className="secondary-button" onClick={()=>window.dispatchEvent(new Event('lingua-lesson-queued'))}>Gửi lại bài làm</button></section>}{(API_ENABLED||syncStatus==='storage-error') && syncStatus && syncStatus!=='saved' && <section className="sync-panel" role="status"><p>{({pending:'Tiến độ đang chờ đồng bộ.',conflict:'Có hai phiên bản tiến độ. Bản trên thiết bị chưa bị xóa.',expired:'Phiên đã hết hạn. Hãy đăng nhập lại.',unavailable:'Chưa kết nối được máy chủ.',rejected:'Máy chủ từ chối bản cập nhật. Bản trên thiết bị được giữ.', 'storage-error':'Không thể ghi bản sao trên thiết bị. Hãy xuất dữ liệu trước khi đóng trang.'})[syncStatus]}</p>{syncStatus==='conflict'?<><button className="secondary-button" onClick={()=>resolveConflict(true)}>Hợp nhất dữ liệu an toàn</button><button className="secondary-button" onClick={()=>resolveConflict(false)}>Dùng bản máy chủ (giữ bản sao)</button></>:syncStatus==='unavailable'||syncStatus==='expired'?<button className="secondary-button" onClick={()=>setSessionRetry(n=>n+1)}>Kiểm tra lại kết nối</button>:<button className="secondary-button" onClick={()=>setSyncTick(n=>n+1)}>Thử đồng bộ lại</button>}<button className="secondary-button" onClick={()=>exportProgressBackup(account,progress).catch(()=>notify('Không thể xuất bản sao.'))}>Xuất bản sao</button></section>}{active === 'Trang chủ' && dashboard}{active === 'Lộ trình học' && <Roadmap progress={progress} itLevels={IT_COURSE.levels} onOpenLesson={(level, unit) => { setLesson({ level, unit }); setModal('lesson'); }} onPlacement={openPlacement} onLevel={(level) => { setProgress((p) => ({ ...p, level })); }} />}{active === 'Sổ tay lập trình' && <CheatSheet />}{active === 'Tiến độ' && <ProgressPage progress={progress} onPlacement={openPlacement} onReview={() => setModal('review')} />}{active === 'Hồ sơ' && <ProfilePage progress={progress} setProgress={setProgress} account={account} production={API_ENABLED} onLogout={handleLogout} textScale={textScale} onTextScale={setTextScale} onExportBackup={() => { exportProgressBackup(account,progress).catch(()=>notify('Không thể xuất bản sao tiến độ.')); }} onRestoreBackup={async(next)=>{try{const restored=API_ENABLED?mergeProgressSnapshots(next,progressRef.current):next;await saveStoredProgress(restored,account,{archive:true,pending:API_ENABLED&&Boolean(account),revision:sync.current?.revision??null});if(activeAccount.current?.email!==account?.email)return;setProgress(restored);notify('Đã khôi phục bản sao trên thiết bị.');}catch{notify('Không đủ dung lượng sao lưu; giữ nguyên dữ liệu cũ.');}}} />}{active === 'Gia sư AI' && <div className="feature-page tutor-page"><div className="feature-title"><span className="eyebrow muted-eyebrow">LUYỆN TẬP CÙNG GIA SƯ RIÊNG</span><h2>Gia sư AI</h2><p>Hội thoại tiếng Anh theo trình độ {progress.level}, sửa lỗi và giải thích bằng tiếng Việt.</p></div><div className="tutor-landing panel"><span className="tutor-avatar"><Sparkles size={22} /></span><div><h3>Một người bạn đồng hành trên hành trình tiếng Anh.</h3><p>Thực hành hội thoại, hỏi ngữ pháp, hoặc gửi một câu để được sửa lỗi.</p></div><button className="primary-button" onClick={() => setModal('tutor')}>Bắt đầu trò chuyện <ArrowRight size={16} /></button><small>Sử dụng gia sư qua máy chủ khi khả dụng hoặc trợ lý theo luật khi offline.</small></div></div>}{active === 'Ôn từ vựng' && <div className="feature-page"><div className="feature-title"><span className="eyebrow muted-eyebrow">ÔN TẬP THÔNG MINH</span><h2>Từ vựng của bạn</h2><p>{progress.learnedWords.length} từ đã ghi nhớ · lịch ôn được điều chỉnh theo khả năng nhớ của bạn.</p></div><div className="panel review-dashboard"><BookOpen size={25} /><strong>{progress.learnedWords.length} từ đã học</strong><p>Chạm vào nút bên dưới để ôn từ với flashcard, phát âm, phiên âm và câu ví dụ.</p><button className="primary-button" onClick={() => setModal('review')}>Bắt đầu ôn tập <AudioLines size={16} /></button></div></div>}</div></main>
    <nav className="mobile-bottom-nav" aria-label="Điều hướng di động">{[NAV[0], NAV[1], NAV[5], NAV[6]].map(({ label, icon }) => <button key={label} className={active === label ? 'selected' : ''} aria-current={active === label ? 'page' : undefined} onClick={() => selectNav(label)}>{createElement(icon, { size: 20 })}<span>{label === 'Lộ trình học' ? 'Lộ trình' : label}</span></button>)}</nav>{!installRecorded && (installPrompt || iosInstall) && <button className="install-app-button" onClick={async () => { if (installPrompt) { await installPrompt.prompt(); setInstallPrompt(null); } else openInstallHelp(); }}><Download size={16} /> {iosInstall ? 'Cài trên iPhone' : 'Cài ứng dụng'}</button>}{installRecorded && <span className="install-recorded-badge"><Check size={15} /> Đã cài trên thiết bị này</span>}
    {installHelpOpen && <div className="install-help-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setInstallHelpOpen(false); }}><section className="install-help-card" role="dialog" aria-modal="true" aria-labelledby="install-help-title"><button className="auth-close" type="button" aria-label="Đóng" onClick={() => setInstallHelpOpen(false)}><X size={19} /></button><span className="install-help-icon"><Download size={22} /></span><span className="eyebrow muted-eyebrow">CÀI ỨNG DỤNG TRÊN IPHONE</span><h2 id="install-help-title">Thêm Lingua vào Màn hình chính</h2><ol><li>Mở trang này bằng <strong>Safari</strong> trên iPhone.</li><li>Nhấn nút <strong>Chia sẻ</strong> ở thanh công cụ.</li><li>Chọn <strong>Thêm vào Màn hình chính</strong>, rồi nhấn <strong>Thêm</strong>.</li></ol><p className="install-help-note">Sau khi mở Lingua từ biểu tượng mới, hệ thống sẽ tự ghi nhận thiết bị đã cài ứng dụng.</p><div className="modal-actions"><button className="secondary-button" type="button" onClick={() => setInstallHelpOpen(false)}>Để sau</button><button className="primary-button" type="button" onClick={markIosInstalled}>Tôi đã thêm</button></div></section></div>}{menuOpen && <button className="mobile-scrim" aria-label="Đóng menu" onClick={() => setMenuOpen(false)} />}{modal === 'placement' && <PlacementTest onClose={closeModal} onComplete={finishPlacement} serverEmail={API_ENABLED?account?.email:undefined} />}{modal === 'placement-result' && result && <PlacementResult {...result} onClose={closeModal} onLearn={() => { const found = CEFR_COURSE.find((item) => item.id === result.level); setActive('Lộ trình học'); setModal(''); if (found) setNotice(`Đã chọn lộ trình ${found.id}. Bắt đầu với Unit 1!`); }} />}{modal === 'lesson' && lesson && <LessonModal level={lesson.level} unit={lesson.unit} progress={progress} setProgress={setProgress} onClose={closeModal} serverEmail={API_ENABLED ? account?.email : undefined} />}{modal === 'review' && <VocabularyReview progress={progress} setProgress={setProgress} onClose={closeModal} verifiedXp={API_ENABLED && Boolean(account)} serverEmail={API_ENABLED?account?.email:undefined} />}{modal === 'tutor' && <AITutor level={progress.level} onClose={closeModal} production={API_ENABLED} />}{authMode === 'recover' ? <RecoveryModal onClose={()=>setAuthMode('')} onLogin={()=>setAuthMode('login')} /> : authMode && <AuthModal key={authMode} mode={authMode} onClose={() => setAuthMode('')} onSwitch={setAuthMode} onSubmit={submitAuth} production={API_ENABLED} />}{notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Đóng"><X size={15} /></button></div>}</div>;
}

function formatMinutes(minutes) { return minutes >= 60 ? `${Math.floor(minutes / 60)}g ${minutes % 60}p` : `${minutes} phút`; }
function StatCard({ icon, tone, label, value, caption, extra }) { return <article className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><span className="stat-caption">{caption}</span><div className="stat-extra">{extra}</div></article>; }

function CheatSheet() {
  const [category, setCategory] = useState('Tất cả'); const categories = ['Tất cả', ...new Set(CHEATSHEET.map((item) => item.category))];
  const items = CHEATSHEET.filter((item) => category === 'Tất cả' || item.category === category);
  return <section className="feature-page"><div className="feature-title"><span className="eyebrow muted-eyebrow">MỞ NHANH KHI LÀM VIỆC</span><h2>Dev English cheat sheet</h2><p>Mẫu câu tiếng Anh thiết thực cho họp nhóm, code review, báo lỗi và phỏng vấn CNTT.</p></div><div className="cheat-filters">{categories.map((item) => <button key={item} className={category === item ? 'filter-active' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div><div className="cheat-grid">{items.map((item) => <article className="panel cheat-card" key={item.phrase}><span className="eyebrow muted-eyebrow">{item.category} · {item.situation}</span><strong>{item.phrase}</strong><p>{item.translation}</p><button className="secondary-button" onClick={() => navigator.clipboard?.writeText(item.phrase)}>Sao chép câu</button></article>)}</div></section>;
}

export default App;