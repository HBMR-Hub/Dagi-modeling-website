import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(_request: Request, { params }: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { data: payment, error } = await supabase.from("course_payments")
    .select("receipt_path").eq("id", paymentId).single();
  if (error || !payment) return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
  const { data: signed, error: signError } = await supabase.storage.from("payment-receipts")
    .createSignedUrl(payment.receipt_path, 60);
  if (signError || !signed) return NextResponse.json({ error: "Could not open receipt" }, { status: 500 });
  return NextResponse.redirect(signed.signedUrl);
}
