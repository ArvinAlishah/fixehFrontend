import type { ReactNode } from "react";

type GateShellProps = {
  title: string;
  children: ReactNode;
};

export function GateShell({ title, children }: GateShellProps) {
  return (
    <section className="container narrow panel-gate">
      <h1 className="h3">{title}</h1>
      {children}
    </section>
  );
}
