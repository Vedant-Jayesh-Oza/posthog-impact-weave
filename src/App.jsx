import { GitPullRequest, Users, Timer } from "lucide-react";
import useImpactData from "./hooks/useImpactData";
import EngineerCard from "./components/EngineerCard";
import TeamScatterPlot from "./components/TeamScatterPlot";
import InsightCallout from "./components/InsightCallout";
import Methodology from "./components/Methodology";

const PILLS = [
  { icon: <GitPullRequest size={14} className="text-gray-400 shrink-0" />, label: "Delivery",   desc: "merged PR value" },
  { icon: <Users          size={14} className="text-gray-400 shrink-0" />, label: "Leverage",   desc: "team multiplier" },
  { icon: <Timer          size={14} className="text-gray-400 shrink-0" />, label: "Efficiency", desc: "execution speed" },
];

function Header() {
  return (
    <header className="text-center pb-8">
      <h1 className="text-3xl font-bold text-white tracking-tight mb-2">
        PostHog Engineering Impact Dashboard
      </h1>
      <p className="text-blue-400 text-base font-medium mb-5">
        Impact = Delivery + Leverage + Efficiency
      </p>
      <div className="flex justify-center gap-3 flex-wrap mb-5">
        {PILLS.map(({ icon, label, desc }) => (
          <span
            key={label}
            className="inline-flex items-center gap-1.5 border border-gray-700 bg-gray-800 rounded-full px-3 py-1 text-xs text-gray-300"
          >
            {icon}
            <span className="font-medium text-white">{label}</span>
            <span>- {desc}</span>
          </span>
        ))}
      </div>
      <p className="text-gray-500 text-xs">
        Last 90 days · posthog/posthog · 125 engineers analyzed
      </p>
    </header>
  );
}

export default function App() {
  const { engineers, top5, topByPRCount, loading, error } = useImpactData();

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <p className="text-gray-400 text-sm">Loading data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <p className="text-red-400 text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <Header />

        {/* Top 5 engineer cards */}
        <div className="grid grid-cols-5 xl:grid-cols-5 gap-3 mt-8">
          {top5.map((eng) => (
            <div key={eng.login} className="min-w-0">
              <EngineerCard {...eng} />
            </div>
          ))}
        </div>

        {/* Strategic callout: volume vs impact */}
        <div className="mt-6">
          <InsightCallout topByImpact={top5[0]} topByPRCount={topByPRCount} />
        </div>

        {/* Full team scatter plot */}
        <div className="mt-6">
          <TeamScatterPlot engineers={engineers} top5={top5} />
        </div>

        {/* Methodology & raw data table */}
        <div className="mt-6 mb-8">
          <Methodology engineers={engineers} />
        </div>
      </div>
    </div>
  );
}
