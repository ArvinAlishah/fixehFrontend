import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CoachDetailView } from "@/components/coaches/coach-detail-view";

export const metadata: Metadata = { title: "پروفایل مربی" };

export default async function CoachPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  return <div className="container stack-xl"><CoachDetailView id={id} /></div>;
}
