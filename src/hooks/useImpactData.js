import { useState, useEffect } from "react";

export default function useImpactData() {
  const [engineers, setEngineers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch("/scores.json")
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load scores.json: ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setEngineers(data.engineers);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  const top5 = engineers.slice(0, 5);

  const topByPRCount = engineers.reduce(
    (best, eng) =>
      eng.raw.merged_prs > (best?.raw.merged_prs ?? -1) ? eng : best,
    null
  );

  return { engineers, top5, topByPRCount, loading, error };
}
