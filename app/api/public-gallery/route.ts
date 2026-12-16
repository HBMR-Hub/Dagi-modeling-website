import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("dagi_gallery")
    .select("id,title,image_path,sort_order")
    .eq("is_published", true).order("sort_order").order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: "Gallery unavailable" }, { status: 500 });
  const photos = await Promise.all((data ?? []).map(async row => {
    const { data: signed } = await supabase.storage.from("dagi-gallery").createSignedUrl(row.image_path, 60 * 60);
    return { id: row.id, title: row.title, image_url: signed?.signedUrl ?? null };
  }));
  return NextResponse.json({ photos: photos.filter(x => x.image_url) }, { headers: { "Cache-Control": "no-store" } });
}
