// ساخت WebP خیلی کوچک (بدون وابستگی خارجی) برای عکس‌های نمونه‌ی سرور ماک.
//
// چرا WebP واقعی؟ مسیر «app/uploads/[folder]/[file]» در فرانت با Content-Type: image/webp
// و هدر nosniff سرو می‌کند؛ پس بایت‌های SVG نمایش داده نمی‌شوند. این تولیدکننده یک
// فایل VP8L (بی‌اتلاف) تک‌پیکسلی با رنگ دلخواه می‌سازد که مرورگر آن را به‌درستی رندر
// و با object-fit بزرگ می‌کند.
//
// ساختار بیت‌استریم VP8L:
//   بایت 0x2F (امضا) + ۱۴بیت عرض-۱ + ۱۴بیت ارتفاع-۱ + ۱بیت آلفا + ۳بیت نسخه
//   سپس: ۱بیت بدون تبدیل، ۱بیت بدون کش رنگ، ۱بیت بدون متا-هافمن،
//   پنج جدول هافمن «ساده» تک‌نمادی (هر کدام ۱۱ بیت)، و چون هر جدول فقط یک نماد دارد
//   داده‌ی پیکسل صفر بیت مصرف می‌کند.

class BitWriter {
  constructor() {
    this.bytes = [];
    this.cur = 0; // بایت در حال ساخت
    this.n = 0; // تعداد بیت‌های پرشده
  }

  /** نوشتن count بیت از value (ابتدا کم‌ارزش‌ترین بیت) */
  write(value, count) {
    for (let i = 0; i < count; i++) {
      const bit = (value >>> i) & 1;
      this.cur |= bit << this.n;
      this.n++;
      if (this.n === 8) {
        this.bytes.push(this.cur);
        this.cur = 0;
        this.n = 0;
      }
    }
  }

  /** بایت‌های نهایی؛ بیت‌های باقی‌مانده با صفر پر می‌شوند */
  finish() {
    if (this.n > 0) {
      this.bytes.push(this.cur);
      this.cur = 0;
      this.n = 0;
    }
    return this.bytes;
  }
}

function u32le(value) {
  return [value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff];
}

/**
 * ساخت WebP تک‌پیکسلی با رنگ RGB داده‌شده.
 * @param {number} r 0-255
 * @param {number} g 0-255
 * @param {number} b 0-255
 * @returns {Buffer}
 */
export function solidWebp(r, g, b) {
  r &= 0xff;
  g &= 0xff;
  b &= 0xff;

  // همه‌ی بیت‌ها باید در یک جریان پیوسته نوشته شوند (ترتیب: تگ فریم، تبدیل، کش رنگ،
  // متا-هافمن، جدول‌های هافمن) — نکته‌ی مهم: نباید بین بخش‌ها بایت‌خورد کرد.
  const bits = new BitWriter();
  bits.write(0, 14); // عرض - 1 = 0 (یک پیکسل)
  bits.write(0, 14); // ارتفاع - 1 = 0
  bits.write(1, 1); // آلفا استفاده شده
  bits.write(0, 3); // نسخه = 0
  bits.write(0, 1); // بدون تبدیل
  bits.write(0, 1); // بدون کش رنگ
  bits.write(0, 1); // بدون متا-هافمن

  // ۵ جدول هافمن (سبز، قرمز، آبی، آلفا، فاصله) به‌صورت «کد ساده» تک‌نمادی:
  //   1 بیت = کد ساده، 1 بیت = فقط یک نماد، 1 بیت = نماد ۸ بیتی، سپس ۸ بیت نماد
  const symbols = [g, r, b, 255, 0]; // آلفا کامل؛ جدول فاصله بلااستفاده
  for (const symbol of symbols) {
    bits.write(1, 1); // simple_code = 1
    bits.write(0, 1); // num_symbols - 1 = 0
    bits.write(1, 1); // first_symbol_len_code = 1 (نماد ۸ بیتی)
    bits.write(symbol, 8);
  }

  // داده‌ی پیکسل: هر الفبا فقط یک نماد دارد، پس صفر بیت خوانده می‌شود
  const payload = Buffer.concat([Buffer.from([0x2f]), Buffer.from(bits.finish())]);

  // ساختار RIFF: «RIFF» + اندازه + «WEBP» + چانک «VP8L»
  const padded = payload.length % 2 === 1 ? padded0(payload) : payload;
  const riffSize = 4 + 8 + padded.length;
  return Buffer.concat([
    Buffer.from("RIFF", "ascii"),
    Buffer.from(u32le(riffSize)),
    Buffer.from("WEBP", "ascii"),
    Buffer.from("VP8L", "ascii"),
    Buffer.from(u32le(payload.length)),
    padded,
  ]);
}

function padded0(buf) {
  return Buffer.concat([buf, Buffer.from([0])]);
}

// چند رنگ ثابت برای عکس‌های نمونه (پالت سبز پدل + رنگ‌های مکمل)
export const PALETTE = {
  clubCover: solidWebp(0x1b, 0x5e, 0x20),
  clubCoverAlt: solidWebp(0x2e, 0x7d, 0x32),
  court: solidWebp(0x1f, 0x6f, 0x50),
  courtAlt: solidWebp(0x0f, 0x4c, 0x3a),
  slide: solidWebp(0x14, 0x6b, 0x3d),
  slideAlt: solidWebp(0x2f, 0x8f, 0x5f),
  avatar: solidWebp(0x9c, 0x6b, 0x2f),
  avatarAlt: solidWebp(0x8e, 0x45, 0x85),
  product: solidWebp(0x37, 0x47, 0x1f),
  productAlt: solidWebp(0x5d, 0x40, 0x37),
  listing: solidWebp(0x4e, 0x34, 0x2e),
  listingAlt: solidWebp(0x3e, 0x4e, 0x2e),
  banner: solidWebp(0x0d, 0x3b, 0x2e),
};

/** تولید رنگ از روی رشته (deterministic) برای آواتارها و عکس‌های متنوع */
export function colorFromString(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) & 0xffffff;
  }
  return solidWebp(
    0x20 + (hash & 0x3f),
    0x40 + ((hash >>> 6) & 0x5f),
    0x20 + ((hash >>> 12) & 0x3f),
  );
}
