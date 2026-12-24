const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';
const API_ORIGIN = /^https?:\/\//i.test(API) ? new URL(API).origin : '';
export function getToken(){if(typeof window==='undefined')return null;return localStorage.getItem('homestay_token');}
export function mediaUrl(url){if(!url)return '';if(/^https?:\/\//i.test(url))return url;return `${API_ORIGIN}${url.startsWith('/')?url:`/${url}`}`;}
export async function api(path,options={}) {
  const token=getToken();
  const isFormData=typeof FormData!=='undefined'&&options.body instanceof FormData;
  const response=await fetch(`${API}${path}`,{...options,headers:{...(!isFormData?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`} : {}),...(options.headers||{})},cache:'no-store'});
  const data=await response.json().catch(()=>({message:'Unexpected server response'}));
  if(!response.ok) throw new Error(data.message||'Request failed');
  return data;
}
