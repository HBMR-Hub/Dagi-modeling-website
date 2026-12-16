import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Login required. ማመልከቻ ለመላክ ይግቡ።" }, { status: 401 });

    const body = await request.json();
    const full_name = String(body.full_name ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const track = String(body.track ?? "").trim();
    const message = String(body.message ?? "").trim();
    if (full_name.length < 2 || full_name.length > 120 ||
        phone.length < 7 || phone.length > 30 ||
        track.length < 2 || track.length > 120 || message.length > 2000) {
      return NextResponse.json({ error: "የሞሉትን መረጃ ያረጋግጡ።" }, { status: 400 });
    }

    const { error } = await supabase.from("training_applications").insert({
      user_id: user.id, full_name, phone, track, message,
    });
    if (error) throw error;
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "ማመልከቻውን መላክ አልተቻለም።",
    }, { status: 500 });
  }
}
