import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AppShell } from "@/components/shell/app-shell";
import { ToastProvider } from "@/components/toast/toast-provider";
import { isSignedIn } from "@/lib/session";
import "./tokens.css";
import "./globals.css";

// فونت وزیرمتن به‌صورت محلی بارگذاری می‌شود (بدون وابستگی به Google Fonts؛ در شبکه‌های محدود هم کار می‌کند).
const vazirmatn = localFont({
  src: "./fonts/Vazirmatn.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-vazirmatn",
});

// Night Court Precision is dark-first: dark unless the visitor explicitly chose light.
const themeScript = `(function(){try{var t=localStorage.getItem("theme");var isDark=t!=="light";if(isDark){document.documentElement.classList.add("dark");document.documentElement.style.colorScheme="dark";}else{document.documentElement.style.colorScheme="light";document.addEventListener("DOMContentLoaded",function(){if(document.body)document.body.classList.add("light-theme");});}}catch(e){}})();`;

export const metadata: Metadata = {
  title: {
    default: "فیکسه | وب‌اپلیکیشن رزرو هوشمند زمین‌های پدل",
    template: "%s | فیکسه",
  },
  description: "باشگاه‌ها و زمین‌های پدل را پیدا کنید، ساعت خالی را ببینید و در چند کلیک رزرو و پرداخت کنید.",
  applicationName: "فیکسه",
};

export const viewport: Viewport = {
  themeColor: "#070B12",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const signedIn = await isSignedIn();

  return (
    <html lang="fa" dir="rtl" className={vazirmatn.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#main" className="skip-link">
          رفتن به محتوای اصلی
        </a>
        <ToastProvider>
          <AppShell isSignedIn={signedIn}>{children}</AppShell>
        </ToastProvider>
      </body>
    </html>
  );
}
