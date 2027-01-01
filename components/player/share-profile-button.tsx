"use client";

import { useState } from "react";
import { Icon } from "@/components/shell/icons";

// اشتراک‌گذاری پیوند پروفایل: Web Share API در صورت وجود، وگرنه کپی در کلیپ‌بورد
export function ShareProfileButton() {
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function share() {
    setFeedback(null);
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ url, title: document.title });
        return; // خود مکالمه‌ی اشتراک‌گذاری بازخورد می‌دهد
      } catch (caught) {
        if (caught instanceof DOMException && caught.name === "AbortError") return;
        // لغو نشد اما اشتراک‌گذاری ممکن نشد؛ به کپی برمی‌گردیم
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setFeedback({ tone: "success", text: "پیوند پروفایل کپی شد." });
    } catch {
      setFeedback({ tone: "error", text: "کپی پیوند ممکن نشد. لطفاً آن را از نوار آدرس مرورگر کپی کنید." });
    }
  }

  return (
    <span className="share-profile">
      <button type="button" className="btn btn-ghost" onClick={share}>
        <Icon name="send" size={17} />
        اشتراک‌گذاری پروفایل
      </button>
      <span role="status" aria-live="polite" className={feedback ? `small ${feedback.tone === "success" ? "muted" : "field-error"}` : undefined}>
        {feedback?.text ?? ""}
      </span>
    </span>
  );
}
