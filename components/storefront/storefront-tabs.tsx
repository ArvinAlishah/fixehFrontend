const SECTION_TABS = [
  { id: "courts", label: "زمین‌ها" },
  { id: "store", label: "فروشگاه" },
  { id: "tournaments", label: "تورنمنت‌ها" },
  { id: "open-matches", label: "بازی‌های باز" },
  { id: "gallery", label: "گالری" },
  { id: "reviews", label: "نظرات" },
  { id: "about", label: "درباره" },
] as const;

export function StorefrontTabs() {
  return (
    <nav className="sf-tabs" aria-label="بخش‌های باشگاه">
      <ul className="container sf-tabs-list">
        {SECTION_TABS.map((tab) => (
          <li key={tab.id}>
            <a className="sf-tab" href={`#${tab.id}`}>
              {tab.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
