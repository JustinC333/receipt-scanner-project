from abc import ABC, abstractmethod
import json
import os
import requests


class BaseEvaluator(ABC):
    def __init__(self, api_url: str = "http://localhost:3000"):
        self._results: list = []
        self._api_url = api_url

    @abstractmethod
    def compare(self, extracted: dict, label: dict) -> dict:
        pass

    @abstractmethod
    def score(self, comparison: dict) -> float:
        pass

    def run_single(self, image_path: str, label_path: str) -> dict:
        label = self._load_label(label_path)
        extracted = self._call_extraction_api(image_path)

        if "error" in extracted:
            return {
                "image": image_path,
                "label": label_path,
                "error": extracted["error"],
                "score": 0.0,
                "fields": [],
            }

        comparison = self.compare(extracted, label)
        overall_score = self.score(comparison)

        return {
            "image": image_path,
            "label": label_path,
            "score": overall_score,
            "confidence": extracted.get("confidence", None),
            "fields": comparison,
            "extracted": extracted,
            "expected": label,
        }

    def run_dataset(self, dataset_dir: str, labels_dir: str) -> list:
        results = []
        for label_file in sorted(os.listdir(labels_dir)):
            if not label_file.endswith(".json"):
                continue
            stem = os.path.splitext(label_file)[0]
            image_path = None
            for ext in (".jpg", ".jpeg", ".png", ".webp"):
                candidate = os.path.join(dataset_dir, stem + ext)
                if os.path.exists(candidate):
                    image_path = candidate
                    break

            if image_path is None:
                results.append({
                    "image": None,
                    "label": os.path.join(labels_dir, label_file),
                    "error": f"No matching image found for {label_file}",
                    "score": 0.0,
                    "fields": [],
                })
                continue

            result = self.run_single(image_path, os.path.join(labels_dir, label_file))
            results.append(result)

        self._results = results
        return results

    def report(self, results: list) -> str:
        total = len(results)
        if total == 0:
            return "No results to report."

        errors = [r for r in results if "error" in r]
        valid = [r for r in results if "error" not in r]
        passed = [r for r in valid if r["score"] >= 0.8]
        avg_score = sum(r["score"] for r in valid) / len(valid) if valid else 0.0

        lines = [
            "=" * 50,
            "EVAL REPORT",
            "=" * 50,
            f"Total tests:   {total}",
            f"Passed (≥0.8): {len(passed)}",
            f"Failed:        {len(valid) - len(passed)}",
            f"Errors:        {len(errors)}",
            f"Average score: {avg_score:.2%}",
            "=" * 50,
        ]
        return "\n".join(lines)

    def _load_label(self, label_path: str) -> dict:
        with open(label_path, "r") as f:
            return json.load(f)

    def _call_extraction_api(self, image_path: str) -> dict:
        url = f"{self._api_url}/api/extract"
        with open(image_path, "rb") as f:
            mime = "image/jpeg"
            if image_path.lower().endswith(".png"):
                mime = "image/png"
            elif image_path.lower().endswith(".webp"):
                mime = "image/webp"
            files = {"image": (os.path.basename(image_path), f, mime)}
            try:
                resp = requests.post(url, files=files, timeout=60)
                resp.raise_for_status()
                return resp.json()
            except requests.exceptions.ConnectionError:
                return {"error": "Could not connect to Next.js app at localhost:3000"}
            except requests.exceptions.HTTPError as e:
                return {"error": f"HTTP {e.response.status_code}: {e.response.text}"}
            except Exception as e:
                return {"error": str(e)}


class ReceiptEvaluator(BaseEvaluator):
    WEIGHTS = {
        "total": 0.3,
        "merchant": 0.2,
        "date": 0.15,
        "category": 0.15,
        "subtotal": 0.1,
        "tax": 0.1,
    }

    def compare(self, extracted: dict, label: dict) -> dict:
        fields = []

        # merchant — case-insensitive, strip whitespace
        fields.append(self._compare_merchant(
            extracted.get("merchant"),
            label.get("merchant"),
        ))

        # date — normalize to YYYY-MM-DD
        fields.append(self._compare_date(
            extracted.get("date"),
            label.get("date"),
        ))

        # category — case-insensitive
        ext_cat = (extracted.get("category") or "").strip().lower()
        exp_cat = (label.get("category") or "").strip().lower()
        match = ext_cat == exp_cat and ext_cat != ""
        fields.append({
            "field": "category",
            "extracted": extracted.get("category"),
            "expected": label.get("category"),
            "match": match,
            "score": 1.0 if match else 0.0,
        })

        # numeric fields with ±0.01 tolerance
        for field in ("total", "subtotal", "tax"):
            fields.append(self._compare_numeric(
                field,
                extracted.get(field),
                label.get(field),
            ))

        return fields

    def score(self, comparison: dict) -> float:
        total_weight = 0.0
        weighted_score = 0.0
        for field_result in comparison:
            field = field_result["field"]
            weight = self.WEIGHTS.get(field, 0.0)
            weighted_score += field_result["score"] * weight
            total_weight += weight
        if total_weight == 0:
            return 0.0
        return weighted_score / total_weight

    def detailed_report(self, results: list) -> str:
        valid = [r for r in results if "error" not in r and r.get("fields")]
        if not valid:
            return "No valid results for detailed report."

        field_names = list(self.WEIGHTS.keys())
        field_scores: dict[str, list[float]] = {f: [] for f in field_names}

        for r in valid:
            for field_result in r["fields"]:
                fname = field_result["field"]
                if fname in field_scores:
                    field_scores[fname].append(field_result["score"])

        lines = [
            "=" * 50,
            "DETAILED FIELD REPORT",
            "=" * 50,
        ]

        for fname in field_names:
            scores = field_scores[fname]
            if scores:
                avg = sum(scores) / len(scores)
                lines.append(f"  {fname:<12} {avg:.0%}  ({len(scores)} samples)")

        # Flag low-confidence extractions
        low_conf = [
            r for r in valid
            if r.get("confidence") is not None and r["confidence"] < 0.7
        ]
        if low_conf:
            lines.append("")
            lines.append(f"Low-confidence extractions (< 0.7): {len(low_conf)}")
            for r in low_conf:
                lines.append(f"  {os.path.basename(r['image'])}  confidence={r['confidence']:.2f}")

        lines.append("=" * 50)
        return "\n".join(lines)

    # ── private helpers ────────────────────────────────────────────────────────

    def _compare_merchant(self, extracted, expected) -> dict:
        ext = (extracted or "").strip().lower()
        exp = (expected or "").strip().lower()
        match = ext == exp and ext != ""
        return {
            "field": "merchant",
            "extracted": extracted,
            "expected": expected,
            "match": match,
            "score": 1.0 if match else 0.0,
        }

    def _compare_date(self, extracted, expected) -> dict:
        ext_norm = self._normalize_date(extracted)
        exp_norm = self._normalize_date(expected)
        match = ext_norm is not None and ext_norm == exp_norm
        return {
            "field": "date",
            "extracted": extracted,
            "expected": expected,
            "match": match,
            "score": 1.0 if match else 0.0,
        }

    def _compare_numeric(self, field: str, extracted, expected) -> dict:
        if extracted is None and expected is None:
            return {"field": field, "extracted": None, "expected": None, "match": True, "score": 1.0}
        if extracted is None or expected is None:
            return {"field": field, "extracted": extracted, "expected": expected, "match": False, "score": 0.0}
        try:
            match = abs(float(extracted) - float(expected)) <= 0.01
        except (TypeError, ValueError):
            match = False
        return {
            "field": field,
            "extracted": extracted,
            "expected": expected,
            "match": match,
            "score": 1.0 if match else 0.0,
        }

    def _normalize_date(self, date_str) -> str | None:
        if not date_str:
            return None
        from datetime import datetime
        formats = [
            "%Y-%m-%d", "%m/%d/%Y", "%m-%d-%Y",
            "%d/%m/%Y", "%B %d, %Y", "%b %d, %Y",
        ]
        for fmt in formats:
            try:
                return datetime.strptime(date_str.strip(), fmt).strftime("%Y-%m-%d")
            except ValueError:
                continue
        return date_str.strip()
