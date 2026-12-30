import { useEffect, useState } from 'react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound, X } from 'lucide-react';

export default function AuthModal({
  onClose,
  onSubmit,
  onSwitch,
  mode,
  notice = '',
  production = false,
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isRegister = mode === 'register';

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [busy, onClose]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (isRegister && password !== confirm) {
      setError('Mật khẩu xác nhận chưa khớp.');
      return;
    }

    setBusy(true);
    try {
      await onSubmit({ name, email, password });
    } catch (submissionError) {
      setError(submissionError?.message || 'Đã xảy ra lỗi. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="auth-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <section className="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button
          className="auth-close"
          type="button"
          aria-label="Đóng"
          disabled={busy}
          onClick={onClose}
        >
          <X size={19} />
        </button>

        <span className="auth-brand">
          <span className="brand-icon">
            <Mail size={19} />
          </span>
          lingua<span className="brand-dot">.</span>
        </span>

        <span className="eyebrow muted-eyebrow">TÀI KHOẢN HỌC TẬP</span>
        <h2 id="auth-title">{isRegister ? 'Tạo tài khoản' : 'Chào mừng trở lại'}</h2>
        <p className="auth-intro">
          {isRegister
            ? 'Lưu tiến độ học tập và tiếp tục hành trình của bạn.'
            : 'Đăng nhập để tiếp tục hành trình học tiếng Anh.'}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegister && (
            <label>
              Họ và tên
              <span className="auth-input-wrap">
                <UserRound size={17} />
                <input
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={60}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Tên của bạn"
                />
              </span>
            </label>
          )}

          <label>
            Email
            <span className="auth-input-wrap">
              <Mail size={17} />
              <input
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="ban@email.com"
              />
            </span>
          </label>

          <label>
            Mật khẩu
            <span className="auth-input-wrap">
              <LockKeyhole size={17} />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                required
                minLength={8}
                maxLength={128}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Ít nhất 8 ký tự"
              />
              <button
                type="button"
                className="auth-eye"
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
          </label>

          {isRegister && (
            <label>
              Xác nhận mật khẩu
              <span className="auth-input-wrap">
                <LockKeyhole size={17} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  placeholder="Nhập lại mật khẩu"
                />
              </span>
            </label>
          )}

          {(error || notice) && (
            <p
              className={`auth-message ${error ? 'auth-error' : 'auth-notice'}`}
              role={error ? 'alert' : 'status'}
            >
              {error || notice}
            </p>
          )}

          <button className="auth-submit" type="submit" disabled={busy}>
            {busy ? 'Đang xử lý…' : isRegister ? 'Tạo tài khoản' : 'Đăng nhập'}{' '}
            {!busy && <ArrowRight size={17} />}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setError('');
              onSwitch(isRegister ? 'login' : 'register');
            }}
          >
            {isRegister ? 'Đăng nhập' : 'Đăng ký'}
          </button>
        </p>

        <small className="auth-local-note">
          {production
            ? 'Tài khoản được bảo vệ trên máy chủ; tiến độ đồng bộ giữa các thiết bị.'
            : 'Tài khoản demo được lưu trên thiết bị và trình duyệt này.'}
        </small>
      </section>
    </div>
  );
}