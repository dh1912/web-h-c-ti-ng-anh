export const mailConfigured=()=>Boolean(process.env.RESEND_API_KEY&&process.env.LINGUA_MAIL_FROM);
export async function sendAccountMail({to,subject,text}){
 if(!mailConfigured())throw new Error('Email provider not configured');
 const response=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(10000),headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.LINGUA_MAIL_FROM,to:[to],subject,text})});
 if(!response.ok)throw new Error('Email delivery rejected');
}
export function deviceLabel(ua=''){
 const value=String(ua).slice(0,1000);
 const browser=/Edg\//.test(value)?'Edge':/Firefox\//.test(value)?'Firefox':/Chrome\//.test(value)?'Chrome':/Safari\//.test(value)?'Safari':'Trình duyệt';
 const os=/Android/.test(value)?'Android':/iPhone|iPad/.test(value)?'iOS':/Windows/.test(value)?'Windows':/Macintosh/.test(value)?'macOS':/Linux/.test(value)?'Linux':'Thiết bị không rõ';
 return browser+' · '+os;
}
