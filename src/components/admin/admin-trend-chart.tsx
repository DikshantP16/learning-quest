export function AdminTrendChart({
  values,
  label,
}: {
  values: Array<{ date: string; count: number }>;
  label: string;
}) {
  const width = 640;
  const height = 170;
  const inset = 10;
  const max = Math.max(1, ...values.map((entry) => entry.count));
  const points = values.map((entry, index) => {
    const x = inset + (values.length < 2 ? 0 : index * (width - inset * 2) / (values.length - 1));
    const y = height - inset - entry.count / max * (height - inset * 2);
    return `${x},${y}`;
  });
  const line = points.join(" ");
  const fill = points.length
    ? `${inset},${height - inset} ${line} ${width - inset},${height - inset}`
    : "";
  const firstDate = values[0]?.date;
  const lastDate = values[values.length - 1]?.date;
  const latest = values[values.length - 1]?.count || 0;
  const gradientId = `admin-trend-gradient-${label.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;

  return (
    <div>
      <div className="admin-chart-legend"><i aria-hidden="true" />{label}<strong>{latest.toLocaleString()}</strong></div>
      <svg className="admin-trend" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${label} trend, ${latest} on ${lastDate || "the latest day"}`}>
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#a78bf4" />
            <stop offset="100%" stopColor="#a78bf4" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[.25, .5, .75].map((ratio) => (
          <line key={ratio} className="admin-trend-grid" x1={inset} x2={width - inset} y1={height * ratio} y2={height * ratio} />
        ))}
        {points.length > 1 && <polygon className="admin-trend-fill" points={fill} fill={`url(#${gradientId})`} />}
        {points.length > 1 && <polyline className="admin-trend-line" points={line} />}
        {points.length === 1 && <circle className="admin-trend-point" cx={inset} cy={height - inset - latest / max * (height - inset * 2)} r="4" />}
      </svg>
      <div className="admin-chart-meta"><span>{firstDate || "No activity"}</span><span>{lastDate || ""}</span></div>
    </div>
  );
}
