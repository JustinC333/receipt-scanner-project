#!/usr/bin/env python3
"""CLI runner for the receipt extraction eval harness."""

import argparse
import json
import os
import sys

try:
    from colorama import Fore, Style, init as colorama_init
    colorama_init(autoreset=True)
    HAS_COLOR = True
except ImportError:
    HAS_COLOR = False

from evaluator import ReceiptEvaluator

DATASET_DIR = os.path.join(os.path.dirname(__file__), "dataset")
LABELS_DIR = os.path.join(os.path.dirname(__file__), "labels")
RESULTS_DIR = os.path.join(os.path.dirname(__file__), "results")


def green(text: str) -> str:
    return f"{Fore.GREEN}{text}{Style.RESET_ALL}" if HAS_COLOR else text


def red(text: str) -> str:
    return f"{Fore.RED}{text}{Style.RESET_ALL}" if HAS_COLOR else text


def yellow(text: str) -> str:
    return f"{Fore.YELLOW}{text}{Style.RESET_ALL}" if HAS_COLOR else text


def cyan(text: str) -> str:
    return f"{Fore.CYAN}{text}{Style.RESET_ALL}" if HAS_COLOR else text


def print_single_result(result: dict, verbose: bool) -> None:
    image_name = os.path.basename(result.get("image") or result.get("label", "unknown"))

    if "error" in result:
        print(red(f"  ERROR  {image_name}: {result['error']}"))
        return

    score = result["score"]
    status = green("  PASS ") if score >= 0.8 else red("  FAIL ")
    conf = result.get("confidence")
    conf_str = f"  confidence={conf:.2f}" if conf is not None else ""
    print(f"{status} {image_name}  score={score:.0%}{conf_str}")

    if verbose and result.get("fields"):
        for f in result["fields"]:
            icon = green("✓") if f["match"] else red("✗")
            extracted = f["extracted"] if f["extracted"] is not None else "(none)"
            expected = f["expected"] if f["expected"] is not None else "(none)"
            field_label = cyan(f'{f["field"]:<12}')
            if f["match"]:
                print(f"    {icon} {field_label} {extracted}")
            else:
                print(f"    {icon} {field_label} got={extracted!r}  want={expected!r}")
        print()


def print_summary(results: list, evaluator: ReceiptEvaluator) -> None:
    print()
    print(evaluator.report(results))
    print()
    print(evaluator.detailed_report(results))


def run_single(args, evaluator: ReceiptEvaluator) -> list:
    print(cyan(f"\nRunning single: {args.image}"))
    result = evaluator.run_single(args.image, args.label)
    print_single_result(result, args.verbose)
    return [result]


def run_dataset(args, evaluator: ReceiptEvaluator) -> list:
    subset = getattr(args, "subset", None)
    print(cyan(f"\nRunning dataset: {DATASET_DIR}"))
    results = evaluator.run_dataset(DATASET_DIR, LABELS_DIR)

    if subset:
        results = [
            r for r in results
            if subset.lower() in os.path.basename(r.get("image") or r.get("label", "")).lower()
        ]
        print(cyan(f"Filtered to subset '{subset}': {len(results)} test(s)"))

    for result in results:
        print_single_result(result, args.verbose)

    return results


def save_output(results: list, output_path: str) -> None:
    os.makedirs(os.path.dirname(output_path) or ".", exist_ok=True)
    with open(output_path, "w") as f:
        json.dump(results, f, indent=2, default=str)
    print(green(f"\nResults saved to {output_path}"))


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Receipt extraction eval harness",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python eval/test_extraction.py --image eval/dataset/receipt.jpg --label eval/labels/receipt.json
  python eval/test_extraction.py --dataset
  python eval/test_extraction.py --subset grocery
  python eval/test_extraction.py --dataset --verbose
  python eval/test_extraction.py --dataset --output eval/results/run1.json
        """,
    )
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dataset", action="store_true", help="Run all images in eval/dataset/")
    mode.add_argument("--image", metavar="PATH", help="Path to a single receipt image")

    parser.add_argument("--label", metavar="PATH", help="Path to ground-truth JSON (required with --image)")
    parser.add_argument("--subset", metavar="PATTERN", help="Filter dataset files by name pattern")
    parser.add_argument("--verbose", action="store_true", help="Show field-by-field comparison for each receipt")
    parser.add_argument("--output", metavar="PATH", help="Save full results JSON to file")
    parser.add_argument("--api-url", default="http://localhost:3000", help="Base URL of the Next.js app (default: http://localhost:3000)")

    return parser


def main() -> None:
    parser = build_parser()
    args = parser.parse_args()

    if args.image and not args.label:
        parser.error("--label is required when using --image")

    if not args.dataset and not args.image:
        parser.error("Specify --dataset or --image PATH")

    evaluator = ReceiptEvaluator(api_url=args.api_url)

    if args.image:
        results = run_single(args, evaluator)
    else:
        results = run_dataset(args, evaluator)

    print_summary(results, evaluator)

    if args.output:
        save_output(results, args.output)

    failed = sum(1 for r in results if "error" not in r and r["score"] < 0.8)
    errors = sum(1 for r in results if "error" in r)
    sys.exit(0 if (failed == 0 and errors == 0) else 1)


if __name__ == "__main__":
    main()
