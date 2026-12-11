import {useDialogFocus} from '../hooks/useDialogFocus.js';
import { useState } from 'react';
import {EmailAndDevices} from './EmailAndDevices.jsx';
import { changePassword, createRecoveryCode, recoverAccount, accountSecurityRequest } from '../utils/auth.js';

export function AccountSecurity({account}) {
  const [current,setCurrent]=useState('');
  const [next,setNext]=useState('');
  const [confirm,setConfirm]=useState('');
  const [code,setCode]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  async function run(kind){
    if(busy)return;
    if(!current){setNotice('Nhập mật khẩu hiện tại.');return;}
    if(kind==='change'&&(next!==confirm||next.length<8)){setNotice('Mật khẩu mới hoặc xác nhận chưa hợp lệ.');return;}
    setBusy(true);setNotice('');setCode('');
    try{
      if(kind==='code'){
        const result=await createRecoveryCode(account.email,current);
        setCode(result.code);
        setNotice('Mã mới thay thế mã cũ. Hãy lưu ở nơi an toàn; hệ thống chỉ hiển thị một lần.');
      }else{
        await changePassword(account.email,current,next);
        setNotice('Đã đổi mật khẩu và đăng xuất các phiên khác. Mã khôi phục cũ đã bị hủy.');
        setNext('');setConfirm('');
      }
      setCurrent('');
    }catch(error){setNotice(error.message);}
    finally{setBusy(false);}
  }
  return <><section className="account-security"><h3>Bảo mật tài khoản</h3><form className="auth-form" onSubmit={event=>{event.preventDefault();run('change');}}>
    <label>Mật khẩu hiện tại<input type="password" autoComplete="current-password" value={current} onChange={e=>setCurrent(e.target.value)} required /></label>
    <label>Mật khẩu mới<input type="password" autoComplete="new-password" minLength={8} value={next} onChange={e=>setNext(e.target.value)} /></label>
    <label>Xác nhận mật khẩu mới<input type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} /></label>
    <button className="primary-button" disabled={busy} type="submit">Đổi mật khẩu</button>
    <button className="secondary-button" disabled={busy} type="button" onClick={()=>run('code')}>Tạo mã khôi phục một lần</button>
    {notice&&<p role="status">{notice}</p>}
    {code&&<div><code style={{overflowWrap:'anywhere'}}>{code}</code><button className="secondary-button" type="button" onClick={async()=>{try{await navigator.clipboard.writeText(code);setNotice('Đã sao chép mã.');}catch{setNotice('Hãy sao chép mã thủ công.');}}}>Sao chép mã</button><button type="button" className="secondary-button" onClick={()=>setCode('')}>Ẩn mã</button></div>}
  </form></section><EmailAndDevices account={account}/></>;
}
export function RecoveryModal({onClose,onLogin}){
  const [email,setEmail]=useState('');
  const [code,setCode]=useState('');
  const [password,setPassword]=useState('');
  const [confirm,setConfirm]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [done,setDone]=useState(false);
  const [method,setMethod]=useState('recovery');
  const ref=useDialogFocus(onClose,!busy);
  const requestEmail=async()=>{if(busy)return;setBusy(true);setError('');try{await accountSecurityRequest('email-reset-request',{email});setError('Nếu email đã được xác minh, mã khôi phục sẽ được gửi.');}catch(e){setError(e.message);}finally{setBusy(false);}};
  async function submit(event){
    event.preventDefault();if(busy)return;
    if(password!==confirm){setError('Mật khẩu xác nhận không khớp.');return;}
    setBusy(true);setError('');
    try{if(method==='email')await accountSecurityRequest('email-reset-confirm',{email,code,newPassword:password});else await recoverAccount(email,code,password);setDone(true);setCode('');setPassword('');setConfirm('');}
    catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  return <div className="auth-backdrop"><section ref={ref} tabIndex={-1} className="auth-card" role="dialog" aria-modal="true" aria-label="Khôi phục tài khoản"><button type="button" className="auth-close" disabled={busy} onClick={onClose} aria-label="Đóng">×</button><h2>Khôi phục tài khoản</h2>{done?<><p role="status">Đã đổi mật khẩu. Các phiên cũ đã bị thu hồi.</p><button className="primary-button" onClick={onLogin}>Đăng nhập lại</button></>:<form className="auth-form" onSubmit={submit}><label>Phương thức<select value={method} onChange={e=>{setMethod(e.target.value);setCode('');setError('');}}><option value="recovery">Mã khôi phục đã lưu</option><option value="email">Email đã xác minh</option></select></label><p>Không gửi mã khôi phục cho người khác.</p><label>Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>{method==='email'&&<button type="button" className="secondary-button" disabled={busy||!email.includes('@')} onClick={requestEmail}>Gửi mã qua email</button>}<label>Mã khôi phục<input type="password" autoComplete="off" required value={code} onChange={e=>setCode(e.target.value)}/></label><label>Mật khẩu mới<input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={e=>setPassword(e.target.value)}/></label><label>Xác nhận mật khẩu<input type="password" autoComplete="new-password" required minLength={8} value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>{error&&<p role="alert">{error}</p>}<button className="primary-button" disabled={busy}>Khôi phục</button><button type="button" className="secondary-button" onClick={onLogin}>Quay lại đăng nhập</button></form>}</section></div>;
}
