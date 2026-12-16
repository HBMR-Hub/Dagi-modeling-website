"use client";

import { useEffect, useState } from "react";

const items = [
  ["reports", "የክፍያ ሪፖርት"],
  ["payment-settings", "የክፍያ መረጃዎች"],
  ["payments", "የክፍያ ማረጋገጫ"],
  ["applications", "የስልጠና ማመልከቻ"],
  ["courses", "ስልጠናዎች ማኔጅመንት"],
  ["feedback", "የተማሪ አስተያየቶች"],
  ["live-create", "Live ስልጠና ፍጠር"],
  ["live-codes", "Live መግቢያ ኮዶች"],
  ["live-bookings", "Live ቦታ ጥያቄዎች"],
  ["live-payments", "Live ክፍያዎች"],
  ["progress", "የተማሪ እድገት"],
  ["messages", "የተማሪ መልእክቶች"],
  ["about", "ስለ ዳጊ መረጃ"],
  ["gallery", "የHome ጋለሪ"],
  ["credentials", "ሰርተፊኬቶች"],
] as const;

export default function AdminNavigation() {
  const [active, setActive] = useState<string>("reports");
  useEffect(() => {
    document.querySelectorAll<HTMLElement>("[data-admin-panel]").forEach((panel) => {
      panel.hidden = panel.dataset.adminPanel !== active;
    });
  }, [active]);
  return <aside className="admin-sidebar" aria-label="የAdmin ክፍሎች">
    <strong>ADMIN MENU</strong>
    {items.map(([id, label]) => <button key={id} type="button" className={active === id ? "active" : ""} aria-current={active === id ? "page" : undefined} onClick={() => setActive(id)}>{label}</button>)}
  </aside>;
}
