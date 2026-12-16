import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { reviewApplication, reviewPayment, updatePaymentSettings } from "./actions";
import AdminFeatures from "./AdminFeatures";
import CourseManager from "./CourseManager";
import AdminNavigation from "./AdminNavigation";
import "./admin.css";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") return <main className="container"><h1>የAdmin ፈቃድ ያስፈልጋል</h1><p>ይህ ገጽ ለAdmin ብቻ ነው። ትክክለኛውን Admin መለያ ይጠቀሙ ወይም የመለያዎ role በSupabase profiles ውስጥ admin መሆኑን ያረጋግጡ።</p><Link className="text-link" href="/dashboard">ወደ ተማሪ Dashboard ተመለስ</Link></main>;

  const [{ data: payments, error: paymentError }, { data: applications, error: appError }, { data: paymentSettings }] = await Promise.all([
    supabase.from("course_payments")
      .select("id,student_id,course_id,enrollment_id,payment_method,amount_etb,transaction_reference,receipt_path,status,admin_note,created_at,courses(title),profiles(full_name)")
      .order("created_at", { ascending: false }),
    supabase.from("training_applications")
      .select("id,full_name,phone,track,message,status,created_at,profiles(full_name)")
      .order("created_at", { ascending: false }),
    supabase.from("payment_settings").select("*").eq("id", true).maybeSingle(),
  ]);

  return <main className="container">
    <header className="topbar" style={{ padding: "18px 0" }}>
      <div><div className="brand">DAG<span>I</span> ADMIN</div><div className="small">ADMINISTRATION</div></div>
      <Link className="text-link" href="/legacy.html">ወደ Home ተመለስ ↗</Link>
    </header>
    <h1 style={{ marginTop: 28 }}>የAdmin መቆጣጠሪያ</h1>
    <div className="admin-layout">
      <AdminNavigation />
      <div className="admin-workspace">
    <section data-admin-panel="reports" className="admin-panel">
    {(() => { const now=Date.now(); const day=24*60*60*1000; const periods=[{label:"ዛሬ",start:new Date(new Date().setHours(0,0,0,0)).getTime()},{label:"ይህ ሳምንት",start:now-7*day},{label:"ይህ ወር",start:new Date(new Date().getFullYear(),new Date().getMonth(),1).getTime()},{label:"ይህ ዓመት",start:new Date(new Date().getFullYear(),0,1).getTime()}]; return <><h2>የክፍያ ሪፖርት</h2><div className="cards">{periods.map(period=>{const rows=(payments??[]).filter((p:any)=>new Date(p.created_at).getTime()>=period.start);const approved=rows.filter((p:any)=>p.status==="approved");return <article className="card" key={period.label}><span className="status">{period.label}</span><h3>{rows.length} ሪፖርት</h3><p>የተፈቀደ ክፍያ፦ {approved.reduce((sum:number,p:any)=>sum+Number(p.amount_etb||0),0).toLocaleString("en-US")} ብር</p><p>በመጠባበቅ ላይ፦ {rows.filter((p:any)=>p.status==="pending").length} · ውድቅ፦ {rows.filter((p:any)=>p.status==="rejected").length}</p></article>})}</div></>; })()}
    </section>
    <section data-admin-panel="payment-settings" className="admin-panel">
    <h2>የክፍያ መረጃዎች ማዘጋጀት</h2>
    <section className="card">
      <p>እውነተኛውን የTelebirr ቁጥር እና የባንክ ሂሳብ እዚህ ያስገቡ። ይህ መረጃ በCheckout ላይ ይታያል።</p>
      <form action={updatePaymentSettings} className="cards">
        <div className="field"><label>Telebirr ቁጥር</label><input name="telebirr_number" defaultValue={paymentSettings?.telebirr_number ?? ""} /></div>
        <div className="field"><label>ባንክ ስም</label><input name="bank_name" defaultValue={paymentSettings?.bank_name ?? ""} /></div>
        <div className="field"><label>የሂሳብ ባለቤት ስም</label><input name="bank_account_name" defaultValue={paymentSettings?.bank_account_name ?? ""} /></div>
        <div className="field"><label>የባንክ ሂሳብ ቁጥር</label><input name="bank_account_number" defaultValue={paymentSettings?.bank_account_number ?? ""} /></div>
        <button className="btn">የክፍያ መረጃዎችን አስቀምጥ</button>
      </form>
    </section>
    </section>
    <section data-admin-panel="payments" className="admin-panel">
    <h2 style={{ marginTop: 36 }}>የክፍያ ማረጋገጫዎች</h2>
    {paymentError && <div className="message">Payments ለማንበብ አልተቻለም። {paymentError.message}</div>}
    <div className="admin-record-list">
      {(payments ?? []).map((p: any) => <article className="card admin-record" key={p.id}>
        <span className="status">{p.status}</span>
        <h3>{p.courses?.title ?? "ስልጠና"}</h3>
        <p>ተማሪ፦ {p.profiles?.full_name ?? p.student_id}</p>
        <p>ዘዴ፦ {p.payment_method === "telebirr" ? "Telebirr" : "Bank Transfer"}</p>
        <p>መጠን፦ {p.amount_etb} ብር</p>
        <p>Reference፦ {p.transaction_reference}</p>
        <p>ቀን፦ {new Date(p.created_at).toLocaleString("am-ET")}</p>
        <a className="text-link" href={`/api/admin/receipt/${p.id}`} target="_blank" rel="noreferrer">ደረሰኙን ክፈት</a>
        {p.status === "pending" && <form action={reviewPayment} style={{ marginTop: 14, display: "grid", gap: 8 }}>
          <input type="hidden" name="payment_id" value={p.id} />
          <input name="admin_note" placeholder="የAdmin ማስታወሻ (አማራጭ)" />
          <div className="row">
            <button className="btn" name="decision" value="approved">Approve</button>
            <button className="btn" name="decision" value="rejected" formNoValidate>Reject</button>
          </div>
        </form>}
        {p.admin_note && <p>ማስታወሻ፦ {p.admin_note}</p>}
      </article>)}
      {!payments?.length && !paymentError && <p>ገና የተላከ ክፍያ የለም።</p>}
    </div>

    </section>
    <section data-admin-panel="applications" className="admin-panel">
    <h2 style={{ marginTop: 42 }}>የስልጠና ማመልከቻዎች</h2>
    {appError && <div className="message">ማመልከቻዎችን ለማንበብ አልተቻለም። {appError.message}</div>}
    <div className="admin-record-list">
      {(applications ?? []).map((a: any) => <article className="card admin-record" key={a.id}>
        <span className="status">{a.status}</span><h3>{a.full_name}</h3>
        <p>ስልክ፦ {a.phone}</p><p>ዘርፍ፦ {a.track}</p><p>{a.message}</p>
        <form action={reviewApplication} className="row">
          <input type="hidden" name="application_id" value={a.id} />
          <select name="status" defaultValue="reviewed">
            <option value="reviewed">Reviewed</option><option value="accepted">Accepted</option><option value="rejected">Rejected</option>
          </select>
          <button className="btn">አዘምን</button>
        </form>
      </article>)}
      {!applications?.length && !appError && <p>ገና ማመልከቻ የለም።</p>}
    </div>
    </section>
    <section data-admin-panel="courses" className="admin-panel"><CourseManager /></section>
    <AdminFeatures />
      </div>
    </div>
  </main>;
}
