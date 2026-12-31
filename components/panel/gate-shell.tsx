import type { ReactNode } from "react";
import Link from "next/link";

type GateShellProps = {
  title: string;
  children: ReactNode;
};

export function GateShell({ title, children }: GateShellProps) {
  return (
    <section className="container narrow panel-gate">
      <div className="panel-gate-head">
        <h1 className="h3">{title}</h1>
        <Link href="/" className="btn btn-ghost">بازگشت به سایت</Link>
      </div>
      {children}
    </section>
  );
}
