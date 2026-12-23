"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchMe, getToken, type AuthUser } from "@/services/auth";
import { usePathname } from "next/navigation";

const staffLinks = [["/staff","Quầy pha chế"],["/staff/counter","Bán tại quầy"],["/staff/shifts","Ca làm"]];
const ownerLinks = [["/staff/products","Menu"],["/staff/staff","Nhân viên"],["/staff/ingredients","Kho nguyên liệu"],["/staff/reports","Thu chi & doanh thu"],["/staff/settings","Cài đặt quán"]];
const API=process.env.NEXT_PUBLIC_API_URL??"http://localhost:3001";
export default function StaffLayout({children}:{children:React.ReactNode}) {
 const [user,setUser]=useState<AuthUser|null>(null); const [checking,setChecking]=useState(true); const [passwords,setPasswords]=useState({currentPassword:"",newPassword:""}); const [error,setError]=useState(""); const path=usePathname();
 useEffect(()=>{let on=true; fetchMe().then(me=>{if(on){setUser(me);setChecking(false)}});return()=>{on=false}},[]);
 async function changePassword(e:React.FormEvent){e.preventDefault(); const res=await fetch(`${API}/auth/change-password`,{method:"POST",headers:{Authorization:`Bearer ${getToken()}`,"Content-Type":"application/json"},body:JSON.stringify(passwords)}); const data=await res.json(); if(!res.ok){setError(data.message??"Không đổi được mật khẩu");return} setUser({...user!,mustChangePassword:false});setError("Đã đổi mật khẩu.")}
 if(user?.mustChangePassword) return <main className="min-h-screen bg-[#fcfaf7] p-6 text-[#3f2417]"><form onSubmit={changePassword} className="mx-auto mt-20 max-w-md space-y-4 rounded-3xl border bg-white p-6"><h1 className="text-2xl font-semibold">Đổi mật khẩu trước khi tiếp tục</h1>{["currentPassword","newPassword"].map(key=><label key={key} className="block text-sm">{key==="currentPassword"?"Mật khẩu hiện tại":"Mật khẩu mới (ít nhất 10 ký tự)"}<input required minLength={key==="newPassword"?10:1} type="password" className="mt-1 w-full rounded-xl border p-3" value={passwords[key as keyof typeof passwords]} onChange={e=>setPasswords({...passwords,[key]:e.target.value})}/></label>)}<button className="rounded-xl bg-[#704329] px-4 py-3 font-semibold text-white">Đổi mật khẩu</button><p role="status">{error}</p></form></main>;
 if(checking)return <main className="min-h-screen bg-[#fcfaf7] p-8">Đang kiểm tra tài khoản...</main>;
 if(path.startsWith('/staff/')&&['/staff/products','/staff/staff','/staff/ingredients','/staff/reports','/staff/settings'].includes(path)&&user?.role!=='OWNER')return <main className="min-h-screen bg-[#fcfaf7] p-8">Trang này chỉ dành cho OWNER.</main>;
 const links=user?.role==="OWNER"?[...staffLinks,...ownerLinks]:staffLinks;
 return <div className="min-h-screen bg-[#fcfaf7] md:flex"><aside className="border-b border-[#eadfd5] bg-white p-3 md:min-h-screen md:w-64 md:shrink-0 md:border-b-0 md:border-r md:p-5"><Link href="/staff" className="px-3 text-xl font-bold text-[#3f2417]">BrewLite · Quản trị</Link><p className="px-3 py-2 text-xs text-[#704329]/60">{user?.name??"Đang tải tài khoản"}</p><nav className="mt-3 flex gap-2 overflow-x-auto md:flex-col">{links.map(([href,label])=><Link key={href} href={href} className={`whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium ${path===href?"bg-[#704329] text-white":"text-[#704329] hover:bg-[#f3e9de]"}`}>{label}</Link>)}</nav></aside><div className="min-w-0 flex-1">{children}</div></div>;
}
