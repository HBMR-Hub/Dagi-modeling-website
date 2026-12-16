import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./actions";
import DashboardFeatures from "./DashboardFeatures";
export const dynamic="force-dynamic";
type Course={id:string;title:string;description:string|null;price_etb:number;category:string;thumbnail_path?:string|null};
const SLUGS:Record<string,string>={
"ራንዌይ ዎክ እና አቋም":"runway-walk","ፖዚንግ እና ካሜራ":"posing-camera",
"ፖርትፎሊዮ እና የሞዴሊንግ ቢዝነስ":"portfolio-modeling",
"ቦዲ ቢውልዲንግ ለጀማሪዎች":"bodybuilding-beginners","ጡንቻ ግንባታ ፕሮ":"muscle-building-pro",
"ሴቶች — ጥንካሬ እና ቅርጽ":"women-strength"};
export default async function DashboardPage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/login?next=%2Fdashboard%23live");
 const [{data:profile},{data:courses,error:coursesError},{data:enrollments}] = await Promise.all([
  supabase.from("profiles").select("full_name,role").eq("id",user.id).maybeSingle(),
  supabase.from("courses").select("id,title,description,price_etb,category,thumbnail_path").eq("is_published",true).eq("is_archived",false).order("sort_order"),
  supabase.from("course_enrollments").select("course_id,status,created_at").eq("student_id",user.id)
 ]);
 const enrolled=new Map((enrollments??[]).map((e:any)=>[e.course_id,e]));
 const enrolledIds=[...new Set((enrollments??[]).map((e:any)=>e.course_id))];
 const {data:ownedCourses}=enrolledIds.length
  ? await supabase.from("courses").select("id,title,description,price_etb,category,thumbnail_path").in("id",enrolledIds)
  : {data:[]};
 const owned=(ownedCourses??[]) as Course[];
 const activeIds=(enrollments??[]).filter((e:any)=>e.status==="active").map((e:any)=>e.course_id);
 const {data:ownedLessons}=activeIds.length
  ? await supabase.from("course_lessons").select("id,course_id,title,description,sort_order,pdf_path,video_path").in("course_id",activeIds).eq("is_published",true).eq("is_archived",false).order("sort_order")
  : {data:[]};
 const lessonAssets=await Promise.all((ownedLessons??[]).map(async (lesson:any)=>{
  const [video,pdf]=await Promise.all([
   lesson.video_path ? supabase.storage.from("dagi-course-videos").createSignedUrl(lesson.video_path,3600) : Promise.resolve({data:null}),
   lesson.pdf_path ? supabase.storage.from("dagi-course-files").createSignedUrl(lesson.pdf_path,3600) : Promise.resolve({data:null})
  ]);
  return {...lesson,video_url:video.data?.signedUrl??null,pdf_url:pdf.data?.signedUrl??null};
 }));
 const fmt=(n:number)=>new Intl.NumberFormat("en-US").format(n);
 return <><header className="topbar"><div><div className="brand">DAG<span>I</span></div><div className="small">STUDENT DASHBOARD</div></div><form action={signOut}><button className="btn">ውጣ</button></form></header>
 <main className="container"><div className="row"><div><div className="kicker">WELCOME BACK</div><h1>ሰላም፣ {profile?.full_name||user.email}</h1><p>የስልጠናዎን፣ የክፍያዎንና የእድገትዎን ሁኔታ ከዚህ ይከታተሉ።</p></div><div className="row"><Link className="text-link" href="/legacy.html">ወደ ዋናው ድረ-ገጽ ↗</Link></div></div>
 {coursesError&&<div className="message">የስልጠና ዝርዝር ለመጫን አልተቻለም። SQL setup መፈጸሙን ያረጋግጡ።</div>}
 <h2>የሚገኙ ስልጠናዎች</h2><div className="cards">{(courses as Course[]|null)?.map(c=>{const e=enrolled.get(c.id) as any;return <article className="card" key={c.id}>{(c as any).thumbnail_path&&<img src={supabase.storage.from("dagi-course-thumbnails").getPublicUrl((c as any).thumbnail_path).data.publicUrl} alt={c.title} style={{width:"100%",aspectRatio:"16/9",objectFit:"cover",borderRadius:10}}/>}<span className="status">{c.category==="modeling"?"MODELING":"BODY BUILDING"}</span><h3>{c.title}</h3><p>{c.description}</p><div className="row"><strong>{fmt(c.price_etb)} ብር</strong>{e?.status==="active"?<span className="status">ተፈቅዷል</span>:<Link className="btn" href={`/checkout?course=${encodeURIComponent(c.id)}`}>{e?"ክፍያ ቀጥል":"ስልጠናውን ግዛ"}</Link>}</div>{e&&<p>ሁኔታ፦ {e.status==="pending_review"?"ክፍያ እየተጣራ ነው":e.status==="rejected"?"ክፍያ ተመልሷል":"ክፍያ ይጠበቃል"}</p>}</article>})}</div>
 <h2 style={{marginTop:38}}>የእኔ ስልጠናዎች</h2><div className="cards">{owned.map(c=>{const e=enrolled.get(c.id) as any;return <article className="card" key={c.id}>{c.thumbnail_path&&<img src={supabase.storage.from("dagi-course-thumbnails").getPublicUrl(c.thumbnail_path).data.publicUrl} alt={c.title} style={{width:"100%",aspectRatio:"16/9",objectFit:"cover",borderRadius:10}}/>}<h3>{c.title}</h3><span className="status">{e?.status==="active"?"ACTIVE":e?.status==="pending_review"?"PENDING REVIEW":String(e?.status??"").toUpperCase()}</span><p>{e?.status==="active"?"የስልጠናው መዳረሻ ተፈቅዷል።":"የክፍያ ማረጋገጫ እስኪጠናቀቅ ድረስ የተከፈለው ይዘት አይከፈትም።"}</p>{e?.status==="active"&&<div><h4>የስልጠና ሌሰኖች</h4>{lessonAssets.filter((l:any)=>l.course_id===c.id).map((l:any)=><div key={l.id} className="row" style={{borderTop:"1px solid var(--line)",padding:"10px 0"}}><span>{l.title}</span><span className="row">{l.video_url&&<a className="text-link" href={l.video_url} target="_blank" rel="noreferrer">ቪዲዮ ክፈት</a>}{l.pdf_url&&<a className="text-link" href={l.pdf_url} target="_blank" rel="noreferrer">PDF ክፈት</a>}</span></div>)}{!lessonAssets.some((l:any)=>l.course_id===c.id)&&<p>ሌሰኖች ገና አልተለቀቁም።</p>}</div>}</article>})}{!owned.length&&<p>ገና ምንም ስልጠና አልገዙም።</p>}</div>
 <DashboardFeatures/>
 </main></>;
}
