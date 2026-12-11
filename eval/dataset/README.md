# Dataset Directory

Place receipt images here. Each image must share a stem name with its label file in `eval/labels/`.

## Naming Convention

| Image file | Label file |
|------------|------------|
| `costco_01.jpg` | `eval/labels/costco_01.json` |
| `costco_02.png` | `eval/labels/costco_02.json` |
| `sample_03.jpg` | `eval/labels/sample_03.json` |

The image extension may be `.jpg`, `.jpeg`, `.png`, or `.webp`. The stem must match exactly.

## Prerequisites

The eval harness calls `http://localhost:3000/api/extract` for each image, so the Next.js app must be running before you run the harness:

```bash
npm run dev
```

## Adding a New Test Case

1. Save the receipt image as `eval/dataset/<name>.jpg`
2. Create `eval/labels/<name>.json` with the correct ground-truth values (see `eval/labels/README.md` for the schema)
3. Run `python eval/test_extraction.py --image eval/dataset/<name>.jpg --label eval/labels/<name>.json` to verify the single case
