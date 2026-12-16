"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") redirect("/dashboard");
  return supabase;
}

export async function reviewPayment(formData: FormData) {
  const supabase = await requireAdmin();
  const id = String(formData.get("payment_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("admin_note") ?? "").slice(0, 500);
  if (!id || !["approved", "rejected"].includes(decision)) throw new Error("Invalid review request.");
  const { error } = await supabase.rpc("review_dagi_payment", {
    p_payment_id: id, p_decision: decision, p_admin_note: note,
  });
  if (error) throw error;
  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

export async function reviewApplication(formData: FormData) {
  const supabase = await requireAdmin();
  const id = String(formData.get("application_id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !["reviewed", "accepted", "rejected"].includes(status)) throw new Error("Invalid application review.");
  const { error } = await supabase.from("training_applications").update({ status }).eq("id", id);
  if (error) throw error;
  revalidatePath("/admin");
}
 
export async function updatePaymentSettings(formData: FormData) {
  const supabase = await requireAdmin();
  const values = {
    telebirr_number: String(formData.get("telebirr_number") ?? "").trim().slice(0, 40),
    bank_name: String(formData.get("bank_name") ?? "").trim().slice(0, 100),
    bank_account_name: String(formData.get("bank_account_name") ?? "").trim().slice(0, 120),
    bank_account_number: String(formData.get("bank_account_number") ?? "").trim().slice(0, 60),
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from("payment_settings").upsert({ id: true, ...values });
  if (error) throw error;
  revalidatePath("/admin");
}
