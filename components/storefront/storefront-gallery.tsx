import { formatCount, resolveMediaUrl } from "@/lib/format";
import type { ClubImage } from "@/lib/types";

type StorefrontGalleryProps = { images: ClubImage[]; clubName: string };

export function StorefrontGallery({ images, clubName }: StorefrontGalleryProps) {
  const ordered = [...images].sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <section id="gallery" className="sf-section" aria-labelledby="sf-gallery-title">
      <div className="sf-section-head">
        <h2 id="sf-gallery-title" className="sf-section-title">
          گالری
        </h2>
        <span className="sf-count">{formatCount(ordered.length)} تصویر</span>
      </div>

      {ordered.length === 0 ? (
        <p className="sf-empty">تصویری برای این باشگاه ثبت نشده است.</p>
      ) : (
        <ul className="sf-gallery">
          {ordered.map((image, index) => {
            const src = resolveMediaUrl(image.imageUrl);
            if (!src) return null;
            return (
              <li key={`${image.displayOrder}-${image.imageUrl}`}>
                <img src={src} alt={`${clubName} - تصویر ${formatCount(index + 1)}`} loading="lazy" />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
