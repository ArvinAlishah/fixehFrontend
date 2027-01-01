"use client";

import { useState } from "react";
import { ClubModeration } from "@/components/admin/club-moderation";
import { ListingReviewQueue } from "@/components/admin/listing-review-queue";
import { OwnerApplications } from "@/components/admin/owner-applications";

const ADMIN_TABS = [
  { id: "owners", label: "درخواست‌های اجاره‌دهی" },
  { id: "clubs", label: "تأیید باشگاه‌ها" },
  { id: "listings", label: "صف بررسی آگهی‌ها" },
] as const;

type AdminTabId = (typeof ADMIN_TABS)[number]["id"];

export function AdminConsole() {
  const [activeTab, setActiveTab] = useState<AdminTabId>("owners");

  return (
    <div className="admin-page">
      <div className="admin-tabs" role="tablist" aria-label="بخش‌های مدیریت">
        {ADMIN_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`admin-tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls="admin-tabpanel"
            className="admin-tab"
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="admin-tabpanel" aria-labelledby={`admin-tab-${activeTab}`}>
        {activeTab === "owners" ? <OwnerApplications /> : null}
        {activeTab === "clubs" ? <ClubModeration /> : null}
        {activeTab === "listings" ? <ListingReviewQueue /> : null}
      </div>
    </div>
  );
}
