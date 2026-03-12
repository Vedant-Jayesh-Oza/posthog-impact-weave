import json
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

SCRIPT_DIR = Path(__file__).parent
INPUT_PATH = SCRIPT_DIR / "public" / "data.json"
OUTPUT_PATH = SCRIPT_DIR / "public" / "scores.json"

WEIGHTS = {
    "delivery": 0.40,
    "leverage": 0.30,
    "efficiency": 0.15,
    "quality": 0.10,
    "consistency": 0.05,
}

MIN_MERGED_PRS = 2


def parse_dt(s: str) -> datetime:
    return datetime.fromisoformat(s.replace("Z", "+00:00"))


def iso_week(s: str) -> str:
    dt = parse_dt(s)
    return f"{dt.isocalendar().year}-W{dt.isocalendar().week:02d}"


def minmax(series: pd.Series) -> pd.Series:
    lo, hi = series.min(), series.max()
    if hi == lo:
        return pd.Series(1.0, index=series.index)
    return (series - lo) / (hi - lo)


def main():
    with open(INPUT_PATH, encoding="utf-8") as f:
        data = json.load(f)

    merged_prs = data["merged_prs"]
    closed_prs = data["closed_prs"]

    # --- delivery_raw: sum(additions + deletions) per author ---
    delivery: dict[str, int] = defaultdict(int)
    for pr in merged_prs:
        delivery[pr["author"]] += pr["additions"] + pr["deletions"]

    # --- merged PR count per author ---
    merged_count: dict[str, int] = defaultdict(int)
    for pr in merged_prs:
        merged_count[pr["author"]] += 1

    # --- efficiency_raw: avg cycle hours across merged PRs ---
    cycle_hours_sum: dict[str, float] = defaultdict(float)
    for pr in merged_prs:
        hours = (parse_dt(pr["mergedAt"]) - parse_dt(pr["createdAt"])).total_seconds() / 3600
        cycle_hours_sum[pr["author"]] += hours

    efficiency_raw: dict[str, float] = {
        author: cycle_hours_sum[author] / merged_count[author]
        for author in merged_count
    }

    # --- leverage_raw: unique PRs reviewed + total review comments ---
    # Track which PRs each reviewer reviewed (by index as surrogate PR id)
    reviewed_prs: dict[str, set] = defaultdict(set)
    review_comments: dict[str, int] = defaultdict(int)
    for idx, pr in enumerate(merged_prs):
        for review in pr.get("reviews", []):
            reviewer = review["reviewer"]
            reviewed_prs[reviewer].add(idx)
            review_comments[reviewer] += review["comments"]

    leverage_raw: dict[str, float] = {}
    all_authors = set(merged_count.keys())
    for author in all_authors:
        prs_reviewed = len(reviewed_prs.get(author, set()))
        comments = review_comments.get(author, 0)
        leverage_raw[author] = prs_reviewed + comments

    # --- quality_raw: merged / (merged + closed_unmerged) ---
    closed_count: dict[str, int] = defaultdict(int)
    for pr in closed_prs:
        closed_count[pr["author"]] += 1

    quality_raw: dict[str, float] = {}
    for author in all_authors:
        m = merged_count[author]
        c = closed_count.get(author, 0)
        quality_raw[author] = m / (m + c) if (m + c) > 0 else 1.0

    # --- consistency_raw: unique active ISO weeks ---
    active_weeks: dict[str, set] = defaultdict(set)
    for pr in merged_prs:
        active_weeks[pr["author"]].add(iso_week(pr["mergedAt"]))

    consistency_raw: dict[str, int] = {
        author: len(active_weeks[author]) for author in all_authors
    }

    # --- Build DataFrame ---
    authors = list(all_authors)
    df = pd.DataFrame({
        "login": authors,
        "merged_prs": [merged_count[a] for a in authors],
        "pr_size": [delivery[a] for a in authors],
        "avg_cycle_hours": [efficiency_raw[a] for a in authors],
        "prs_reviewed": [len(reviewed_prs.get(a, set())) for a in authors],
        "review_comments": [review_comments.get(a, 0) for a in authors],
        "merge_rate": [quality_raw[a] for a in authors],
        "active_weeks": [consistency_raw[a] for a in authors],
        "delivery_raw": [delivery[a] for a in authors],
        "leverage_raw": [leverage_raw[a] for a in authors],
        "efficiency_raw": [efficiency_raw[a] for a in authors],
        "quality_raw": [quality_raw[a] for a in authors],
        "consistency_raw": [consistency_raw[a] for a in authors],
    })

    # Filter: require at least MIN_MERGED_PRS merged PRs
    df = df[df["merged_prs"] >= MIN_MERGED_PRS].copy()
    print(f"Authors with >= {MIN_MERGED_PRS} merged PRs: {len(df)}")

    # --- Normalize metrics 0–1 (efficiency inverted: lower time = higher score) ---
    df["delivery"] = minmax(df["delivery_raw"])
    df["leverage"] = minmax(df["leverage_raw"])
    df["efficiency"] = 1 - minmax(df["efficiency_raw"])
    df["quality"] = minmax(df["quality_raw"])
    df["consistency"] = minmax(df["consistency_raw"])

    # --- Compute impact score ---
    df["impact_score"] = (
        df["delivery"] * WEIGHTS["delivery"]
        + df["leverage"] * WEIGHTS["leverage"]
        + df["efficiency"] * WEIGHTS["efficiency"]
        + df["quality"] * WEIGHTS["quality"]
        + df["consistency"] * WEIGHTS["consistency"]
    ) * 100

    df["impact_score"] = df["impact_score"].round(1)

    # --- Sort and rank ---
    df = df.sort_values("impact_score", ascending=False).reset_index(drop=True)
    df["rank"] = df.index + 1

    # --- Build output list ---
    engineers = []
    for _, row in df.iterrows():
        engineers.append({
            "rank": int(row["rank"]),
            "login": row["login"],
            "avatar_url": f"https://github.com/{row['login']}.png",
            "impact_score": float(row["impact_score"]),
            "delivery": round(float(row["delivery"]), 4),
            "leverage": round(float(row["leverage"]), 4),
            "efficiency": round(float(row["efficiency"]), 4),
            "quality": round(float(row["quality"]), 4),
            "consistency": round(float(row["consistency"]), 4),
            "raw": {
                "merged_prs": int(row["merged_prs"]),
                "pr_size": int(row["pr_size"]),
                "prs_reviewed": int(row["prs_reviewed"]),
                "review_comments": int(row["review_comments"]),
                "avg_cycle_hours": round(float(row["avg_cycle_hours"]), 1),
                "merge_rate": round(float(row["merge_rate"]), 4),
                "active_weeks": int(row["active_weeks"]),
            },
        })

    output = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "engineers": engineers,
    }

    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(output, f, indent=2)

    print(f"Saved {len(engineers)} engineers to {OUTPUT_PATH}\n")

    # --- Print top 10 for sanity check ---
    print(f"{'Rank':<5} {'Login':<25} {'Score':>7}  {'Del':>6}  {'Lev':>6}  {'Eff':>6}  {'Qual':>6}  {'Cons':>6}  {'PRs':>4}")
    print("-" * 88)
    for eng in engineers[:10]:
        print(
            f"{eng['rank']:<5} {eng['login']:<25} {eng['impact_score']:>7.1f}"
            f"  {eng['delivery']:>6.3f}  {eng['leverage']:>6.3f}"
            f"  {eng['efficiency']:>6.3f}  {eng['quality']:>6.3f}"
            f"  {eng['consistency']:>6.3f}  {eng['raw']['merged_prs']:>4}"
        )


if __name__ == "__main__":
    main()
