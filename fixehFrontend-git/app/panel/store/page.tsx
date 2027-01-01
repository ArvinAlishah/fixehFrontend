import { StoreManager } from "@/components/panel/store-manager";

export default function PanelStorePage() {
  return (
    <div className="stack">
      <header className="page-header">
        <h1 className="h3">فروشگاه</h1>
        <p className="muted">محصولات فروشگاه باشگاه را ثبت و مدیریت کنید؛ قیمت، موجودی و عکس هر محصول.</p>
      </header>
      <StoreManager />
    </div>
  );
}
