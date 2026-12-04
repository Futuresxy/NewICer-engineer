"""Build the static site and validate all published knowledge points."""
import datetime
import json
from pathlib import Path
import re
import shutil
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")


def load_catalog():
    root = ROOT / "knowledge"
    domains = json.loads((root / "topics.json").read_text(encoding="utf-8"))
    domain_ids, topics = set(), {}
    for domain in domains:
        domain_id = domain["id"]
        if not SLUG.fullmatch(domain_id) or domain_id in domain_ids:
            raise ValueError(f"Invalid or duplicate domain ID: {domain_id}")
        domain_ids.add(domain_id)
        for topic in domain["topics"]:
            key = f'{domain_id}/{topic["id"]}'
            if not SLUG.fullmatch(topic["id"]) or key in topics:
                raise ValueError(f"Invalid or duplicate topic ID: {key}")
            topics[key] = topic
    for key, topic in topics.items():
        for related in topic.get("related", []):
            if related == key or related not in topics:
                raise ValueError(f"Invalid related topic in {key}: {related}")

    entries = []
    for path in sorted((root / "entries").rglob("*.md")):
        relative = path.relative_to(root / "entries")
        topic = relative.parent.as_posix()
        if topic not in topics or not SLUG.fullmatch(path.stem):
            raise ValueError(f"{relative}: use a known domain/topic and a lowercase slug")
        try:
            start, header, body = path.read_text(encoding="utf-8").split("---\n", 2)
            meta = json.loads(header)
            if start or not isinstance(meta, dict) or meta.get("status") != "verified":
                raise ValueError("expected verified JSON front matter")
            for field in ("title", "scope", "reviewed"):
                if not isinstance(meta.get(field), str) or not meta[field].strip():
                    raise ValueError(f"{field} is required")
            reviewed = datetime.date.fromisoformat(meta["reviewed"])
            if reviewed.isoformat() != meta["reviewed"]:
                raise ValueError("reviewed must use YYYY-MM-DD")
            sources = meta.get("sources")
            if not isinstance(sources, list) or not sources:
                raise ValueError("at least one source is required")
            for source in sources:
                if not isinstance(source, dict) or any(
                    not isinstance(source.get(key), str) or not source[key].strip()
                    for key in ("url", "locator")
                ):
                    raise ValueError("every source requires a URL and locator")
                url = urlsplit(source["url"])
                if (url.scheme not in ("https", "http") or not url.hostname
                        or url.username is not None or re.search(r"\s", url.netloc)):
                    raise ValueError("source URL must be an HTTP(S) link")
            if not body.strip():
                raise ValueError("knowledge point body is required")
        except (ValueError, TypeError) as error:
            raise ValueError(f"{relative}: {error}") from error
        entries.append({
            "id": f"{topic}/{path.stem}", "topic": topic,
            "path": path.relative_to(ROOT).as_posix(),
            "title": meta["title"], "scope": meta["scope"], "reviewed": meta["reviewed"],
            "sources": sources, "body": body.strip(),
        })
    return {"domains": domains, "entries": entries}


def main():
    catalog = load_catalog()
    output = ROOT / "dist"
    shutil.copytree(ROOT / "web", output, dirs_exist_ok=True)
    (output / "catalog.json").write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"Validated {len(catalog['domains'])} domains, "
          f"{sum(len(d['topics']) for d in catalog['domains'])} topics, "
          f"{len(catalog['entries'])} verified entries")


if __name__ == "__main__":
    main()
