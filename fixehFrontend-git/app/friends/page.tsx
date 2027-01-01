import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FriendsView } from "@/components/friends/friends-view";
import { isSignedIn } from "@/lib/session";

export const metadata: Metadata = { title: "دوستان من" };

export default async function FriendsPage() {
  if (!(await isSignedIn())) redirect("/login?next=/friends");

  return (
    <div className="container stack-xl">
      <header className="page-header">
        <h1>دوستان من</h1>
        <p className="muted">دوستان، درخواست‌های دریافتی و ارسالی شما.</p>
      </header>
      <FriendsView />
    </div>
  );
}
