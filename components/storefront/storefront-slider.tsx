import { ImageSlider } from "@/components/ui/image-slider";
import { resolveMediaUrl } from "@/lib/format";
import type { ClubImage } from "@/lib/types";

// اسلایدر عکس‌های باشگاه؛ زیر بنر نمایش داده می‌شود (فقط وقتی بیش از یک عکس باشد)
export function StorefrontSlider({ images, clubName }: { images: ClubImage[]; clubName: string }) {
  const slides = [...images]
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((image, index) => ({ src: resolveMediaUrl(image.imageUrl) ?? "", alt: `${clubName} - تصویر ${index + 1}` }))
    .filter((slide) => slide.src);

  if (slides.length < 2) return null;
  return (
    <div className="container sf-slider">
      <ImageSlider images={slides} label={`عکس‌های ${clubName}`} />
    </div>
  );
}
