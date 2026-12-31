import "@/components/club/club-booth.css";

export default function ClubLoading() {
  return (
    <div className="container" role="status" aria-label="در حال بارگذاری باشگاه" style={{ display: "grid", gap: 14 }}>
      {[310, 62, 150, 150].map((height, index) => (
        <div key={index} className="fcb-skeleton" style={{ height }} />
      ))}
    </div>
  );
}
