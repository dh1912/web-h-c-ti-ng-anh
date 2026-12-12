import {readDevicePreferences,writeDevicePreference} from './utils/offline-store.js';
import LessonSearch from './components/ui/LessonSearch.jsx';
import {useDialogFocus} from './hooks/useDialogFocus.js';
import { createElement, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, AudioLines, BookOpen, Check, ChevronDown, CircleHelp, Clock3, Flame, House, Menu, Moon, NotebookPen, Sparkles, Sun, Target, Trophy, UserRound, X, Download, FileText } from 'lucide-react';
import Dashboard from './features/Dashboard.jsx';

import {loadStoredProgress,saveStoredProgress} from './utils/progress-store.js';
import { addStudy, dayKey, eligibleUnit, initialProgress, exportProgressBackup, loadRemoteProgress, saveRemoteProgress } from './utils/progress.js';
import IT_COURSE from './data/it-course.json';
const CheatSheet=lazy(()=>import('./features/CheatSheet.jsx'));
import { CEFR_COURSE } from './data/course-data.js';
import {nextRecommendation} from './utils/learning-engine.js';
import { LessonModal, PlacementResult, PlacementTest, ProgressPage, Roadmap, VocabularyReview } from './components/Learning.jsx';
const ProfilePage=lazy(()=>import('./features/ProfilePage.jsx'));
const AITutor=lazy(()=>import('./features/AITutor.jsx'));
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
  const [dark, setDark] = useState(()=>window.matchMedia('(prefers-color-scheme: dark)').matches);
  const [themeExplicit,setThemeExplicit]=useState(false);
  const [textScale,setTextScale]=useState('normal');
  const [active, setActive] = useState('Trang chủ'); const [menuOpen, setMenuOpen] = useState(false); const [notice, setNotice] = useState('');
  const [modal, setModal] = useState(''); const [result, setResult] = useState(null); const [lesson, setLesson] = useState(null); const [search, setSearch] = useState('');
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [mobile,setMobile]=useState(()=>window.matchMedia('(max-width: 760px)').matches);
  useEffect(()=>{const mq=window.matchMedia('(max-width: 760px)');const change=()=>{setMobile(mq.matches);if(!mq.matches)setMenuOpen(false);};mq.addEventListener('change',change);return()=>mq.removeEventListener('change',change);},[]);
  useEffect(()=>{if(!menuOpen)return;const key=e=>{if(e.key==='Escape'){setMenuOpen(false);document.querySelector('.mobile-menu')?.focus();}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[menuOpen]);
  const [iosInstall] = useState(() => { try { return /iphone|ipad|ipod/i.test(window.navigator.userAgent) && !(window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches); } catch { return false; } });
  const [installRecorded,setInstallRecorded]=useState(false);
  const [preferencesReady,setPreferencesReady]=useState(false);
  useEffect(()=>{let active=true;readDevicePreferences().then(p=>{if(!active)return;if(p.theme){setDark(p.theme==='dark');setThemeExplicit(true);}if(p.textScale)setTextScale(p.textScale);setInstallRecorded(Boolean(p.installRecorded));}).catch(()=>{}).finally(()=>{if(active)setPreferencesReady(true);});return()=>{active=false;};},[]);
  const noticeTimer = useRef(null);
  const notify = useCallback((text) => { window.clearTimeout(noticeTimer.current); setNotice(text); noticeTimer.current = window.setTimeout(() => setNotice(''), 3500); }, []);
  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);
  const [account, setAccount] = useState(null);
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
  useEffect(()=>{let cancelled=false;(async()=>{const session=API_ENABLED?null:await loadSession();const p=await loadStoredProgress(session);if(!cancelled){activeAccount.current=session;setAccount(session);setProgressState(p);}})().catch(()=>{if(!cancelled)setSyncStatus('storage-error');}).finally(()=>{if(!cancelled)setStorageReady(true);});return()=>{cancelled=true;};},[setProgressState]);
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
  const setProgress = useCallback((update,{requireDurable=false}={})=>{if(activeAccount.current?.email!==account?.email)return Promise.resolve(false);const previous=progressRef.current;const next=typeof update==='function'?update(previous):update;if(next===previous&&!requireDurable)return Promise.resolve(true);if(next!==previous)setProgressState(next);const context=sync.current;const own=context?.email===account?.email?context:null;if(own)rememberLatest(own,next);const revision=own?(own.conflict?own.pendingRevision:own.revision):null;return saveStoredProgress(next,account,{pending:API_ENABLED&&Boolean(account),revision}).then(()=>true).catch(()=>{if(activeAccount.current?.email===account?.email)setSyncStatus('storage-error');return false;});},[account,setProgressState]);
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
  useEffect(() => { if (preferencesReady&&themeExplicit)writeDevicePreference('theme',dark?'dark':'light').catch(()=>{}); }, [dark, themeExplicit,preferencesReady]);
  useEffect(() => { const media = window.matchMedia('(prefers-color-scheme: dark)'); const update = () => { if (!themeExplicit) setDark(media.matches); }; media.addEventListener?.('change', update); return () => media.removeEventListener?.('change', update); }, [themeExplicit]);
  useEffect(() => {
    const isStandalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
    const markInstalled = async () => {
      try{await writeDevicePreference('installRecorded',true);setInstallRecorded(true);}catch{notify('Chưa lưu được trạng thái cài đặt.');}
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
  }, [notify]);
  const closeModal = useCallback(() => setModal(''), []);
  const openPlacement = () => { setResult(null); setModal('placement'); };
  const finishPlacement = async (level, score, total, verifiedXp,eventId,profile) => { setResult({ level, score, total, profile });const persisted=await setProgress((p) => eventId&&p.scores.some(s=>s.eventId===eventId)?p:({ ...addStudy(p, 0), xp: API_ENABLED&&account?Math.max(p.xp,verifiedXp??0):p.xp+(p.placementCompleted?0:20), level, placementLevel: level, placementCompleted: true, scores: [...p.scores, { ...(eventId?{eventId}:{}),date: new Date().toLocaleDateString('vi-VN'), score: Math.round((score / total) * 100) }] }),{requireDurable:Boolean(eventId)}); setModal('placement-result');return persisted; };
  const selectNav = (label) => { setActive(label); setMenuOpen(false); setSearch(''); };
  useEffect(() => { document.documentElement.dataset.textScale = textScale; if(preferencesReady)writeDevicePreference('textScale',textScale).catch(()=>{}); }, [textScale,preferencesReady]);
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
  const nextLesson = useMemo(()=>nextRecommendation(progress,progress.learningTrack==='it'?IT_COURSE.levels:CEFR_COURSE),[progress]); const startFeatured = () => { if (!eligibleUnit(nextLesson.level, nextLesson.unit, progress)) { notify('Bạn cần hoàn thành bài trước.'); return; } setLesson(nextLesson); setModal('lesson'); };


  const openInstallHelp = () => setInstallHelpOpen(true);
  const markIosInstalled = async () => {
    try{await writeDevicePreference('installRecorded',true);setInstallRecorded(true);setInstallHelpOpen(false);notify('Đã ghi nhận bạn đã thêm Lingua vào Màn hình chính.');}catch{notify('Chưa lưu được trạng thái cài đặt. Vui lòng thử lại.');}
  };
  if(!storageReady||!preferencesReady)return <main aria-busy="true"><p>Đang mở dữ liệu học tập…</p></main>;
  return <div className={`app-shell ${dark ? 'theme-dark' : ''}`}><aside id="main-sidebar" inert={mobile&&!menuOpen} className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}><a className="brand" href="#home" onClick={() => selectNav('Trang chủ')} aria-label="Lingua trang chủ"><span className="brand-icon"><AudioLines size={21} /></span><span>lingua<span className="brand-dot">.</span></span></a><div className="sidebar-label">KHÔNG GIAN HỌC TẬP</div><nav className="main-nav" aria-label="Điều hướng chính">{NAV.map(({ label, icon }) => <button key={label} className={`nav-link ${active === label ? 'selected' : ''}`} aria-current={active===label?'page':undefined} onClick={() => {setMenuOpen(false);label === 'Ôn từ vựng' ? setModal('review') : selectNav(label);}}>{createElement(icon, { size: 18, strokeWidth: 1.8 })}<span>{label}</span>{label === 'Gia sư AI' && <span className="new-tag">AI</span>}{label === 'Ôn từ vựng' && progress.learnedWords.length > 0 && <span className="new-tag">{progress.learnedWords.length}</span>}</button>)}</nav><div className="sidebar-label level-label">CẤP ĐỘ CỦA BẠN <ChevronDown size={14} /></div><div className="level-list">{CEFR_COURSE.map((level) => <button key={level.id} className={`level-link ${progress.level === level.id ? 'current-level' : ''}`} onClick={() => { setActive('Lộ trình học'); setSearch('');setMenuOpen(false); }}><span className="level-dot" style={{ '--level': level.color }} /><span>{level.id}</span><span className="level-name">{level.name}</span>{progress.level === level.id && <span className="level-check"><Check size={12} /></span>}</button>)}</div><div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><CircleHelp size={19} /></div><strong>Cần một chút trợ giúp?</strong><p>Khám phá hướng dẫn học tập dành cho bạn.</p><button onClick={() => notify('Chọn cấp độ, học unit theo thứ tự và ôn lại từ vựng thường xuyên.')}>Xem hướng dẫn <ArrowRight size={14} /></button></div><div className="account-controls">{account && <button className="account-logout" onClick={handleLogout}>Đăng xuất</button>}<button className="profile-button" onClick={() => account ? selectNav('Hồ sơ') : setAuthMode('login')} aria-label={account ? `Hồ sơ ${account.name}` : 'Đăng nhập hoặc đăng ký'}><span className="avatar">{account ? account.name.trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase() : '👤'}</span><span className="profile-copy"><strong>{account?.name || 'Đăng nhập'}</strong><small>{account ? `${progress.level} · Tài khoản của tôi` : 'Đăng ký miễn phí'}</small></span><ChevronDown size={16} /></button></div></div></aside>
    <main className="main-content" id="home"><header className="topbar"><button className="mobile-menu icon-button" aria-label="Mở menu" aria-expanded={menuOpen} aria-controls="main-sidebar" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button><div className="breadcrumb">Không gian học tập <span>/</span> <strong>{active}</strong></div><div className="topbar-actions"><LessonSearch search={search} setSearch={setSearch} results={filteredSearch} onSelect={({level,unit})=>{if(!eligibleUnit(level,unit,progress)){notify("Bạn cần hoàn thành bài trước.");return false;}setLesson({level,unit});setModal("lesson");return true;}}/><button className="icon-button theme-toggle" aria-label="Đổi giao diện sáng tối" onClick={() => { setThemeExplicit(true); setDark(!dark); }}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button><button className="notification-button" aria-label="Mục tiêu hôm nay" onClick={() => notify(`${progress.dailyGoal} phút mỗi ngày — ${progress.studyMinutes} phút đã tích lũy.`)}><span /></button><button className="avatar top-avatar auth-avatar" aria-label={account ? 'Hồ sơ tài khoản' : 'Mở đăng nhập'} title={account ? account.name : 'Đăng nhập / đăng ký'} onClick={() => account ? selectNav('Hồ sơ') : setAuthMode('login')}>{account ? account.name.trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase() : '👤'}</button></div></header>
    <div className="page-content">{lessonOutbox.pending>0&&<section className="sync-panel" role="status"><p>{lessonOutbox.pending} hoạt động đang chờ máy chủ xác minh.{lessonOutbox.blocked>0?' Một số bài chưa được chấp nhận; bản làm vẫn được giữ.':''}</p><button className="secondary-button" onClick={()=>window.dispatchEvent(new Event('lingua-lesson-queued'))}>Gửi lại bài làm</button></section>}{(API_ENABLED||syncStatus==='storage-error') && syncStatus && syncStatus!=='saved' && <section className="sync-panel" role="status"><p>{({pending:'Tiến độ đang chờ đồng bộ.',conflict:'Có hai phiên bản tiến độ. Bản trên thiết bị chưa bị xóa.',expired:'Phiên đã hết hạn. Hãy đăng nhập lại.',unavailable:'Chưa kết nối được máy chủ.',rejected:'Máy chủ từ chối bản cập nhật. Bản trên thiết bị được giữ.', 'storage-error':'Không thể ghi bản sao trên thiết bị. Hãy xuất dữ liệu trước khi đóng trang.'})[syncStatus]}</p>{syncStatus==='conflict'?<><button className="secondary-button" onClick={()=>resolveConflict(true)}>Hợp nhất dữ liệu an toàn</button><button className="secondary-button" onClick={()=>resolveConflict(false)}>Dùng bản máy chủ (giữ bản sao)</button></>:syncStatus==='unavailable'||syncStatus==='expired'?<button className="secondary-button" onClick={()=>setSessionRetry(n=>n+1)}>Kiểm tra lại kết nối</button>:<button className="secondary-button" onClick={()=>setSyncTick(n=>n+1)}>Thử đồng bộ lại</button>}<button className="secondary-button" onClick={()=>exportProgressBackup(account,progress).catch(()=>notify('Không thể xuất bản sao.'))}>Xuất bản sao</button></section>}{active === 'Trang chủ' && <Dashboard {...{progress,account,selectNav,openPlacement,nextLesson,startFeatured,setProgress}}/>}{active === 'Lộ trình học' && <Roadmap progress={progress} itLevels={IT_COURSE.levels} onOpenLesson={(level, unit) => { setLesson({ level, unit }); setModal('lesson'); }} onPlacement={openPlacement} onLevel={(level) => { setProgress((p) => ({ ...p, level })); }} />}{active === 'Sổ tay lập trình' && <Suspense fallback={<p role="status">Đang tải sổ tay…</p>}><CheatSheet /></Suspense>}{active === 'Tiến độ' && <ProgressPage progress={progress} setProgress={setProgress} onPlacement={openPlacement} onReview={() => setModal('review')} />}{active === 'Hồ sơ' && <Suspense fallback={<p role="status">Đang tải hồ sơ…</p>}><ProfilePage progress={progress} setProgress={setProgress} account={account} production={API_ENABLED} onLogout={handleLogout} textScale={textScale} onTextScale={setTextScale} onExportBackup={() => { exportProgressBackup(account,progress).catch(()=>notify('Không thể xuất bản sao tiến độ.')); }} onRestoreBackup={async(next)=>{try{const restored=API_ENABLED?mergeProgressSnapshots(next,progressRef.current):next;await saveStoredProgress(restored,account,{archive:true,pending:API_ENABLED&&Boolean(account),revision:sync.current?.revision??null});if(activeAccount.current?.email!==account?.email)return;setProgress(restored);notify('Đã khôi phục bản sao trên thiết bị.');}catch{notify('Không đủ dung lượng sao lưu; giữ nguyên dữ liệu cũ.');}}} /></Suspense>}{active === 'Gia sư AI' && <div className="feature-page tutor-page"><div className="feature-title"><span className="eyebrow muted-eyebrow">LUYỆN TẬP CÙNG GIA SƯ RIÊNG</span><h2>Gia sư AI</h2><p>Hội thoại tiếng Anh theo trình độ {progress.level}, sửa lỗi và giải thích bằng tiếng Việt.</p></div><div className="tutor-landing panel"><span className="tutor-avatar"><Sparkles size={22} /></span><div><h3>Một người bạn đồng hành trên hành trình tiếng Anh.</h3><p>Thực hành hội thoại, hỏi ngữ pháp, hoặc gửi một câu để được sửa lỗi.</p></div><button className="primary-button" onClick={() => setModal('tutor')}>Bắt đầu trò chuyện <ArrowRight size={16} /></button><small>Sử dụng gia sư qua máy chủ khi khả dụng hoặc trợ lý theo luật khi offline.</small></div></div>}{active === 'Ôn từ vựng' && <div className="feature-page"><div className="feature-title"><span className="eyebrow muted-eyebrow">ÔN TẬP THÔNG MINH</span><h2>Từ vựng của bạn</h2><p>{progress.learnedWords.length} từ đã ghi nhớ · lịch ôn được điều chỉnh theo khả năng nhớ của bạn.</p></div><div className="panel review-dashboard"><BookOpen size={25} /><strong>{progress.learnedWords.length} từ đã học</strong><p>Chạm vào nút bên dưới để ôn từ với flashcard, phát âm, phiên âm và câu ví dụ.</p><button className="primary-button" onClick={() => setModal('review')}>Bắt đầu ôn tập <AudioLines size={16} /></button></div></div>}</div></main>
    <nav className="mobile-bottom-nav" aria-label="Điều hướng di động">{[NAV[0], NAV[1], NAV[5], NAV[6]].map(({ label, icon }) => <button key={label} className={active === label ? 'selected' : ''} aria-current={active === label ? 'page' : undefined} onClick={() => selectNav(label)}>{createElement(icon, { size: 20 })}<span>{label === 'Lộ trình học' ? 'Lộ trình' : label}</span></button>)}</nav>{!installRecorded && (installPrompt || iosInstall) && <button className="install-app-button" onClick={async () => { if (installPrompt) { await installPrompt.prompt(); setInstallPrompt(null); } else openInstallHelp(); }}><Download size={16} /> {iosInstall ? 'Cài trên iPhone' : 'Cài ứng dụng'}</button>}{installRecorded && <span className="install-recorded-badge"><Check size={15} /> Đã cài trên thiết bị này</span>}
    {installHelpOpen && <InstallHelp onClose={()=>setInstallHelpOpen(false)} onInstalled={markIosInstalled}/> }{menuOpen && <button className="mobile-scrim" aria-label="Đóng menu" onClick={() => setMenuOpen(false)} />}{modal === 'placement' && <PlacementTest onClose={closeModal} onComplete={finishPlacement} serverEmail={API_ENABLED?account?.email:undefined} />}{modal === 'placement-result' && result && <PlacementResult {...result} onClose={closeModal} onLearn={() => { const found = CEFR_COURSE.find((item) => item.id === result.level); setActive('Lộ trình học'); setModal(''); if (found) setNotice(`Đã chọn lộ trình ${found.id}. Bắt đầu với Unit 1!`); }} />}{modal === 'lesson' && lesson && <LessonModal level={lesson.level} unit={lesson.unit} progress={progress} setProgress={setProgress} onClose={closeModal} serverEmail={API_ENABLED ? account?.email : undefined} />}{modal === 'review' && <VocabularyReview progress={progress} setProgress={setProgress} onClose={closeModal} verifiedXp={API_ENABLED && Boolean(account)} serverEmail={API_ENABLED?account?.email:undefined} />}{modal === 'tutor' && <Suspense fallback={<p role="status">Đang tải gia sư…</p>}><AITutor level={progress.level} onClose={closeModal} production={API_ENABLED} /></Suspense>}{authMode === 'recover' ? <RecoveryModal onClose={()=>setAuthMode('')} onLogin={()=>setAuthMode('login')} /> : authMode && <AuthModal key={authMode} mode={authMode} onClose={() => setAuthMode('')} onSwitch={setAuthMode} onSubmit={submitAuth} production={API_ENABLED} />}{notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Đóng"><X size={15} /></button></div>}</div>;
}

function InstallHelp({onClose,onInstalled}){const ref=useDialogFocus(onClose);return <div className="install-help-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section ref={ref} tabIndex={-1} className="install-help-card" role="dialog" aria-modal="true" aria-labelledby="install-help-title"><button className="auth-close" type="button" aria-label="Đóng" onClick={onClose}><X size={19} /></button><span className="install-help-icon"><Download size={22} /></span><span className="eyebrow muted-eyebrow">CÀI ỨNG DỤNG TRÊN IPHONE</span><h2 id="install-help-title">Thêm Lingua vào Màn hình chính</h2><ol><li>Mở trang này bằng <strong>Safari</strong> trên iPhone.</li><li>Nhấn nút <strong>Chia sẻ</strong> ở thanh công cụ.</li><li>Chọn <strong>Thêm vào Màn hình chính</strong>, rồi nhấn <strong>Thêm</strong>.</li></ol><p className="install-help-note">Sau khi mở Lingua từ biểu tượng mới, hệ thống sẽ tự ghi nhận thiết bị đã cài ứng dụng.</p><div className="modal-actions"><button className="secondary-button" type="button" onClick={onClose}>Để sau</button><button className="primary-button" type="button" onClick={onInstalled}>Tôi đã thêm</button></div></section></div>;}
export default App;