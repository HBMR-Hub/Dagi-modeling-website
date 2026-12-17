
"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type Course = {
  id: string; title: string; description: string | null; category: "modeling" | "bodybuilding";
  price_etb: number; is_published: boolean; sort_order: number; pdf_path: string | null; thumbnail_path: string | null; preview_video_path: string | null; is_archived: boolean;
};

type Lesson = {
  id: string; course_id: string; title: string; description: string | null; price_etb: number; pdf_path: string | null; video_path: string | null;
  is_published: boolean; is_archived: boolean; sort_order: number; thumbnail_path: string | null;
};

type AssetKind = "preview" | "video";

const field: React.CSSProperties = { width: "100%", padding: 11, background: "#0b0b10", color: "#fff", border: "1px solid #454554", borderRadius: 8, marginTop: 6 };
const gold: React.CSSProperties = { border: 0, borderRadius: 8, background: "var(--gold)", color: "#0b0b10", padding: "10px 14px", fontWeight: 800, cursor: "pointer" };
const quiet: React.CSSProperties = { ...gold, background: "#30303b", color: "#fff" };
const danger: React.CSSProperties = { ...gold, background: "#713b3b", color: "#fff" };

type CourseForm = {
  title: string;
  description: string;
  category: Course["category"];
  price_etb: string;
  sort_order: string;
};

const emptyCourse: CourseForm = {
  title: "",
  description: "",
  category: "modeling",
  price_etb: "0",
  sort_order: "0",
};

const emptyLesson = { title: "", description: "", sort_order: "0" };

export default function CourseManager() {
  const [db] = useState(() => createClient());
  const [courses, setCourses] = useState<Course[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [courseForm, setCourseForm] = useState<CourseForm>(emptyCourse);
  const [lessonForm, setLessonForm] = useState(emptyLesson);
  const [editingCourse, setEditingCourse] = useState<string | null>(null);
  const [editingLesson, setEditingLesson] = useState<string | null>(null);
  const [coursePreview, setCoursePreview] = useState<File | null>(null);
  const [courseThumbnail, setCourseThumbnail] = useState<File | null>(null);
  const [lessonPdf, setLessonPdf] = useState<File | null>(null);
  const [lessonVideo, setLessonVideo] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function refresh() {
    const [{ data: courseRows, error: courseError }, { data: lessonRows, error: lessonError }] = await Promise.all([
      db.from("courses").select("id,title,description,category,price_etb,is_published,is_archived,sort_order,pdf_path,thumbnail_path,preview_video_path").order("sort_order").order("created_at"),
      db.from("course_lessons").select("id,course_id,title,description,price_etb,is_published,is_archived,sort_order,pdf_path,thumbnail_path,video_path").order("sort_order").order("created_at"),
    ]);

    if (courseError) throw courseError;
    if (lessonError) throw lessonError;

    const rows = (courseRows ?? []) as Course[];
    setCourses(rows);
    setLessons((lessonRows ?? []) as Lesson[]);
    setSelectedCourse(current => current && rows.some(c => c.id === current) ? current : (rows[0]?.id ?? ""));
  }

  useEffect(() => {
    refresh().catch(e => setError(e.message));
  }, []);

  const selectedLessons = useMemo(
    () => lessons.filter(l => l.course_id === selectedCourse),
    [lessons, selectedCourse]
  );

  function resetCourse() {
    setEditingCourse(null);
    setCourseForm(emptyCourse);
    setCoursePreview(null);
    setCourseThumbnail(null);
  }

  function resetLesson() {
    setEditingLesson(null);
    setLessonForm(emptyLesson);
    setLessonVideo(null);
    setLessonPdf(null);
  }

  function editCourse(c: Course) {
    setEditingCourse(c.id);
    setCourseForm({
      title: c.title,
      description: c.description ?? "",
      category: c.category,
      price_etb: String(c.price_etb),
      sort_order: String(c.sort_order)
    });
    setCoursePreview(null);
    setCourseThumbnail(null);
    document.getElementById("dagi-course-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function editLesson(l: Lesson) {
    setEditingLesson(l.id);
    setSelectedCourse(l.course_id);
    setLessonForm({
      title: l.title,
      description: l.description ?? "",
      sort_order: String(l.sort_order)
    });
    setLessonVideo(null);
    setLessonPdf(null);
    document.getElementById("dagi-lesson-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function uploadAsset(file: File | null, kind: AssetKind, entity: "course" | "lesson", id: string): Promise<string | null> {
    if (!file) return null;

    if (!["video/mp4", "video/webm", "video/quicktime"].includes(file.type) || file.size > 500 * 1024 * 1024) {
      throw new Error("MP4/WEBM/MOV ቪዲዮ ከ500MB በታች ይምረጡ።");
    }

    const ext = file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "mp4";
    const path = `${entity}/${id}/${kind}-${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await db.storage.from("dagi-course-videos").upload(path, file, {
      contentType: file.type,
      upsert: false
    });

    if (uploadError) throw uploadError;
    return path;
  }

  async function uploadThumbnail(file: File | null, id: string): Promise<string | null> {
    if (!file) return null;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
      throw new Error("JPG/PNG/WEBP ምስል ከ8MB በታች ይምረጡ።");
    }

    const ext = file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "jpg";
    const path = `course/${id}/thumbnail-${crypto.randomUUID()}.${ext}`;

    const { error } = await db.storage.from("dagi-course-thumbnails").upload(path, file, {
      contentType: file.type,
      upsert: false
    });

    if (error) throw error;
    return path;
  }

  async function uploadLessonPdf(file: File | null, id: string): Promise<string | null> {
    if (!file) return null;

    if (file.type !== "application/pdf" || file.size > 30 * 1024 * 1024) {
      throw new Error("PDF ፋይል ከ30MB በታች ይምረጡ።");
    }

    const path = `lesson/${id}/${crypto.randomUUID()}.pdf`;
    const { error } = await db.storage.from("dagi-course-files").upload(path, file, {
      contentType: file.type,
      upsert: false
    });

    if (error) throw error;
    return path;
  }

  async function saveCourse(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    try {
      if (!courseForm.title.trim()) throw new Error("የስልጠናውን ርዕስ ያስገቡ።");

      const values = {
        title: courseForm.title.trim(),
        description: courseForm.description.trim(),
        category: courseForm.category,
        price_etb: Math.max(0, Number(courseForm.price_etb) || 0),
        sort_order: Number(courseForm.sort_order) || 0,
        ...(!editingCourse ? { is_published: false } : {})
      };

      let id = editingCourse;

      if (id) {
        const { error: updateError } = await db.from("courses").update(values).eq("id", id);
        if (updateError) throw updateError;
      } else {
        const { data, error: insertError } = await db.from("courses").insert(values).select("id").single();
        if (insertError) throw insertError;
        id = data.id;
      }

      const previewPath = await uploadAsset(coursePreview, "preview", "course", id!);
      const thumbnailPath = await uploadThumbnail(courseThumbnail, id!);

      const assets: Record<string, string> = {};
      if (previewPath) assets.preview_video_path = previewPath;
      if (thumbnailPath) assets.thumbnail_path = thumbnailPath;

      if (Object.keys(assets).length) {
        const { error: assetError } = await db.from("courses").update(assets).eq("id", id);
        if (assetError) throw assetError;
      }

      setNotice(editingCourse ? "ስልጠናው ተስተካክሏል።" : "አዲስ ስልጠና ተጨምሯል።");
      resetCourse();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "ማስቀመጥ አልተሳካም።");
    } finally {
      setBusy(false);
    }
  }

  async function saveLesson(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    try {
      if (!selectedCourse) throw new Error("መጀመሪያ ስልጠና ይምረጡ።");
      if (!lessonForm.title.trim()) throw new Error("የሌሰኑን ርዕስ ያስገቡ።");

      const values = {
        course_id: selectedCourse,
        title: lessonForm.title.trim(),
        description: lessonForm.description.trim(),
        sort_order: Number(lessonForm.sort_order) || 0
      };

      let id = editingLesson;

      if (id) {
        const { error: updateError } = await db.from("course_lessons").update(values).eq("id", id);
        if (updateError) throw updateError;
      } else {
        const { data, error: insertError } = await db.from("course_lessons").insert(values).select("id").single();
        if (insertError) throw insertError;
        id = data.id;
      }

      const videoPath = await uploadAsset(lessonVideo, "video", "lesson", id!);
      const pdfPath = await uploadLessonPdf(lessonPdf, id!);

      const assets: Record<string, string> = {};
      if (videoPath) assets.video_path = videoPath;
      if (pdfPath) assets.pdf_path = pdfPath;

      if (Object.keys(assets).length) {
        const { error: assetError } = await db.from("course_lessons").update(assets).eq("id", id);
        if (assetError) throw assetError;
      }

      setNotice(editingLesson ? "ሌሰኑ ተስተካክሏል።" : "አዲስ ሌሰን ተጨምሯል።");
      resetLesson();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "ማስቀመጥ አልተሳካም።");
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish(kind: "course" | "lesson", row: Course | Lesson) {
    setError("");
    const table = kind === "course" ? "courses" : "course_lessons";
    const { error: updateError } = await db.from(table).update({ is_published: !row.is_published }).eq("id", row.id);

    if (updateError) {
      setError(updateError.message);
    } else {
      setNotice(row.is_published ? "ከህዝብ እይታ ተደብቋል።" : "ታትሟል።");
      await refresh();
    }
  }

  async function deleteRow(kind: "course" | "lesson", row: Course | Lesson) {
    const label = kind === "course" ? "ስልጠና" : "ሌሰን";

    if (!window.confirm(`ይህን ${label} ከተማሪዎች እይታ ማስወገድ ይፈልጋሉ? የክፍያ ታሪኩ ይጠበቃል።`)) return;

    setError("");
    const table = kind === "course" ? "courses" : "course_lessons";
    const { error: deleteError } = await db.from(table).update({
      is_archived: true,
      is_published: false
    }).eq("id", row.id);

    if (deleteError) {
      setError(deleteError.message);
    } else {
      if (kind === "course") {
        const { error: lessonError } = await db.from("course_lessons").update({
          is_archived: true,
          is_published: false
        }).eq("course_id", row.id);

        if (lessonError) setError(lessonError.message);
      }

      setNotice(`${label} ከተማሪዎች እይታ ተወግዷል፤ የክፍያ ታሪክ ተጠብቋል።`);

      if (editingCourse === row.id) resetCourse();
      if (editingLesson === row.id) resetLesson();

      await refresh();
    }
  }

  async function restoreRow(kind: "course" | "lesson", row: Course | Lesson) {
    const { error: restoreError } = await db.from(kind === "course" ? "courses" : "course_lessons").update({
      is_archived: false,
      is_published: false
    }).eq("id", row.id);

    if (restoreError) {
      setError(restoreError.message);
    } else {
      setNotice("መዝገቡ ተመልሷል፤ ለተማሪዎች እንዲታይ Publish ያድርጉ።");
      await refresh();
    }
  }

  async function openAsset(bucket: string, path: string | null) {
    if (!path) return;

    const { data, error: urlError } = await db.storage.from(bucket).createSignedUrl(path, 60);

    if (urlError) {
      setError(urlError.message);
    } else if (data?.signedUrl) {
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <section className="card" style={{ marginTop: 42, borderColor: "#806b36" }}>
      <div className="row">
        <div>
          <span className="status">ADMIN ONLY</span>
          <h2 style={{ margin: "10px 0 4px" }}>የስልጠናዎች እና ሌሰኖች ማኔጅመንት</h2>
          <p style={{ marginTop: 0 }}>ስልጠናዎችንና በውስጣቸው ያሉ ሌሰኖችን ከዚህ ያስተዳድሩ።</p>
        </div>
        <button type="button" style={quiet} onClick={() => refresh().catch(e => setError(e.message))}>አድስ ↻</button>
      </div>

      {error && <div className="message" role="alert">{error}</div>}
      {notice && <div className="message" role="status">{notice}</div>}

      <h3 id="dagi-course-form">{editingCourse ? "ስልጠና አስተካክል" : "አዲስ ስልጠና ጨምር"}</h3>

      <form className="card" onSubmit={saveCourse} style={{ background: "#101016" }}>
        <div className="cards" style={{ marginTop: 0 }}>
          <label>የስልጠና ርዕስ
            <input required style={field} value={courseForm.title} onChange={e => setCourseForm({ ...courseForm, title: e.target.value })} />
          </label>

          <label>ዘርፍ
            <select style={field} value={courseForm.category} onChange={e => setCourseForm({ ...courseForm, category: e.target.value as Course["category"] })}>
              <option value="modeling">ሞዴሊንግ</option>
              <option value="bodybuilding">ቦዲ ቢውልዲንግ</option>
            </select>
          </label>

          <label>ዋጋ (ብር)
            <input type="number" min="0" step="1" style={field} value={courseForm.price_etb} onChange={e => setCourseForm({ ...courseForm, price_etb: e.target.value })} />
          </label>

          <label>የማሳያ ቅደም ተከተል
            <input type="number" min="0" style={field} value={courseForm.sort_order} onChange={e => setCourseForm({ ...courseForm, sort_order: e.target.value })} />
          </label>
        </div>

        <label style={{ display: "block", marginTop: 12 }}>
          መግለጫ
          <textarea style={{ ...field, minHeight: 80 }} value={courseForm.description} onChange={e => setCourseForm({ ...courseForm, description: e.target.value })} />
        </label>

        <div className="cards">
          <label>የስልጠና Thumbnail (JPG/PNG/WEBP)
            <input type="file" accept="image/jpeg,image/png,image/webp" style={field} onChange={e => setCourseThumbnail(e.target.files?.[0] ?? null)} />
          </label>

          <label>ነፃ Preview Video (MP4/WEBM/MOV)
            <input type="file" accept="video/mp4,video/webm,video/quicktime" style={field} onChange={e => setCoursePreview(e.target.files?.[0] ?? null)} />
          </label>
        </div>

        <div className="row" style={{ marginTop: 14 }}>
          <button style={gold} disabled={busy}>
            {busy ? "በመቀመጥ ላይ…" : editingCourse ? "ለውጦችን አስቀምጥ" : "ስልጠና ጨምር"}
          </button>
          {editingCourse && <button type="button" style={quiet} onClick={resetCourse}>አቋርጥ</button>}
        </div>
      </form>

      <h3 style={{ marginTop: 28 }}>የተመዘገቡ ስልጠናዎች ({courses.length})</h3>

      <div className="cards">
        {courses.map(c => (
          <article className="card" key={c.id} style={{ borderColor: selectedCourse === c.id ? "var(--gold)" : "var(--line)" }}>
            <div className="row">
              <span className="status">{c.is_archived ? "ARCHIVED" : c.is_published ? "PUBLISHED" : "DRAFT"}</span>
              <strong>{Number(c.price_etb).toLocaleString("en-US")} ብር</strong>
            </div>

            {c.preview_video_path && <button type="button" style={{ ...quiet, marginTop: 10 }} onClick={() => openAsset("dagi-course-videos", c.preview_video_path)}>Preview ቪዲዮ ክፈት</button>}

            <h3 style={{ marginTop: 10 }}>{c.title}</h3>
            <p>{c.description || "መግለጫ የለም"}</p>

            <div className="row">
              <button type="button" style={quiet} onClick={() => { setSelectedCourse(c.id); resetLesson(); }}>ሌሰኖችን አስተዳድር</button>
              <button type="button" style={quiet} onClick={() => editCourse(c)}>ኤዲት</button>
            </div>

            <div className="row" style={{ marginTop: 9 }}>
              {c.is_archived ? (
                <button type="button" style={gold} onClick={() => restoreRow("course", c)}>Restore</button>
              ) : (
                <>
                  <button type="button" style={gold} onClick={() => togglePublish("course", c)}>{c.is_published ? "Unpublish" : "Publish"}</button>
                  <button type="button" style={danger} onClick={() => deleteRow("course", c)}>Delete</button>
                </>
              )}
              {c.pdf_path && <button type="button" style={quiet} onClick={() => openAsset("dagi-course-files", c.pdf_path)}>PDF ክፈት</button>}
            </div>
          </article>
        ))}

        {!courses.length && <p>ገና ስልጠና አልተጨመረም።</p>}
      </div>

      <h3 id="dagi-lesson-form" style={{ marginTop: 36 }}>የሌሰኖች ማኔጅመንት</h3>

      <label>
        ሌሰን የሚገባበት ስልጠና
        <select style={field} value={selectedCourse} onChange={e => { setSelectedCourse(e.target.value); resetLesson(); }}>
          <option value="">ስልጠና ይምረጡ</option>
          {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </label>

      <form className="card" onSubmit={saveLesson} style={{ background: "#101016", marginTop: 14 }}>
        <h3>{editingLesson ? "ሌሰን አስተካክል" : "አዲስ ሌሰን ጨምር"}</h3>

        <div className="cards" style={{ marginTop: 0 }}>
          <label>የሌሰን ርዕስ
            <input required style={field} value={lessonForm.title} onChange={e => setLessonForm({ ...lessonForm, title: e.target.value })} />
          </label>

          <label>የLesson ቅደም ተከተል
            <input type="number" min="0" style={field} value={lessonForm.sort_order} onChange={e => setLessonForm({ ...lessonForm, sort_order: e.target.value })} />
          </label>
        </div>

        <label style={{ display: "block", marginTop: 12 }}>
          መግለጫ
          <textarea style={{ ...field, minHeight: 75 }} value={lessonForm.description} onChange={e => setLessonForm({ ...lessonForm, description: e.target.value })} />
        </label>

        <label style={{ display: "block", marginTop: 12 }}>
          Lesson PDF (ከ30MB በታች)
          <input type="file" accept="application/pdf" style={field} onChange={e => setLessonPdf(e.target.files?.[0] ?? null)} />
        </label>

        <label style={{ display: "block", marginTop: 12 }}>
          የLesson ቪዲዮ (MP4/WEBM/MOV)
          <input type="file" accept="video/mp4,video/webm,video/quicktime" style={field} onChange={e => setLessonVideo(e.target.files?.[0] ?? null)} />
        </label>

        <div className="row" style={{ marginTop: 14 }}>
          <button style={gold} disabled={busy || !selectedCourse}>
            {busy ? "በመቀመጥ ላይ…" : editingLesson ? "ሌሰኑን አስቀምጥ" : "ሌሰን ጨምር"}
          </button>
          {editingLesson && <button type="button" style={quiet} onClick={resetLesson}>አቋርጥ</button>}
        </div>
      </form>

      <h3 style={{ marginTop: 24 }}>
        {courses.find(c => c.id === selectedCourse)?.title ?? "ስልጠና"} — ሌሰኖች ({selectedLessons.length})
      </h3>

      <div className="cards">
        {selectedLessons.map(l => (
          <article className="card" key={l.id}>
            <div className="row">
              <span className="status">{l.is_archived ? "ARCHIVED" : l.is_published ? "PUBLISHED" : "DRAFT"}</span>
            </div>

            <h3>{l.title}</h3>
            <p>{l.description || "መግለጫ የለም"}</p>

            <div className="row">
              <button type="button" style={quiet} onClick={() => editLesson(l)}>ኤዲት</button>
              {l.is_archived ? (
                <button type="button" style={gold} onClick={() => restoreRow("lesson", l)}>Restore</button>
              ) : (
                <>
                  <button type="button" style={gold} onClick={() => togglePublish("lesson", l)}>{l.is_published ? "Unpublish" : "Publish"}</button>
                  <button type="button" style={danger} onClick={() => deleteRow("lesson", l)}>Delete</button>
                </>
              )}
            </div>

            <div className="row" style={{ marginTop: 9 }}>
              {l.pdf_path && <button type="button" style={quiet} onClick={() => openAsset("dagi-course-files", l.pdf_path)}>PDF ክፈት</button>}
              {l.video_path && <button type="button" style={quiet} onClick={() => openAsset("dagi-course-videos", l.video_path)}>ቪዲዮ ክፈት</button>}
            </div>
          </article>
        ))}

        {selectedCourse && !selectedLessons.length && <p>በዚህ ስልጠና ውስጥ ሌሰን አልተጨመረም።</p>}
      </div>

      <p className="small" style={{ marginTop: 18 }}>
        ማስታወሻ፦ የPreview እና Lesson ቪዲዮዎች በprivate storage ይቀመጣሉ።
      </p>
    </section>
  );
}
