"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
export async function enrollInCourse(courseId:string){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user) redirect("/login");
 const {error}=await supabase.from("course_enrollments").upsert(
  {student_id:user.id,course_id:courseId,status:"awaiting_payment"},
  {onConflict:"student_id,course_id",ignoreDuplicates:true}
 );
 if(error) throw new Error(error.message);
 revalidatePath("/dashboard");
}
export async function signOut(){
 const supabase=await createClient();
 await supabase.auth.signOut();
 redirect("/login");
}
