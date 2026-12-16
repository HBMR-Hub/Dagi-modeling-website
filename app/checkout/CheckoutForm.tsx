"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Course = { id: string; title: string; description: string | null; price_etb: number };
type PaymentSettings = {
  telebirr_number: string;
  bank_name: string;
  bank_account_name: string;
  bank_account_number: string;
};

const TITLES: Record<string, string> = {
  "runway-walk": "ራንዌይ ዎክ እና አቋም",
  "posing-camera": "ፖዚንግ እና ካሜራ",
  "portfolio-modeling": "ፖርትፎሊዮ እና የሞዴሊንግ ቢዝነስ",
  "bodybuilding-beginners": "ቦዲ ቢውልዲንግ ለጀማሪዎች",
  "muscle-building-pro": "ጡንቻ ግንባታ ፕሮ",
  "women-strength": "ሴቶች — ጥንካሬ እና ቅርጽ",
};

export default function CheckoutForm({ courseKey }: { courseKey: string }) {
  const router = useRouter();
  const [course, setCourse] = useState<Course | null>(null);
  const [settings, setSettings] = useState<PaymentSettings | null>(null);
  const [method, setMethod] = useState<"telebirr" | "bank_transfer">("telebirr");
  const [reference, setReference] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    const run = async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace(`/login?next=${encodeURIComponent(`/checkout?course=${courseKey}`)}`); return; }
      setEmail(user.email ?? "");
      const mappedTitle = TITLES[courseKey] ?? courseKey;
      const uuidLike = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(courseKey);
      const [{ data: byId }, { data: byTitle }, { data: s }] = await Promise.all([
        uuidLike ? supabase.from("courses").select("id,title,description,price_etb").eq("id", courseKey).eq("is_published", true).maybeSingle() : Promise.resolve({ data: null }),
        supabase.from("courses").select("id,title,description,price_etb").eq("title", mappedTitle).eq("is_published", true).maybeSingle(),
        supabase.from("payment_settings").select("telebirr_number,bank_name,bank_account_name,bank_account_number").eq("id", true).maybeSingle(),
      ]);
      const c = byId ?? byTitle;
      if (c) setCourse(c as Course);
      else setError("የተመረጠው ስልጠና አልተገኘም። ወደ ዋናው ገጽ ተመልሰው እንደገና ይምረጡ።");
      if (s) setSettings(s as PaymentSettings);
    };
    run().catch((e) => setError(e instanceof Error ? e.message : "መረጃውን መጫን አልተቻለም።"));
  }, [courseKey, router]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(""); setMessage("");
    if (!course || !receipt || !reference.trim()) { setError("እባክዎ የክፍያ ማጣቀሻ እና ደረሰኝ ያስገቡ።"); return; }
    if (method === "telebirr" && !settings?.telebirr_number) { setError("የTelebirr ቁጥር በAdmin ገና አልተዘጋጀም። እባክዎ Admin እንዲያዘጋጅ ይጠብቁ።"); return; }
    if (method === "bank_transfer" && (!settings?.bank_name || !settings?.bank_account_name || !settings?.bank_account_number)) { setError("የባንክ ሂሳብ መረጃ በAdmin ገና አልተዘጋጀም።"); return; }
    if (!["image/jpeg", "image/png", "application/pdf"].includes(receipt.type) || receipt.size > 5 * 1024 * 1024) {
      setError("ደረሰኙ JPG፣ PNG ወይም PDF እና ከ5MB ያነሰ መሆን አለበት።"); return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("እባክዎ እንደገና ይግቡ።");
      let { data: enrollment, error: readError } = await supabase
        .from("course_enrollments").select("id,status")
        .eq("student_id", user.id).eq("course_id", course.id).maybeSingle();
      if (readError) throw readError;
      if (enrollment?.status === "active") throw new Error("ይህን ስልጠና አስቀድመው አግኝተዋል።");
      if (enrollment?.status === "pending_review") throw new Error("የዚህ ስልጠና ክፍያ በAdmin እየተጣራ ነው።");
      if (!enrollment) {
        const { data, error: insertError } = await supabase.from("course_enrollments")
          .insert({ student_id: user.id, course_id: course.id, status: "awaiting_payment" })
          .select("id,status").single();
        if (insertError) throw insertError;
        enrollment = data;
      }
      const safeName = receipt.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-90);
      const path = `${user.id}/${crypto.randomUUID()}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from("payment-receipts").upload(path, receipt, {
        contentType: receipt.type, upsert: false,
      });
      if (uploadError) throw uploadError;
      const { error: paymentError } = await supabase.from("course_payments").insert({
        student_id: user.id, course_id: course.id, enrollment_id: enrollment.id,
        payment_method: method, amount_etb: course.price_etb,
        transaction_reference: reference.trim(), receipt_path: path, status: "pending",
      });
      if (paymentError) throw paymentError;
      const { error: enrollmentError } = await supabase.rpc("submit_dagi_course_enrollment_for_review", {
        p_enrollment_id: enrollment.id,
      });
      if (enrollmentError) throw enrollmentError;
      setMessage("የክፍያ ማስረጃዎ ተልኳል። Admin እስኪያረጋግጥ ይጠብቁ።");
      setReference(""); setReceipt(null);
      const receiptInput = document.getElementById("receipt") as HTMLInputElement | null;
      if (receiptInput) receiptInput.value = "";
    } catch (e) {
      setError(e instanceof Error ? e.message : "የክፍያ ማስረጃውን መላክ አልተቻለም።");
    } finally { setBusy(false); }
  }

  return <main className="container" style={{ maxWidth: 760 }}>
    <header className="topbar" style={{ padding: "18px 0" }}>
      <div><div className="brand">DAG<span>I</span></div><div className="small">SECURE CHECKOUT</div></div>
      <Link className="text-link" href="/dashboard">ወደ Dashboard ተመለስ</Link>
    </header>
    <h1 style={{ marginTop: 28 }}>የስልጠና ክፍያ</h1>
    {!course && !error && <p>የስልጠና መረጃ በመጫን ላይ...</p>}
    {error && <div className="message" role="alert">{error}</div>}
    {message && <div className="message" role="status">{message}</div>}
    {course && <section className="card" style={{ marginTop: 20 }}>
      <span className="status">SELECTED TRAINING</span>
      <h2>{course.title}</h2><p>{course.description}</p>
      <h2>{new Intl.NumberFormat("en-US").format(course.price_etb)} ብር</h2>
      <p>የተማሪ ኢሜይል፦ {email}</p>
      <h3>የክፍያ መመሪያ</h3>
      <div className="field">
        <label>የክፍያ ዘዴ</label>
        <select value={method} onChange={e => setMethod(e.target.value as "telebirr" | "bank_transfer")}
          style={{ width:"100%",padding:12,background:"#0b0b10",color:"#fff",border:"1px solid #454554",borderRadius:8 }}>
          <option value="telebirr">Telebirr</option><option value="bank_transfer">Bank Transfer</option>
        </select>
      </div>
      {method === "telebirr" ? <p>Telebirr ቁጥር፦ <strong>{settings?.telebirr_number || "የክፍያ ቁጥር በAdmin ገና አልተሞላም።"}</strong></p>
        : <div><p>ባንክ፦ <strong>{settings?.bank_name || "በAdmin ይሞላል"}</strong></p>
          <p>የሂሳብ ባለቤት፦ <strong>{settings?.bank_account_name || "በAdmin ይሞላል"}</strong></p>
          <p>የሂሳብ ቁጥር፦ <strong>{settings?.bank_account_number || "በAdmin ይሞላል"}</strong></p></div>}
      <p>ከላይ በተመረጠው ዘዴ ክፍያ ከፈጸሙ በኋላ የTransaction Reference እና ደረሰኝ ያስገቡ።</p>
      <form onSubmit={submit}>
        <div className="field"><label>Transaction Reference</label>
          <input required minLength={3} maxLength={120} value={reference} onChange={e=>setReference(e.target.value)} />
        </div>
        <div className="field"><label>የክፍያ ደረሰኝ (JPG / PNG / PDF፣ ከ5MB በታች)</label>
          <input id="receipt" type="file" required accept="image/jpeg,image/png,application/pdf" onChange={e=>setReceipt(e.target.files?.[0] ?? null)} />
        </div>
        <button className="btn full" disabled={busy}>{busy ? "በመላክ ላይ..." : "የክፍያ ማስረጃ ላክ"}</button>
      </form>
    </section>}
  </main>;
}
