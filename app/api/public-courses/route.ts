import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("courses")
    .select("id,title,description,category,price_etb,thumbnail_path,preview_video_path")
    .eq("is_published", true).eq("is_archived", false).order("sort_order");
  if (error) return NextResponse.json({ error: "የስልጠና ዝርዝር መጫን አልተቻለም።" }, { status: 500 });
  const courses = await Promise.all((data ?? []).map(async course => {
    let preview_url: string | null = null;
    let thumbnail_url: string | null = null;
    if (course.thumbnail_path) {
      const { data: thumb } = await supabase.storage.from("dagi-course-thumbnails").createSignedUrl(course.thumbnail_path, 60 * 60);
      thumbnail_url = thumb?.signedUrl ?? null;
    }
    if (course.preview_video_path) {
      const { data: signed } = await supabase.storage.from("dagi-course-videos")
        .createSignedUrl(course.preview_video_path, 60 * 60);
      preview_url = signed?.signedUrl ?? null;
    }
    return { ...course, preview_url, thumbnail_url };
  }));
  return NextResponse.json({ courses }, { headers: { "Cache-Control": "no-store" } });
}
