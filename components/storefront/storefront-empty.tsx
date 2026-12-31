import type { ReactNode } from "react";

type StorefrontEmptyProps = {
  icon: ReactNode;
  title: string;
  hint?: string;
  action?: ReactNode;
};

export function StorefrontEmpty({ icon, title, hint, action }: StorefrontEmptyProps) {
  return (
    <div className="sf-empty-state">
      <span className="sf-empty-icon" aria-hidden="true">
        {icon}
      </span>
      <div className="sf-empty-copy">
        <p className="sf-empty-title">{title}</p>
        {hint ? <p className="sf-empty-hint">{hint}</p> : null}
      </div>
      {action ? <div className="sf-empty-action">{action}</div> : null}
    </div>
  );
}
