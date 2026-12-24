'use client';
import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
import {api} from '../lib/api';
export default function Home(){
 const router=useRouter();const [form,setForm]=useState({email:'owner@demo.homestay.local',password:'ChangeMe123!'});const [error,setError]=useState('');const [busy,setBusy]=useState(false);
 useEffect(()=>{if(localStorage.getItem('homestay_token'))router.replace('/dashboard')},[router]);
 async function submit(e){e.preventDefault();setBusy(true);setError('');try{const result=await api('/auth/login',{method:'POST',body:JSON.stringify(form)});localStorage.setItem('homestay_token',result.token);localStorage.setItem('homestay_user',JSON.stringify(result.user));router.push('/dashboard')}catch(err){setError(err.message)}finally{setBusy(false)}}
 return <main className="container min-vh-100 d-flex align-items-center justify-content-center"><div className="panel p-4 p-md-5" style={{width:'100%',maxWidth:440}}><div className="brand mb-2">🏡 StayPilot</div><p className="text-secondary mb-4">Homestay management, made simple.</p><h3 className="fw-bold mb-1">Welcome back</h3><p className="text-secondary mb-4">Sign in to manage your property.</p>{error&&<div className="alert alert-danger">{error}</div>}<form onSubmit={submit}><label className="form-label">Email address</label><input className="form-control mb-3" type="email" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/><label className="form-label">Password</label><input className="form-control mb-4" type="password" required value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/><button disabled={busy} className="btn btn-primary w-100 py-2">{busy?'Signing in…':'Sign in'}</button></form><div className="small text-secondary mt-4">Demo tenant credentials are prefilled. Change the seeded password before production use.</div></div></main>
}
