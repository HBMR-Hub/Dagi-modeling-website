"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type Session = { id:string; title:string; track:string; starts_at:string; capacity:number; price_etb:number; required_course_id:string|null; meeting_url:string|null };
type Row = Record<string, any>;
const box:React.CSSProperties={background:"var(--panel)",border:"1px solid var(--line)",borderRadius:14,padding:20,marginTop:18};
const field:React.CSSProperties={width:"100%",padding:12,background:"#0b0b10",color:"#fff",border:"1px solid #454554",borderRadius:8};
const btn:React.CSSProperties={border:0,borderRadius:8,background:"var(--gold)",color:"#0b0b10",padding:"12px 16px",fontWeight:700,cursor:"pointer"};
export default function DashboardFeatures(){
 const [supabase]=useState(()=>createClient());
 const [sessions,setSessions]=useState<Session[]>([]);
 const [progress,setProgress]=useState<Row[]>([]);
 const [messages,setMessages]=useState<Row[]>([]);
 const [feedback,setFeedback]=useState<Row[]>([]);
 const [bookings,setBookings]=useState<Row[]>([]);
 const [notice,setNotice]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
 const [weight,setWeight]=useState(""); const [waist,setWaist]=useState(""); const [chest,setChest]=useState(""); const [hips,setHips]=useState(""); const [notes,setNotes]=useState(""); const [progressPhoto,setProgressPhoto]=useState<File|null>(null); const [targetWeight,setTargetWeight]=useState(""); const [targetWaist,setTargetWaist]=useState(""); const [targetChest,setTargetChest]=useState(""); const [targetHips,setTargetHips]=useState(""); const [shareProgress,setShareProgress]=useState(false); const [editingProgress,setEditingProgress]=useState<string|null>(null); const [activeTab,setActiveTab]=useState("progress");
 const [rating,setRating]=useState("5"); const [feedbackBody,setFeedbackBody]=useState("");
 const [msgType,setMsgType]=useState<"text"|"audio"|"video">("text"); const [msgBody,setMsgBody]=useState(""); const [msgFile,setMsgFile]=useState<File|null>(null);
 const [liveDetails,setLiveDetails]=useState<Record<string,{name:string;phone:string;code:string;method:"telebirr"|"bank_transfer";reference:string;receipt:File|null}>>({});
 const [settings,setSettings]=useState<Row|null>(null);
 async function refresh(){
  const {data:{user}}=await supabase.auth.getUser(); if(!user)return;
  const [s,p,m,f,b,pay]=await Promise.all([
   supabase.from("live_sessions").select("id,title,track,starts_at,capacity,price_etb,required_course_id,meeting_url").eq("is_published",true).order("starts_at"),
   supabase.from("student_progress").select("*").eq("student_id",user.id).order("recorded_on",{ascending:false}),
   supabase.from("coach_messages").select("*").eq("student_id",user.id).order("created_at",{ascending:false}),
   supabase.from("student_feedback").select("*").eq("student_id",user.id).order("created_at",{ascending:false}),
   supabase.from("live_bookings").select("*,live_sessions(title,starts_at)").eq("student_id",user.id).order("created_at",{ascending:false}),
   supabase.from("payment_settings").select("*").eq("id",true).maybeSingle()
  ]);
  setSessions(s.data??[]);setProgress(p.data??[]);setMessages(m.data??[]);setFeedback(f.data??[]);setBookings(b.data??[]);setSettings(pay.data);
 }
 useEffect(()=>{refresh().catch(e=>setError(e.message));},[]);
 async function openStudentFile(path:string){const {data,error}=await supabase.storage.from("dagi-student-files").createSignedUrl(path,60);if(error)setError(error.message);else if(data?.signedUrl)window.open(data.signedUrl,"_blank","noopener,noreferrer");}
 function fail(e:unknown){setError(e instanceof Error?e.message:"ማስኬዱ አልተሳካም።");}
 async function saveProgress(e:FormEvent){e.preventDefault();setBusy(true);setError("");setNotice("");
  try{const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error("እባክዎ ይግቡ።");
   let photo_path:string|null=null;
   if(progressPhoto){if(!["image/jpeg","image/png"].includes(progressPhoto.type)||progressPhoto.size>8*1024*1024)throw new Error("ፎቶው JPG/PNG እና ከ8MB በታች ይሁን።");
    photo_path=`${user.id}/progress/${crypto.randomUUID()}-${progressPhoto.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
    const {error}=await supabase.storage.from("dagi-student-files").upload(photo_path,progressPhoto,{contentType:progressPhoto.type});if(error)throw error;
   }
   const payload={weight_kg:weight?Number(weight):null,waist_cm:waist?Number(waist):null,chest_cm:chest?Number(chest):null,hips_cm:hips?Number(hips):null,target_weight_kg:targetWeight?Number(targetWeight):null,target_waist_cm:targetWaist?Number(targetWaist):null,target_chest_cm:targetChest?Number(targetChest):null,target_hips_cm:targetHips?Number(targetHips):null,notes:notes.trim(),photo_path:editingProgress&&!progressPhoto?undefined:photo_path,share_with_admin:shareProgress}; const query=editingProgress?supabase.from("student_progress").update(payload).eq("id",editingProgress).eq("student_id",user.id):supabase.from("student_progress").insert({student_id:user.id,...payload}); const {error}=await query;
   if(error)throw error;setNotice("የእድገት መዝገብዎ ተቀምጧል።");setWeight("");setWaist("");setChest("");setHips("");setNotes("");setProgressPhoto(null);setTargetWeight("");setTargetWaist("");setTargetChest("");setTargetHips("");setShareProgress(false);setEditingProgress(null);await refresh();
  }catch(e){fail(e);}finally{setBusy(false);}
 }
 async function editProgress(p:Row){setEditingProgress(p.id);setWeight(p.weight_kg==null?"":String(p.weight_kg));setWaist(p.waist_cm==null?"":String(p.waist_cm));setChest(p.chest_cm==null?"":String(p.chest_cm));setHips(p.hips_cm==null?"":String(p.hips_cm));setNotes(p.notes??"");setTargetWeight(p.target_weight_kg==null?"":String(p.target_weight_kg));setTargetWaist(p.target_waist_cm==null?"":String(p.target_waist_cm));setTargetChest(p.target_chest_cm==null?"":String(p.target_chest_cm));setTargetHips(p.target_hips_cm==null?"":String(p.target_hips_cm));setShareProgress(!!p.share_with_admin);window.scrollTo({top:0,behavior:"smooth"});}
 async function deleteProgress(id:string){if(!window.confirm("ይህን የእድገት መዝገብ ይሰርዙ?"))return;const {error}=await supabase.from("student_progress").delete().eq("id",id);if(error)fail(error);else{setNotice("መዝገቡ ተሰርዟል።");await refresh();}}
 async function editMessage(m:Row){const body=window.prompt("መልእክቱን ያስተካክሉ።",m.body??"");if(body===null)return;const {error}=await supabase.from("coach_messages").update({body:body.trim()}).eq("id",m.id);if(error)fail(error);else await refresh();}
 async function deleteMessage(id:string){if(!window.confirm("መልእክቱን ይሰርዙ?"))return;const {error}=await supabase.from("coach_messages").delete().eq("id",id);if(error)fail(error);else await refresh();}
 async function editFeedback(f:Row){const body=window.prompt("አስተያየትዎን ያስተካክሉ።",f.body);if(body===null)return;const {error}=await supabase.from("student_feedback").update({body:body.trim()}).eq("id",f.id);if(error)fail(error);else await refresh();}
 async function deleteFeedback(id:string){if(!window.confirm("አስተያየቱን ይሰርዙ?"))return;const {error}=await supabase.from("student_feedback").delete().eq("id",id);if(error)fail(error);else await refresh();}
 async function sendFeedback(e:FormEvent){e.preventDefault();setBusy(true);setError("");setNotice("");
  try{const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error("እባክዎ ይግቡ።");
   const {error}=await supabase.from("student_feedback").insert({student_id:user.id,rating:Number(rating),body:feedbackBody.trim()});if(error)throw error;
   setFeedbackBody("");setNotice("አስተያየትዎ ተልኳል። በAdmin ከተጸደቀ በኋላ በዋናው ገጽ ይታያል።");await refresh();
  }catch(e){fail(e);}finally{setBusy(false);}
 }
 async function sendMessage(e:FormEvent){e.preventDefault();setBusy(true);setError("");setNotice("");
  try{const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error("እባክዎ ይግቡ።");
   if(msgType==="text"&&!msgBody.trim())throw new Error("መልእክትዎን ይጻፉ።");
   let file_path:string|null=null;
   if(msgType!=="text"){if(!msgFile)throw new Error("ፋይል ይምረጡ።");const max=msgType==="video"?50:20;
    if(msgFile.size>max*1024*1024)throw new Error(`ፋይሉ ከ${max}MB በታች መሆን አለበት።`);
    const ok=msgType==="video"?["video/mp4","video/webm"]:["audio/webm","audio/mp4"];
    if(!ok.includes(msgFile.type))throw new Error("የፋይሉ ዓይነት አይደገፍም።");
    file_path=`${user.id}/messages/${crypto.randomUUID()}-${msgFile.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
    const {error}=await supabase.storage.from("dagi-student-files").upload(file_path,msgFile,{contentType:msgFile.type});if(error)throw error;
   }
   const {error}=await supabase.from("coach_messages").insert({student_id:user.id,message_type:msgType,body:msgBody.trim(),file_path});if(error)throw error;
   setMsgBody("");setMsgFile(null);setNotice("መልእክትዎ ለአሰልጣኙ ተልኳል።");await refresh();
  }catch(e){fail(e);}finally{setBusy(false);}
 }
 function liveState(id:string){return liveDetails[id]??{name:"",phone:"",code:"",method:"telebirr" as const,reference:"",receipt:null};}
 function updateLive(id:string,patch:Partial<ReturnType<typeof liveState>>){setLiveDetails(old=>({...old,[id]:{...liveState(id),...patch}}));}
 async function bookLive(session:Session){setBusy(true);setError("");setNotice("");
  try{const d=liveState(session.id);if(d.name.trim().length<2||d.phone.trim().length<7)throw new Error("ሙሉ ስምና ትክክለኛ ስልክ ያስገቡ።");
   const {data,error}=await supabase.rpc("book_dagi_live_session",{p_session_id:session.id,p_full_name:d.name,p_phone:d.phone,p_access_code:d.code});
   if(error)throw error;
   if(data==="confirmed"){setNotice("በስልጠና ግዢዎ የተሰጠው ኮድ ተረጋግጧል፤ ቦታዎ ተይዟል።");await refresh();return;}
   if(!d.receipt||!d.reference.trim())throw new Error("ለLive ብቻ የሚከፍሉ ከሆነ የክፍያ ማጣቀሻና ደረሰኝ ያስገቡ።");
   const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error("እባክዎ ይግቡ።");
   if(!["image/jpeg","image/png","application/pdf"].includes(d.receipt.type)||d.receipt.size>5*1024*1024)throw new Error("ደረሰኙ JPG/PNG/PDF እና ከ5MB በታች ይሁን።");
   if(d.method==="telebirr"&&!settings?.telebirr_number)throw new Error("የTelebirr ቁጥር በAdmin አልተዘጋጀም።");
   if(d.method==="bank_transfer"&&(!settings?.bank_name||!settings?.bank_account_number))throw new Error("የባንክ መረጃ በAdmin አልተዘጋጀም።");
   const {data:booking,error:bookingError}=await supabase.from("live_bookings").select("id").eq("session_id",session.id).eq("student_id",user.id).single();if(bookingError)throw bookingError;
   const path=`${user.id}/live/${crypto.randomUUID()}-${d.receipt.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
   const {error:upErr}=await supabase.storage.from("payment-receipts").upload(path,d.receipt,{contentType:d.receipt.type});if(upErr)throw upErr;
   const {error:payErr}=await supabase.from("live_payments").insert({booking_id:booking.id,student_id:user.id,payment_method:d.method,amount_etb:session.price_etb,transaction_reference:d.reference.trim(),receipt_path:path});if(payErr)throw payErr;
   const {error:statusErr}=await supabase.rpc("submit_dagi_live_booking_for_review",{p_booking_id:booking.id});if(statusErr)throw statusErr;
   setNotice("የLive ክፍያ ማስረጃዎ ተልኳል። Admin እስኪያጸድቅ ይጠብቁ።");await refresh();
  }catch(e){fail(e);}finally{setBusy(false);}
 }
 return <section style={{marginTop:42}}>
  <div className="dashboard-shell"><nav className="dashboard-sidebar" aria-label="የተማሪ ምናሌ">{[["progress","የእኔ እድገት"],["messages","አሰልጣኝ መልእክት"],["live","Live ስልጠና"],["feedback","አስተያየት"]].map(([id,label])=><button key={id} aria-current={activeTab===id?"page":undefined} onClick={()=>setActiveTab(id)}>{label}</button>)}</nav><div className="dashboard-content">
  {error&&<div className="message" role="alert">{error}</div>}{notice&&<div className="message" role="status">{notice}</div>}
  {activeTab==="progress"&&<><h2 id="progress">የእኔ እድገት</h2><p>የሰውነት መለኪያዎችዎን በየጊዜው ይመዝግቡ፤ እድገትዎን በቀን ተከታትለው ይመልከቱ።</p>
  <form onSubmit={saveProgress} style={box}>
   <div className="cards" style={{marginTop:0}}>
    <label>ክብደት (kg)<input style={field} type="number" min="1" max="500" step=".1" value={weight} onChange={e=>setWeight(e.target.value)}/></label>
    <label>ወገብ (cm)<input style={field} type="number" min="1" max="300" step=".1" value={waist} onChange={e=>setWaist(e.target.value)}/></label>
    <label>ደረት (cm)<input style={field} type="number" min="1" max="300" step=".1" value={chest} onChange={e=>setChest(e.target.value)}/></label>
    <label>ዳሌ (cm)<input style={field} type="number" min="1" max="300" step=".1" value={hips} onChange={e=>setHips(e.target.value)}/></label>
   </div>
   <div className="cards" style={{marginTop:14}}><label>የክብደት ግብ (kg)<input style={field} type="number" step=".1" value={targetWeight} onChange={e=>setTargetWeight(e.target.value)}/></label><label>የወገብ ግብ (cm)<input style={field} type="number" step=".1" value={targetWaist} onChange={e=>setTargetWaist(e.target.value)}/></label><label>የደረት ግብ (cm)<input style={field} type="number" step=".1" value={targetChest} onChange={e=>setTargetChest(e.target.value)}/></label><label>የዳሌ ግብ (cm)<input style={field} type="number" step=".1" value={targetHips} onChange={e=>setTargetHips(e.target.value)}/></label></div>
   <label style={{display:"block",marginTop:14}}>ማስታወሻ<textarea style={{...field,minHeight:80}} maxLength={1000} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
   <label style={{display:"block",marginTop:14}}>የእድገት ፎቶ (አማራጭ)<input style={{display:"block",marginTop:6}} type="file" accept="image/jpeg,image/png" onChange={e=>setProgressPhoto(e.target.files?.[0]??null)}/></label>
   <label style={{display:"flex",gap:10,alignItems:"center",marginTop:14}}><input type="checkbox" checked={shareProgress} onChange={e=>setShareProgress(e.target.checked)}/> ይህን መዝገብ ለአሰልጣኝ/Admin እንዲታይ በግልጽ ፈቅጃለሁ። (ካልመረጡ ግል ይቆያል)</label>
   <button style={{...btn,marginTop:14}} disabled={busy}>{editingProgress?"ለውጡን አስቀምጥ":"መዝግብ"}</button> {editingProgress&&<button type="button" style={{...btn,marginTop:14,background:"#444",color:"white"}} onClick={()=>{setEditingProgress(null);setWeight("");setWaist("");setChest("");setHips("");setNotes("");}}>አቋርጥ</button>}
  </form>
  <h3>የእድገት ታሪክ</h3><div className="metric-chart">{[...progress].reverse().map((p,i)=>{const pairs=[[p.weight_kg,p.target_weight_kg],[p.waist_cm,p.target_waist_cm],[p.chest_cm,p.target_chest_cm],[p.hips_cm,p.target_hips_cm]].filter(([v,g])=>v!=null&&g!=null&&Number(v)>0&&Number(g)>0);const ratio=pairs.length?pairs.reduce((sum,[v,g])=>sum+Math.max(0,1-Math.abs(Number(v)-Number(g))/Math.max(Number(v),Number(g))),0)/pairs.length:0;const color=ratio>=.8?"#35b56a":ratio>=.5?"#e3c34b":"#d9534f";return <div key={p.id}><i style={{height:`${Math.max(10,ratio*120)}px`,background:color}}/><small>{p.recorded_on}</small></div>})}</div><p className="muted">ቀለሞች የተሞሉ የግብ መለኪያዎችን መጠን ያመለክታሉ፤ የጤና ግምገማ አይደሉም። አረንጓዴ ≥80%፣ ቢጫ 50–79%፣ ቀይ &lt;50%።</p><div className="cards">{progress.map(p=><article className="card" key={p.id}><span className="status">{p.recorded_on} · {p.share_with_admin?"ለAdmin ተጋርቷል":"ግል"}</span><p>ክብደት፦ {p.weight_kg??"—"} kg</p><p>ወገብ፦ {p.waist_cm??"—"} cm · ደረት፦ {p.chest_cm??"—"} cm · ዳሌ፦ {p.hips_cm??"—"} cm</p>{p.notes&&<p>{p.notes}</p>}{p.photo_path&&<button style={btn} onClick={()=>openStudentFile(p.photo_path)}>የእድገት ፎቶ ክፈት</button>}<div className="row"><button style={btn} onClick={()=>editProgress(p)}>አስተካክል</button><button style={{...btn,background:"#713b3b",color:"white"}} onClick={()=>deleteProgress(p.id)}>ሰርዝ</button></div></article>)}{!progress.length&&<p>ገና የእድገት መዝገብ የለም።</p>}</div>

  </>}
  {activeTab==="messages"&&<><h2 style={{marginTop:0}}>አሰልጣኜን አግኝ</h2><p>ለአሰልጣኙ የጽሁፍ፣ የድምፅ ወይም የቪዲዮ መልእክት ይላኩ።</p>
  <form onSubmit={sendMessage} style={box}>
   <label>የመልእክት አይነት<select style={field} value={msgType} onChange={e=>setMsgType(e.target.value as any)}><option value="text">ጽሁፍ</option><option value="audio">ድምፅ</option><option value="video">ቪዲዮ</option></select></label>
   {msgType==="text"?<textarea required style={{...field,minHeight:100,marginTop:12}} maxLength={3000} placeholder="መልእክትዎን ይጻፉ..." value={msgBody} onChange={e=>setMsgBody(e.target.value)}/>:<label style={{display:"block",marginTop:12}}>ፋይል ይምረጡ<input style={{display:"block",marginTop:8}} type="file" accept={msgType==="audio"?"audio/webm,audio/mp4":"video/mp4,video/webm"} onChange={e=>setMsgFile(e.target.files?.[0]??null)}/></label>}
   <button style={{...btn,marginTop:14}} disabled={busy}>ለአሰልጣኙ ላክ</button>
  </form>
  <div className="cards">{messages.map(m=><article className="card" key={m.id}><span className="status">{m.message_type} · {new Date(m.created_at).toLocaleDateString("am-ET")}</span>{m.body&&<p>{m.body}</p>}{m.file_path&&<p><button style={btn} onClick={()=>openStudentFile(m.file_path)}>የተላከ ፋይል ክፈት</button></p>}{m.coach_reply&&<p><strong>የአሰልጣኙ ምላሽ፦</strong> {m.coach_reply}</p>}<div className="row"><button style={btn} onClick={()=>editMessage(m)}>አስተካክል</button><button style={{...btn,background:"#713b3b",color:"white"}} onClick={()=>deleteMessage(m.id)}>ሰርዝ</button></div></article>)}</div>

  </>}
  {activeTab==="live"&&<><h2 style={{marginTop:0}}>የቀጥታ ስልጠና ቦታ ያዝ</h2><p>ስልጠናውን አስቀድመው ከገዙ አድሚኑ የሰጠዎትን የግል ኮድ ያስገቡ። ካልገዙ የLive ብቻ ክፍያ እና ደረሰኝ ይላኩ።</p>
  <div className="cards">{sessions.map(s=>{const d=liveState(s.id);const existingBooking=bookings.find(b=>b.session_id===s.id);return <article className="card" key={s.id}><span className="status">{s.track}</span><h3>{s.title}</h3><p>{new Date(s.starts_at).toLocaleString("am-ET")}</p><p>የLive ብቻ ዋጋ፦ {s.price_etb.toLocaleString("en-US")} ብር</p>
   <div className="field"><label>ሙሉ ስም</label><input style={field} value={d.name} onChange={e=>updateLive(s.id,{name:e.target.value})}/></div>
   <div className="field"><label>ስልክ</label><input style={field} value={d.phone} onChange={e=>updateLive(s.id,{phone:e.target.value})}/></div>
   {s.required_course_id&&<div className="field"><label>ከስልጠናው ጋር የተሰጠ የግል ኮድ (ካለዎት)</label><input style={field} value={d.code} onChange={e=>updateLive(s.id,{code:e.target.value.toUpperCase()})}/></div>}
   <details style={{marginTop:12}}><summary>ለLive ብቻ ክፍያ እና ደረሰኝ</summary><p>Telebirr፦ {settings?.telebirr_number||"Admin ያስገባል"}</p><p>ባንክ፦ {settings?.bank_name||"—"} · ሂሳብ፦ {settings?.bank_account_number||"—"}</p>
    <select style={field} value={d.method} onChange={e=>updateLive(s.id,{method:e.target.value as any})}><option value="telebirr">Telebirr</option><option value="bank_transfer">Bank Transfer</option></select>
    <input style={{...field,marginTop:8}} placeholder="Transaction Reference" value={d.reference} onChange={e=>updateLive(s.id,{reference:e.target.value})}/>
    <input style={{marginTop:8}} type="file" accept="image/jpeg,image/png,application/pdf" onChange={e=>updateLive(s.id,{receipt:e.target.files?.[0]??null})}/>
   </details>
   <button style={{...btn,marginTop:14,width:"100%"}} disabled={busy} onClick={()=>bookLive(s)}>ቦታ ያዝ / ኮድ አረጋግጥ</button>{existingBooking?.status==="confirmed"&&s.meeting_url&&<p><a className="text-link" href={s.meeting_url} target="_blank" rel="noreferrer">ወደ Live ስልጠና ግባ ↗</a></p>}
  </article>})}{!sessions.length&&<p>አሁን የተከፈተ Live ስልጠና የለም።</p>}</div>
  <div style={box}><h3>የእኔ Live ቦታዎች</h3>{bookings.map(b=><p key={b.id}>{b.live_sessions?.title} — {b.status==="confirmed"?"ተረጋግጧል":b.status==="pending_review"?"ክፍያ እየተጣራ ነው":b.status==="rejected"?"ተቀባይነት አላገኘም":"ክፍያ ይጠበቃል"}</p>)}{!bookings.length&&<p>ገና ቦታ አልያዙም።</p>}</div>

  </>}
  {activeTab==="feedback"&&<><h2 style={{marginTop:0}}>አስተያየት ስጥ</h2><p>አስተያየትዎ ከAdmin ማጽደቅ በኋላ በዋናው ገጽ “ምን ይላሉ?” ክፍል ላይ ይታያል።</p>
  <form onSubmit={sendFeedback} style={box}><label>ደረጃ<select style={field} value={rating} onChange={e=>setRating(e.target.value)}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} / 5</option>)}</select></label>
   <textarea required minLength={5} maxLength={1500} style={{...field,minHeight:100,marginTop:12}} placeholder="ስለ ስልጠናው ያለዎትን አስተያየት ይጻፉ..." value={feedbackBody} onChange={e=>setFeedbackBody(e.target.value)}/>
   <button style={{...btn,marginTop:14}} disabled={busy}>አስተያየት ላክ</button>
  </form>
  <div className="cards">{feedback.map(f=><article className="card" key={f.id}><span className="status">{f.is_published?"ታትሟል":"ማጽደቅ ይጠብቃል"} · {f.rating}/5</span><p>{f.body}</p><div className="row"><button style={btn} onClick={()=>editFeedback(f)}>አስተካክል</button><button style={{...btn,background:"#713b3b",color:"white"}} onClick={()=>deleteFeedback(f.id)}>ሰርዝ</button></div></article>)}</div>
  </>}
 </div></div></section>;
}
