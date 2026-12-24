'use client';
import {useEffect,useState} from 'react';
import {api} from '../../../lib/api';
import ImageUpload from '../../../components/image-upload';

export default function WebsiteSettings(){
 const [user,setUser]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{api('/auth/me').then(setUser).catch(e=>setError(e.message)).finally(()=>setLoading(false))},[]);
 if(loading)return <p className="text-secondary">Loading website settings…</p>;
 if(error)return <div className="alert alert-danger">{error}</div>;
 if(!user?.tenantId||!['TENANT_ADMIN','MANAGER'].includes(user.role))return <div className="alert alert-danger">You don’t have permission to manage this website.</div>;
 return <><h2 className="fw-bold mb-1">Customer website</h2><p className="text-secondary mb-4">Upload the logo and cover image shown on your customer booking site.</p><div className="panel"><div className="mb-4"><div className="fw-semibold">{user.tenant.name}</div><a href={`/stay/${encodeURIComponent(user.tenant.slug)}`} target="_blank" rel="noreferrer">Open customer site ↗</a></div><div className="row g-4"><div className="col-md-6"><ImageUpload scope="tenant-logo" id={user.tenantId} imageUrl={user.tenant.logoUrl} label="Site logo"/></div><div className="col-md-6"><ImageUpload scope="tenant-cover" id={user.tenantId} imageUrl={user.tenant.coverImageUrl} label="Site cover image"/></div></div></div></>;
}
