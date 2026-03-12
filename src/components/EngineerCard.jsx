import { useState } from "react";

const RANK_BADGE = {
  1: { bg: "bg-yellow-400", text: "text-gray-900", label: "🥇" },
  2: { bg: "bg-gray-300",   text: "text-gray-900", label: "🥈" },
  3: { bg: "bg-amber-600",  text: "text-white",    label: "🥉" },
};

const SEGMENTS = [
  { key: "delivery",    color: "#3B82F6", label: "Delivery" },
  { key: "leverage",    color: "#6366F1", label: "Leverage" },
  { key: "efficiency",  color: "#10B981", label: "Efficiency" },
  { key: "quality",     color: "#F59E0B", label: "Quality" },
  { key: "consistency", color: "#8B5CF6", label: "Consistency" },
];

function RankBadge({ rank }) {
  const style = RANK_BADGE[rank] ?? { bg: "bg-gray-600", text: "text-gray-200", label: null };
  return (
    <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-bold ${style.bg} ${style.text} shrink-0`}>
      {style.label ?? rank}
    </span>
  );
}

function Avatar({ avatar_url, login }) {
  const [imgError, setImgError] = useState(false);
  if (!imgError) {
    return (
      <img
        src={avatar_url}
        alt={login}
        onError={() => setImgError(true)}
        className="w-8 h-8 rounded-full object-cover shrink-0"
      />
    );
  }
  return (
    <div className="w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center text-white font-semibold text-sm shrink-0">
      {login[0].toUpperCase()}
    </div>
  );
}

function StackedBar({ delivery, leverage, efficiency, quality, consistency }) {
  const scores = { delivery, leverage, efficiency, quality, consistency };
  const total = SEGMENTS.reduce((sum, s) => sum + (scores[s.key] || 0), 0);

  return (
    <div className="flex w-full h-2 rounded-full overflow-hidden gap-px">
      {SEGMENTS.map((seg) => {
        const val = scores[seg.key] || 0;
        const pct = total > 0 ? (val / total) * 100 : 20;
        return (
          <div
            key={seg.key}
            style={{ width: `${pct}%`, backgroundColor: seg.color }}
            title={`${seg.label}: ${(val * 100).toFixed(1)}%`}
          />
        );
      })}
    </div>
  );
}

function Tooltip({ raw, x, y }) {
  const mergeRate = raw.merge_rate != null
    ? `${(raw.merge_rate * 100).toFixed(0)}%`
    : "N/A";

  return (
    <div
      className="w-52 bg-gray-800 border border-gray-600 rounded-lg p-3 shadow-xl text-xs text-gray-200 pointer-events-none"
      style={{
        position: "fixed",
        left: x,
        top: y - 10,
        transform: "translateY(-100%)",
        zIndex: 9999,
      }}
    >
      <div className="space-y-1">
        <div className="flex justify-between"><span className="text-gray-400">PRs merged</span><span className="font-medium">{raw.merged_prs}</span></div>
        <div className="flex justify-between"><span className="text-gray-400">Lines changed</span><span className="font-medium">{raw.pr_size.toLocaleString()}</span></div>
        <div className="flex justify-between"><span className="text-gray-400">PRs reviewed</span><span className="font-medium">{raw.prs_reviewed}</span></div>
        <div className="flex justify-between"><span className="text-gray-400">Review comments</span><span className="font-medium">{raw.review_comments}</span></div>
        <div className="flex justify-between"><span className="text-gray-400">Avg cycle time</span><span className="font-medium">{raw.avg_cycle_hours.toFixed(1)} hrs</span></div>
        <div className="flex justify-between"><span className="text-gray-400">Merge rate</span><span className="font-medium">{mergeRate}</span></div>
        <div className="flex justify-between"><span className="text-gray-400">Active weeks</span><span className="font-medium">{raw.active_weeks}/13</span></div>
      </div>
      <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-600" />
    </div>
  );
}

export default function EngineerCard({
  rank,
  login,
  avatar_url,
  impact_score,
  delivery,
  leverage,
  efficiency,
  quality,
  consistency,
  raw,
}) {
  const [mouse, setMouse] = useState(null);

  function handleMouseMove(e) {
    setMouse({ x: e.clientX, y: e.clientY });
  }

  function handleMouseLeave() {
    setMouse(null);
  }

  return (
    <div
      className="flex flex-col gap-3 p-3 bg-gray-900 border border-gray-700 rounded-xl cursor-default select-none transition-colors duration-150 hover:border-gray-500 min-w-0"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {mouse && <Tooltip raw={raw} x={mouse.x} y={mouse.y} />}

      {/* Header row: rank + avatar + name */}
      <div className="flex items-center gap-1.5 min-w-0">
        <RankBadge rank={rank} />
        <Avatar avatar_url={avatar_url} login={login} />
        <div className="min-w-0 flex-1">
          <p className="text-white text-sm font-semibold whitespace-nowrap overflow-hidden text-ellipsis leading-tight">{login}</p>
          <p className="text-gray-400 text-xs leading-tight">Impact score</p>
        </div>
        <span className="text-white text-lg font-bold shrink-0">{impact_score}</span>
      </div>

      {/* Stacked bar */}
      <StackedBar
        delivery={delivery}
        leverage={leverage}
        efficiency={efficiency}
        quality={quality}
        consistency={consistency}
      />

      {/* Legend dots */}
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {SEGMENTS.map((seg) => (
          <div key={seg.key} className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
            <span className="text-gray-400 text-[10px]">{seg.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
