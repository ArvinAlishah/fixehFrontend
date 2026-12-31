"use client";

import { ActionList } from "@/components/action-list";

type Revision = { id: number; currentTitle: string; changesJson: string };

function summary(json: string) {
  try {
    const c = JSON.parse(json);
    return `عنوان: ${c.Title ?? c.title} | قیمت: ${c.Price ?? c.price} | توضیح: ${c.Description ?? c.description ?? "—"} | نشانی: ${c.Address ?? c.address ?? "—"} | تعداد عکس: ${(c.ImageUrls ?? c.imageUrls ?? []).length}`;
  } catch {
    return json;
  }
}

export default function AdminRevisionsPage() {
  return <ActionList<Revision> title="ویرایش‌های آگهی" url="admin/listing-revisions" toRow={(r) => ({
    id: r.id, text: `${r.currentTitle} ← ${summary(r.changesJson)}`,
    actions: [{ label: "تأیید", path: `listings/revisions/${r.id}/approve` }, { label: "رد", path: `listings/revisions/${r.id}/reject`, askReason: true }],
  })} />;
}
