import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WalletOverview } from "@/components/wallet/wallet-overview";
import { isSignedIn } from "@/lib/session";

export const metadata: Metadata = {
  title: "کیف پول",
  description: "موجودی، شارژ، درخواست برداشت و تاریخچه تراکنش‌های کیف پول.",
  robots: { index: false },
};

export default async function WalletPage() {
  if (!(await isSignedIn())) redirect("/login?next=/wallet");

  return (
    <div className="wallet-page">
      <WalletOverview />
    </div>
  );
}
