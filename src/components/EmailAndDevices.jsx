import {useState} from 'react';
import {accountSecurityRequest} from '../utils/auth.js';
export function EmailAndDevices({account}){
 const [status,setStatus]=useState(null),[devices,setDevices]=useState(null),[code,setCode]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const call=async(action,payload,callback)=>{
  if(busy)return;setBusy(true);setNotice('');
  try{const result=await accountSecurityRequest(action,payload);callback(result);}
  catch(error){setNotice(error.message);}
  finally{setBusy(false);}
 };
 return <section className="account-security"><h3>Email và thiết bị</h3>
 <button className="secondary-button" disabled={busy} onClick={()=>call('email-status',undefined,setStatus)}>Kiểm tra xác minh email</button>
 {status&&<><p>{status.verified?'Email đã xác minh.':status.configured?'Email chưa xác minh.':'Dịch vụ gửi email chưa được cấu hình.'}</p>{!status.verified&&status.configured&&<><button className="secondary-button" disabled={busy} onClick={()=>call('email-verify-request',{email:account.email},()=>setNotice('Mã xác minh đã được yêu cầu. Kiểm tra hộp thư.'))}>Gửi mã xác minh</button><label>Mã xác minh email<input className="exercise-input" autoComplete="one-time-code" value={code} onChange={e=>setCode(e.target.value)} maxLength={48}/></label><button className="primary-button" disabled={busy||code.trim().length!==48} onClick={()=>call('email-verify-confirm',{email:account.email,code},()=>{setStatus({...status,verified:true});setCode('');setNotice('Đã xác minh email.');})}>Xác minh email</button></>}</>}
 <button className="secondary-button" disabled={busy} onClick={()=>call('devices',undefined,r=>setDevices(r.devices))}>Xem phiên đăng nhập</button>
 {devices&&<div className="device-list">{devices.length?devices.map(device=><article key={device.id}><strong>{device.label}</strong><p>{new Date(device.createdAt).toLocaleString('vi-VN')} · {device.current?'Phiên hiện tại':'Phiên khác'}</p>{!device.current&&<button className="secondary-button" disabled={busy} onClick={()=>{if(window.confirm('Đăng xuất phiên này?'))call('device-revoke',{email:account.email,id:device.id},()=>{setDevices(list=>list.filter(d=>d.id!==device.id));setNotice('Đã thu hồi phiên.');});}}>Thu hồi phiên</button>}</article>):<p>Không có phiên hoạt động.</p>}</div>}
 {notice&&<p role="status">{notice}</p>}</section>;
}
