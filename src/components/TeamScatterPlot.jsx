import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

function CustomDot(props) {
  const { cx, cy, payload } = props;
  if (cx == null || cy == null) return null;

  return (
    <g>
      <circle cx={cx} cy={cy} r={7} fill="#3B82F6" stroke="#1D4ED8" strokeWidth={1.5} />
      <text
        x={cx + 10}
        y={cy + 4}
        fontSize={11}
        fill="#E5E7EB"
        style={{ pointerEvents: "none", userSelect: "none" }}
      >
        {payload.login}
      </text>
    </g>
  );
}

function OtherDot(props) {
  const { cx, cy } = props;
  if (cx == null || cy == null) return null;
  return <circle cx={cx} cy={cy} r={4} fill="#4B5563" />;
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;

  return (
    <div className="bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-xs text-gray-200 shadow-xl pointer-events-none">
      <p className="font-bold text-white mb-1">{d.login}</p>
      <p className="text-gray-400">Impact Score: <span className="text-white">{d.impact_score}</span></p>
      <p className="text-gray-400">Delivery: <span className="text-white">{d.delivery.toFixed(2)}</span></p>
      <p className="text-gray-400">Leverage: <span className="text-white">{d.leverage.toFixed(2)}</span></p>
    </div>
  );
}

export default function TeamScatterPlot({ engineers, top5 }) {
  const top5Logins = new Set(top5.map((e) => e.login));

  const top5Data = engineers
    .filter((e) => top5Logins.has(e.login))
    .map((e) => ({ x: e.delivery, y: e.leverage, login: e.login, impact_score: e.impact_score, delivery: e.delivery, leverage: e.leverage }));

  const othersData = engineers
    .filter((e) => !top5Logins.has(e.login))
    .map((e) => ({ x: e.delivery, y: e.leverage, login: e.login, impact_score: e.impact_score, delivery: e.delivery, leverage: e.leverage }));

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-xl p-6">
      <h2 className="text-white font-semibold text-base mb-1">
        Full Team View — Delivery vs. Leverage
      </h2>
      <p className="text-gray-500 text-xs mb-5">
        Top 5 highlighted · Hover any dot for details
      </p>

      <ResponsiveContainer width="100%" height={320}>
          <ScatterChart margin={{ top: 10, right: 80, bottom: 20, left: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
          <XAxis
            type="number"
            dataKey="x"
            domain={[0, 1]}
            tick={{ fill: "#9CA3AF", fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: "#374151" }}
            label={{ value: "Delivery Score", position: "insideBottom", offset: -10, fill: "#6B7280", fontSize: 12 }}
          />
          <YAxis
            type="number"
            dataKey="y"
            domain={[0, 1]}
            tick={{ fill: "#9CA3AF", fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: "#374151" }}
            label={{ value: "Leverage Score", angle: -90, position: "insideLeft", offset: 15, fill: "#6B7280", fontSize: 12 }}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: "3 3", stroke: "#6B7280" }} />

          {/* Gray dots for everyone else — rendered first so top5 sits on top */}
          <Scatter data={othersData} shape={<OtherDot />} isAnimationActive={false} />

          {/* Blue labeled dots for top 5 */}
          <Scatter data={top5Data} shape={<CustomDot />} isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
