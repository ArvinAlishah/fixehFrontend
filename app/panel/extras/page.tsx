import { ExtrasManager } from "@/components/panel/extras-manager";

export default function PanelExtrasPage() {
  return (
    <div className="stack">
      <header className="page-header">
        <h1 className="h3">خدمات جانبی</h1>
        <p className="muted">خدماتی که همراه رزرو ارائه می‌دهید؛ راکت، توپ، مربی خصوصی و… با قیمت باشگاه.</p>
      </header>
      <ExtrasManager />
    </div>
  );
}
