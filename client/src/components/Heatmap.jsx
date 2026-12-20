// Screen eka 3x3 zones — lamaya wadiyenma balapu thana thada pata
export default function Heatmap({ values = Array(9).fill(0) }) {
  const max = Math.max(...values, 0.0001);
  return (
    <div className="heatmap">
      {values.map((v, i) => (
        <div
          key={i}
          className="heat-cell"
          style={{ background: `rgba(255, 90, 40, ${0.08 + (v / max) * 0.85})` }}
          title={`Zone ${i + 1}: ${(v * 100).toFixed(1)}%`}
        >
          {(v * 100).toFixed(0)}%
        </div>
      ))}
    </div>
  );
}
