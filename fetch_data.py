import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests
from dotenv import load_dotenv

SCRIPT_DIR = Path(__file__).parent
ENV_PATH = SCRIPT_DIR / ".env"
OUTPUT_PATH = SCRIPT_DIR / "public" / "data.json"

load_dotenv(dotenv_path=ENV_PATH)

GITHUB_TOKEN = os.getenv("GITHUB_TOKEN")
if not GITHUB_TOKEN:
    print("ERROR: GITHUB_TOKEN not found in posthog-impact/.env")
    sys.exit(1)

GRAPHQL_URL = "https://api.github.com/graphql"
HEADERS = {
    "Authorization": f"bearer {GITHUB_TOKEN}",
    "Content-Type": "application/json",
}

MERGED_PR_QUERY = """
query($cursor: String) {
  repository(owner: "posthog", name: "posthog") {
    pullRequests(
      states: [MERGED]
      orderBy: {field: CREATED_AT, direction: DESC}
      first: 100
      after: $cursor
    ) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        author {
          login
        }
        createdAt
        mergedAt
        additions
        deletions
        reviews(first: 50) {
          nodes {
            author {
              login
            }
            state
            comments {
              totalCount
            }
          }
        }
      }
    }
  }
}
"""

CLOSED_PR_QUERY = """
query($query: String!, $cursor: String) {
  search(query: $query, type: ISSUE, first: 100, after: $cursor) {
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      ... on PullRequest {
        author {
          login
        }
        createdAt
        closedAt
      }
    }
  }
}
"""


def is_bot(login: str) -> bool:
    lower = login.lower()
    return "bot" in lower or login.endswith("[bot]")


def graphql_request(query: str, variables: dict) -> dict:
    resp = requests.post(
        GRAPHQL_URL,
        headers=HEADERS,
        json={"query": query, "variables": variables},
        timeout=60,
    )
    if resp.status_code != 200:
        raise RuntimeError(
            f"HTTP {resp.status_code}: {resp.text[:500]}"
        )
    data = resp.json()
    if "errors" in data:
        raise RuntimeError(f"GraphQL errors: {json.dumps(data['errors'], indent=2)}")
    return data


def fetch_merged_prs(since_date: str) -> list:
    # Parse the cutoff once for fast comparison inside the loop.
    since_dt = datetime.fromisoformat(since_date).replace(tzinfo=timezone.utc)

    prs = []
    cursor = None
    page = 0
    done = False

    print("Fetching merged PRs (repository pullRequests, no search cap)...")
    while not done:
        variables = {"cursor": cursor}
        data = graphql_request(MERGED_PR_QUERY, variables)
        connection = data["data"]["repository"]["pullRequests"]
        nodes = connection["nodes"]

        for node in nodes:
            if not node:
                continue

            merged_at = node.get("mergedAt")
            if not merged_at:
                continue

            # Stop as soon as we pass the 90-day window.
            created_dt = datetime.fromisoformat(node["createdAt"].replace("Z", "+00:00"))
            if created_dt < since_dt:
                done = True
                break

            author_obj = node.get("author")
            if not author_obj:
                continue
            login = author_obj["login"]
            if is_bot(login):
                continue

            reviews_raw = node.get("reviews", {}).get("nodes", [])
            reviews = []
            for r in reviews_raw:
                r_author = r.get("author")
                if not r_author:
                    continue
                reviews.append({
                    "reviewer": r_author["login"],
                    "state": r["state"],
                    "comments": r["comments"]["totalCount"],
                })

            prs.append({
                "author": login,
                "createdAt": node["createdAt"],
                "mergedAt": merged_at,
                "additions": node["additions"],
                "deletions": node["deletions"],
                "reviews": reviews,
            })

        page += 1
        print(f"  Fetched {len(prs)} merged PRs (page {page})...")

        page_info = connection["pageInfo"]
        if not page_info["hasNextPage"]:
            break
        cursor = page_info["endCursor"]

    print(f"Done. Total merged PRs (after bot filter): {len(prs)}")
    return prs


def fetch_closed_prs(since_date: str) -> list:
    search_query = (
        f"repo:posthog/posthog is:pr is:closed is:unmerged closed:>={since_date}"
    )
    prs = []
    cursor = None
    page = 0

    print("Fetching closed (non-merged) PRs...")
    while True:
        variables = {"query": search_query, "cursor": cursor}
        data = graphql_request(CLOSED_PR_QUERY, variables)
        search = data["data"]["search"]
        nodes = search["nodes"]

        for node in nodes:
            if not node:
                continue
            author_obj = node.get("author")
            if not author_obj:
                continue
            login = author_obj["login"]
            if is_bot(login):
                continue

            prs.append({
                "author": login,
                "createdAt": node["createdAt"],
                "closedAt": node["closedAt"],
            })

        page += 1
        total = len(prs)
        print(f"  Fetched {total} closed PRs (page {page})...")

        page_info = search["pageInfo"]
        if not page_info["hasNextPage"]:
            break
        cursor = page_info["endCursor"]

    print(f"Done. Total closed PRs (after bot filter): {len(prs)}")
    return prs


def main():
    since_date = (datetime.now(timezone.utc) - timedelta(days=90)).strftime("%Y-%m-%d")
    fetched_at = datetime.now(timezone.utc).isoformat()

    print(f"Fetching PRs from posthog/posthog since {since_date}\n")

    merged_prs = fetch_merged_prs(since_date)
    print()
    closed_prs = fetch_closed_prs(since_date)

    output = {
        "fetched_at": fetched_at,
        "since_date": since_date,
        "merged_prs": merged_prs,
        "closed_prs": closed_prs,
    }

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(output, f, indent=2)

    print(f"\nSaved {len(merged_prs)} merged PRs and {len(closed_prs)} closed PRs to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
