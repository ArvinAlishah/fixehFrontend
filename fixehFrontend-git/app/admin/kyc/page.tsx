"use client";

import { ActionList } from "@/components/action-list";

type Kyc = { id: number; fullName: string; nationalCode: string; iban: string };

export default function AdminKycPage() {
  return <ActionList<Kyc> title="احراز هویت" url="admin/kyc" toRow={(k) => ({
    id: k.id, text: `${k.fullName} — کد ملی ${k.nationalCode} — شبا ${k.iban}`,
    actions: [{ label: "تأیید", path: `admin/kyc/${k.id}/approve` }, { label: "رد", path: `admin/kyc/${k.id}/reject`, askReason: true }],
  })} />;
}
