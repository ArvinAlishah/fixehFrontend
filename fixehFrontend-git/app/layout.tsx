import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AppShell } from "@/components/shell/app-shell";
import { ToastProvider } from "@/components/toast/toast-provider";
import { getSessionRole, isSignedIn } from "@/lib/session";
import "./tokens.css";
import "./globals.css";
import "./editorial.css";
import "./reference-ui.css";
import "@/components/ui/jalali-date-picker.css";
import "./reference-match.css";
import "./motion.css";
import "@/components/home/fixeh-home.css";

// فونت وزیرمتن به‌صورت محلی بارگذاری می‌شود (بدون وابستگی به Google Fonts؛ در شبکه‌های محدود هم کار می‌کند).
const vazirmatn = localFont({
  src: "./fonts/Vazirmatn.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-vazirmatn",
});

// تم تیره (اُبدیان) پیش‌فرض است؛ کاربر می‌تواند به روشن سوئیچ کند و انتخابش ذخیره می‌شود.
const themeScript = `(function(){try{var t=localStorage.getItem("fixeh-theme")||localStorage.getItem("theme");var isDark=t!=="light";var d=document.documentElement;d.setAttribute("data-theme",isDark?"dark":"light");if(isDark){d.classList.add("dark");d.style.colorScheme="dark";}else{d.classList.remove("dark");d.style.colorScheme="light";var add=function(){if(document.body)document.body.classList.add("light-theme");};if(document.body)add();else document.addEventListener("DOMContentLoaded",add);}var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",isDark?"#0B0C0E":"#F3F4F6");}catch(e){}})();`;

export const metadata: Metadata = {
  title: {
    default: "فیکسه | رزرو آنلاین زمین پدل و تنیس",
    template: "%s | فیکسه",
  },
  description: "رزرو آنلاین زمین پدل و تنیس، پیدا کردن باشگاه‌ها، بازی‌های آزاد و رزرو آنی در فیکسه.",
  applicationName: "فیکسه",
};

export const viewport: Viewport = {
  themeColor: "#0B0C0E",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [signedIn, currentRole] = await Promise.all([isSignedIn(), getSessionRole()]);

  return (
    <html lang="fa-IR" dir="rtl" className={vazirmatn.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body suppressHydrationWarning>
        <a href="#main" className="skip-link">
          رفتن به محتوای اصلی
        </a>
        <ToastProvider>
          <AppShell isSignedIn={signedIn} currentRole={currentRole}>{children}</AppShell>
        </ToastProvider>
      </body>
    </html>
  );
}
