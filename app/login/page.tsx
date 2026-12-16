"use client";
import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [showPassword,setShowPassword]=useState(false);
  const [busy,setBusy]=useState(false); const [error,setError]=useState("");
  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError("");
    try {
      const supabase=createClient();
      const {error}=await supabase.auth.signInWithPassword({email,password});
      if(error) throw error;
      const next = new URLSearchParams(window.location.search).get("next");
      window.location.href = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
    } catch(err) { setError(err instanceof Error?err.message:"መግባት አልተሳካም።"); }
    finally {setBusy(false);}
  }
  return <main className="auth-shell"><section className="panel">
    <div className="brand">DAG<span>I</span></div><div className="kicker">MODELING & BODY BUILDING</div>
    <h1>ወደ ተማሪ መለያዎ ይግቡ</h1><p>የገዙትን ስልጠና እና የስልጠና ሁኔታዎን ይከታተሉ።</p>
    {error&&<div className="message">{error}</div>}
    <form onSubmit={submit}>
      <div className="field"><label>ኢሜይል</label><input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} /></div>
      <div className="field"><label>የይለፍ ቃል</label><div className="password-wrap"><input type={showPassword?"text":"password"} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} /><button type="button" className="password-toggle" aria-label={showPassword?"የይለፍ ቃል ደብቅ":"የይለፍ ቃል አሳይ"} aria-pressed={showPassword} onClick={()=>setShowPassword(v=>!v)}>{showPassword?"ደብቅ":"አሳይ"}</button></div></div>
      <button className="btn full" disabled={busy}>{busy?"በመግባት ላይ...":"ግባ"}</button>
    </form>
    <p>መለያ የለዎትም? <Link className="text-link" href="/register">አዲስ መለያ ይፍጠሩ</Link></p>
    <Link className="text-link" href="/legacy.html">← ወደ ዋናው ድረ-ገጽ ተመለስ</Link>
  </section></main>;
}
