export function CourtSchematicSvg({ title, isIndoor }: { title: string; isIndoor?: boolean }) {
  return (
    <svg
      className="fxc-schematic-svg"
      viewBox="0 0 640 340"
      role="img"
      aria-label={`نقشه شماتیک ${title}`}
      preserveAspectRatio="xMidYMid meet"
    >
      <rect x="8" y="8" width="624" height="324" rx="18" className="fxc-sch-bg" />
      {isIndoor ? (
        <rect x="24" y="24" width="592" height="292" rx="12" className="fxc-sch-roof" strokeDasharray="10 8" />
      ) : null}
      <rect x="70" y="58" width="500" height="224" rx="10" className="fxc-sch-court" />
      <line x1="320" y1="58" x2="320" y2="282" className="fxc-sch-net" />
      <line x1="140" y1="58" x2="140" y2="282" className="fxc-sch-line" />
      <line x1="500" y1="58" x2="500" y2="282" className="fxc-sch-line" />
      <line x1="140" y1="58" x2="140" y2="282" className="fxc-sch-line" strokeDasharray="4 6" />
      <line x1="320" y1="120" x2="440" y2="120" className="fxc-sch-line" />
      <line x1="320" y1="220" x2="440" y2="220" className="fxc-sch-line" />
      <line x1="200" y1="120" x2="320" y2="120" className="fxc-sch-line" />
      <line x1="200" y1="220" x2="320" y2="220" className="fxc-sch-line" />
      <circle cx="320" cy="170" r="22" className="fxc-sch-net-post" />
      <text x="320" y="312" textAnchor="middle" className="fxc-sch-label">
        {title}
      </text>
    </svg>
  );
}
