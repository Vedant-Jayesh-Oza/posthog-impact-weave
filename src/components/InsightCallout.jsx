import { AlertTriangle } from "lucide-react";

export default function InsightCallout({ topByImpact, topByPRCount }) {
  if (!topByImpact || !topByPRCount) return null;
  if (topByImpact.login === topByPRCount.login) return null;

  return (
    <div className="bg-amber-950 border border-amber-700 rounded-xl p-4 flex gap-3 items-start">
      <AlertTriangle size={18} className="text-amber-400 shrink-0 mt-0.5" />
      <p className="text-amber-200 text-sm leading-relaxed">
        <span className="font-semibold text-amber-100">Volume ≠ Impact: </span>
        <span className="font-semibold text-amber-100">{topByImpact.login}</span>
        {" "}leads on impact score ({topByImpact.impact_score}) while{" "}
        <span className="font-semibold text-amber-100">{topByPRCount.login}</span>
        {" "}has the most raw PRs merged ({topByPRCount.raw.merged_prs} PRs) but ranks{" "}
        <span className="font-semibold text-amber-100">#{topByPRCount.rank}</span>.{" "}
        This is exactly what impact scoring is designed to surface.
      </p>
    </div>
  );
}
