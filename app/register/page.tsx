"use client";
import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
export default function RegisterPage(){
 const [name,setName]=useState("");const [email,setEmail]=useState("");const [phone,setPhone]=useState("");const [password,setPassword]=useState("");
 const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");const [error,setError]=useState("");
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setError("");setMessage("");
  try{const supabase=createClient();const emailRedirectTo = `${window.location.origin}/auth/callback?next=%2Fdashboard`;
   const {data,error}=await supabase.auth.signUp({email,password,options:{data:{full_name:name,phone},emailRedirectTo}});
   if(error)throw error;
   if(data.session)window.location.href="/dashboard";else setMessage("መለያዎ ተፈጥሯል። ኢሜይልዎን በመክፈት ምዝገባውን ያረጋግጡ፤ ከዚያ ይግቡ።");
  }catch(err){setError(err instanceof Error?err.message:"ምዝገባው አልተሳካም።");}finally{setBusy(false);}
 }
 return <main className="auth-shell"><section className="panel"><div className="brand">DAG<span>I</span></div><div className="kicker">STUDENT REGISTRATION</div>
  <h1>የተማሪ መለያ ይፍጠሩ</h1><p>ከዚህ በኋላ የስልጠና ምዝገባዎን በመለያዎ ውስጥ ያስተዳድሩ።</p>
  {error&&<div className="message">{error}</div>}{message&&<div className="message">{message}</div>}
  <form onSubmit={submit}>
   <div className="field"><label>ሙሉ ስም</label><input required value={name} onChange={e=>setName(e.target.value)} autoComplete="name"/></div>
   <div className="field"><label>ስልክ ቁጥር</label><input type="tel" value={phone} onChange={e=>setPhone(e.target.value)} autoComplete="tel"/></div>
   <div className="field"><label>ኢሜይል</label><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email"/></div>
   <div className="field"><label>የይለፍ ቃል (ቢያንስ 8 ቁምፊ)</label><input type="password" required minLength={8} value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password"/></div>
   <button className="btn full" disabled={busy}>{busy?"በመመዝገብ ላይ...":"መለያ ፍጠር"}</button>
  </form>
  <p>አስቀድመው መለያ አለዎት? <Link className="text-link" href="/login">ይግቡ</Link></p>
 </section></main>;
}
