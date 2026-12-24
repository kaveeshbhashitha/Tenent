'use client';
import {useEffect,useState} from 'react';
import {api,mediaUrl} from '../lib/api';

export default function ImageUpload({scope,id,imageUrl,label='Image',onUploaded}){
 const [currentUrl,setCurrentUrl]=useState(imageUrl||''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>setCurrentUrl(imageUrl||''),[imageUrl]);
 async function upload(e){
  const input=e.currentTarget;
  const file=input.files?.[0];
  if(!file)return;
  if(file.type&&!['image/jpeg','image/png','image/webp'].includes(file.type)){setError('Select a JPEG, PNG, or WebP image');input.value='';return}
  if(file.size>5*1024*1024){setError('Image must be 5 MB or smaller');input.value='';return}
  setError('');
  setBusy(true);
  try{
   const data=new FormData();
   data.append('image',file);
   const result=await api(`/uploads/${scope}/${encodeURIComponent(id)}`,{method:'POST',body:data});
   setCurrentUrl(result.imageUrl);
   onUploaded?.(result.imageUrl);
  }catch(err){setError(err.message)}finally{setBusy(false);input.value=''}
 }
 return <div className="image-upload">
  {currentUrl?<img className="image-upload-preview" src={mediaUrl(currentUrl)} alt={`${label} preview`}/>:<div className="image-upload-empty">No {label.toLowerCase()} uploaded</div>}
  <label className="form-label small fw-semibold mt-2 mb-1">{label}</label>
  <input className="form-control form-control-sm" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={upload}/>
  <div className="form-text">JPEG, PNG, or WebP · 5 MB max</div>
  {busy&&<div className="small text-secondary mt-1">Uploading…</div>}
  {error&&<div className="small text-danger mt-1">{error}</div>}
 </div>;
}
