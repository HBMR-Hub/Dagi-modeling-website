import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
export const dynamic="force-dynamic";
export async function GET(){
 const supabase=await createClient();
 const [{data:content},{data:feedback},{data:credentials},{data:sessions}]=await Promise.all([
  supabase.from("site_content").select("content_key,content_value"),
  supabase.from("student_feedback").select("id,rating,body,created_at,profiles(full_name)").eq("is_published",true).order("created_at",{ascending:false}).limit(12),
  supabase.from("coach_credentials").select("id,title,issuer,file_path").order("created_at",{ascending:false}),
  supabase.from("live_sessions").select("id,title,track,starts_at,capacity,price_etb").eq("is_published",true).order("starts_at")
 ]);
 const signed=await Promise.all((credentials??[]).map(async (c:any)=>{
  const {data}=await supabase.storage.from("dagi-coach-credentials").createSignedUrl(c.file_path,3600);
  return {id:c.id,title:c.title,issuer:c.issuer,url:data?.signedUrl??null};
 }));
 return NextResponse.json({
  content:Object.fromEntries((content??[]).map((x:any)=>[x.content_key,x.content_value])),
  feedback:feedback??[],credentials:signed,sessions:sessions??[]
 },{headers:{"Cache-Control":"no-store"}});
}
