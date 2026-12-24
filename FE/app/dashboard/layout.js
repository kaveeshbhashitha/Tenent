'use client';
import Link from 'next/link';
import {usePathname,useRouter} from 'next/navigation';
import {useEffect,useState} from 'react';
export default function DashboardLayout({children}){
 const path=usePathname(),router=useRouter();
 const [user,setUser]=useState(null);
 useEffect(()=>{try{setUser(JSON.parse(localStorage.getItem('homestay_user')||'null'))}catch{setUser(null)}},[]);
 const links=user?.role==='SUPER_ADMIN'?[['/dashboard','Overview'],['/dashboard/tenants','Tenants']]:[['/dashboard','Overview'],...(user?.role==='TENANT_ADMIN'||user?.role==='MANAGER'?[['/dashboard/site','Website']]:[]),['/dashboard/bookings','Bookings'],['/dashboard/properties','Properties'],['/dashboard/rooms','Rooms'],['/dashboard/guests','Guests']];
 function logout(){localStorage.removeItem('homestay_token');localStorage.removeItem('homestay_user');router.push('/')}
 return <><aside className="sidebar"><div className="brand px-3 mb-4 text-white">🏡 StayPilot</div><div className="text-uppercase small text-secondary px-3 mb-2">Workspace</div><nav>{links.map(([href,label])=><Link key={href} className={path===href?'active':''} href={href}>{label}</Link>)}</nav>{user?.tenant?.slug&&<a className="btn btn-outline-light btn-sm w-100 mt-3" href={`/stay/${encodeURIComponent(user.tenant.slug)}`} target="_blank" rel="noreferrer">View customer site ↗</a>}<div className="mt-4 px-2"><button onClick={logout} className="btn btn-outline-light btn-sm w-100">Sign out</button></div></aside><main className="main-area">{children}</main></>
}
