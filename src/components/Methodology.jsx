import { useState, useMemo } from "react";
import { ClipboardList } from "lucide-react";

const METRICS = [
  { name: "Delivery",    weight: "40%", how: "Sum of PR size (additions + deletions) across merged PRs" },
  { name: "Leverage",    weight: "30%", how: "Unique PRs reviewed + total review comments left" },
  { name: "Efficiency",  weight: "15%", how: "Avg cycle time (created→merged), inverted - lower = better" },
  { name: "Quality",     weight: "10%", how: "Merge rate: merged PRs / total PRs opened" },
  { name: "Consistency", weight: "5%",  how: "Active weeks out of 13 in the 90-day window" },
];

const LIMITATIONS = [
  "Does not capture architectural decisions or RFC contributions",
  "Does not account for Slack, oncall, or planning work",
  "PR size is a proxy for complexity - not always accurate",
  "External contributors included with no seniority adjustment",
  "GitHub data only - not a complete picture of engineering contribution",
];

const COLUMNS = [
  { key: "rank",            label: "Rank",            getValue: (e) => e.rank },
  { key: "login",           label: "Login",           getValue: (e) => e.login },
  { key: "impact_score",    label: "Score",           getValue: (e) => e.impact_score },
  { key: "merged_prs",      label: "PRs",             getValue: (e) => e.raw.merged_prs },
  { key: "pr_size",         label: "Lines Changed",   getValue: (e) => e.raw.pr_size },
  { key: "prs_reviewed",    label: "PRs Reviewed",    getValue: (e) => e.raw.prs_reviewed },
  { key: "review_comments", label: "Review Comments", getValue: (e) => e.raw.review_comments },
  { key: "avg_cycle_hours", label: "Cycle (hrs)",     getValue: (e) => e.raw.avg_cycle_hours },
  { key: "merge_rate",      label: "Merge Rate",      getValue: (e) => e.raw.merge_rate },
  { key: "active_weeks",    label: "Active Weeks",    getValue: (e) => e.raw.active_weeks },
];

function FormulaSection() {
  return (
    <div>
      <h3 className="text-white font-semibold text-sm mb-3">Scoring Formula</h3>
      <div className="bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 mb-4 font-mono text-xs text-blue-300 leading-relaxed">
        Impact Score = (Delivery × 0.40) + (Leverage × 0.30) + (Efficiency × 0.15) + (Quality × 0.10) + (Consistency × 0.05)
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-700">
              <th className="text-left text-gray-400 font-medium py-2 pr-4 w-28">Metric</th>
              <th className="text-left text-gray-400 font-medium py-2 pr-4 w-16">Weight</th>
              <th className="text-left text-gray-400 font-medium py-2">How it's measured</th>
            </tr>
          </thead>
          <tbody>
            {METRICS.map((m, i) => (
              <tr key={m.name} className={i % 2 === 0 ? "bg-gray-800" : "bg-gray-900"}>
                <td className="text-white font-medium py-2 pr-4 rounded-l">{m.name}</td>
                <td className="text-blue-400 font-semibold py-2 pr-4">{m.weight}</td>
                <td className="text-gray-300 py-2 rounded-r">{m.how}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LimitationsSection() {
  return (
    <div>
      <h3 className="text-white font-semibold text-sm mb-3">Known Limitations</h3>
      <ul className="space-y-1.5">
        {LIMITATIONS.map((item) => (
          <li key={item} className="flex gap-2 text-xs text-gray-400">
            <span className="text-gray-600 shrink-0 mt-px">—</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function RawDataTable({ engineers }) {
  const [sortKey, setSortKey] = useState("rank");
  const [sortAsc, setSortAsc] = useState(true);

  function handleSort(key) {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  }

  const sorted = useMemo(() => {
    const col = COLUMNS.find((c) => c.key === sortKey);
    if (!col) return engineers;
    return [...engineers].sort((a, b) => {
      const av = col.getValue(a);
      const bv = col.getValue(b);
      if (typeof av === "string") {
        return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      return sortAsc ? av - bv : bv - av;
    });
  }, [engineers, sortKey, sortAsc]);

  return (
    <div>
      <h3 className="text-white font-semibold text-sm mb-3">All Engineers Data</h3>
      <div className="overflow-auto max-h-72 rounded-lg border border-gray-700">
        <table className="w-full text-xs min-w-max">
          <thead className="sticky top-0 z-10 bg-gray-800">
            <tr>
              {COLUMNS.map((col) => (
                <th
                  key={col.key}
                  onClick={() => handleSort(col.key)}
                  className="text-left text-gray-400 font-medium py-2 px-3 cursor-pointer select-none whitespace-nowrap hover:text-white transition-colors"
                >
                  {col.label}
                  {sortKey === col.key && (
                    <span className="ml-1 text-blue-400">{sortAsc ? "▲" : "▼"}</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((eng, i) => (
              <tr key={eng.login} className={i % 2 === 0 ? "bg-gray-800" : "bg-gray-900"}>
                <td className="py-1.5 px-3 text-gray-400">{eng.rank}</td>
                <td className="py-1.5 px-3 text-white font-medium whitespace-nowrap">{eng.login}</td>
                <td className="py-1.5 px-3 text-blue-400 font-semibold">{eng.impact_score}</td>
                <td className="py-1.5 px-3 text-gray-300">{eng.raw.merged_prs}</td>
                <td className="py-1.5 px-3 text-gray-300">{eng.raw.pr_size.toLocaleString()}</td>
                <td className="py-1.5 px-3 text-gray-300">{eng.raw.prs_reviewed}</td>
                <td className="py-1.5 px-3 text-gray-300">{eng.raw.review_comments}</td>
                <td className="py-1.5 px-3 text-gray-300">{eng.raw.avg_cycle_hours.toFixed(1)}</td>
                <td className="py-1.5 px-3 text-gray-300">{(eng.raw.merge_rate * 100).toFixed(0)}%</td>
                <td className="py-1.5 px-3 text-gray-300">{eng.raw.active_weeks}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Methodology({ engineers }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-xl overflow-hidden">
      {/* Toggle header */}
      <button
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-gray-800 transition-colors"
      >
        <span className="flex items-center text-white font-semibold text-sm">
          <ClipboardList size={16} className="text-gray-400 mr-2" />
          Methodology &amp; Data
        </span>
        <span className="text-gray-400 text-xs font-medium">
          {open ? "Hide ▲" : "Show ▼"}
        </span>
      </button>

      {/* Expandable body */}
      {open && (
        <div className="px-5 pb-6 border-t border-gray-700 space-y-8 pt-5">
          <FormulaSection />
          <LimitationsSection />
          <RawDataTable engineers={engineers} />
        </div>
      )}
    </div>
  );
}
