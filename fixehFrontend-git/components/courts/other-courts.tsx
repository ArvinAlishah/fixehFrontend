"use client";

import Link from "next/link";
import { useRef } from "react";

export type OtherCourt = { id: number; name: string; price: string; image: string | null; status: string };

export function OtherCourts({ courts }: { courts: OtherCourt[] }) {
  const track = useRef<HTMLUListElement>(null);
  const many = courts.length > 3;
  // در راست‌به‌چپ، حرکت به «بعدی» یعنی اسکرول به سمت چپ.
  const move = (direction: 1 | -1) =>
    track.current?.scrollBy({ left: -direction * track.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section className="fxc-section fxc-others" aria-labelledby="fxc-others-title">
      <div className="fxc-others-head">
        <h2 id="fxc-others-title" className="fxc-section-title">زمین‌های دیگر این باشگاه</h2>
        {many ? (
          <div className="fxc-others-nav">
            <button type="button" onClick={() => move(-1)}>قبلی</button>
            <button type="button" onClick={() => move(1)}>بعدی</button>
          </div>
        ) : null}
      </div>
      <ul ref={track} className={`fxc-others-track${courts.length === 1 ? " is-single" : ""}${many ? " is-many" : ""}`}>
        {courts.map((court) => (
          <li key={court.id}>
            <Link href={`/courts/${court.id}`}>
              {court.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={court.image} alt="" loading="lazy" />
              ) : (
                <span className="fxc-others-placeholder" aria-hidden="true">{court.name.charAt(0)}</span>
              )}
              <strong>{court.name}</strong>
              <span>{court.price} / ساعت</span>
              {court.status ? <span>{court.status}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
