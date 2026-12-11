# Receipt Scanner & Expense Tracker

Built for UCSD CSE 190: Generative AI and Programming (Spring 2026).

## Project Description
This is a web-based receipt scanning and expense tracking application that uses Claude AI to extract structured data from receipt images. Users can upload receipt photos, review and correct the extracted information, and track spending over time. The app learns from user corrections — every edit improves future extractions by injecting correction rules into Claude's prompts.

This project is built with Next.js, TypeScript, Tailwind CSS, Prisma, SQLite, and the Anthropic API.

## Setup

### Requirements
- Node.js 18+
- Python 3.10+ (for eval harness)
- Anthropic API key

### Installation
```bash
git clone https://github.com/JustinC333/receipt-scanner-project.git
cd receipt-scanner-project
npm install
```

### API Key Configuration
Copy `.env.example` to `.env.local` and fill in your API key:
```bash
cp .env.example .env.local
```
Then open `.env.local` and add:
```bash
ANTHROPIC_API_KEY=your_key_here
DATABASE_URL="file:./dev.db"
```

### Database Setup
```bash
npx prisma migrate dev
```

## How to Run

### Run the web app
```bash
npm run dev
```
Open http://localhost:3000 in your browser.

## Features

- **Single Upload** — drag and drop or click to upload one receipt image (JPG, PNG, WebP, HEIC)
- **Batch Upload** — upload up to 10 receipts at once and work through them in a review queue
- **Review** — review and correct extracted fields before saving, with the original receipt image visible side by side
- **Correction Loop** — corrections are saved as rules and injected into future prompts automatically
- **Dashboard** — view spending by category, monthly trends, and all saved receipts at `/dashboard`
- **Receipt Detail** — view the original receipt image alongside extracted data from any saved receipt
- **Image Size Limit** — if your image exceeds 5MB, compress it at https://squoosh.app before uploading

## Batch Upload

The batch upload mode lets you upload multiple receipts at once and work through them in an inbox-style queue:

1. Click **Batch Upload** at the top of the home page
2. Drop up to 10 receipt images into the drop zone
3. Click **Start Processing** — receipts are extracted one by one with a live progress bar
4. Work through the **Review Queue** at your own pace:
   - Click **Review** to open the correction form for any pending receipt
   - Click **Discard** to skip a receipt
   - Click **Restore** to bring back a discarded receipt
5. When all receipts are reviewed, click **View Dashboard** to see your updated spending


## Running the Eval Harness

> **Note:** The receipt images and labels used for the original evaluation are not included in this repo because they contain personal information. To run the harness, add your own receipt images to `eval/dataset/` and matching ground-truth labels to `eval/labels/`. See [eval/dataset/README.md](eval/dataset/README.md) and [eval/labels/README.md](eval/labels/README.md) for the naming convention and label format.

### Install Python dependencies
```bash
pip install -r eval/requirements.txt
```

### Make sure the web app is running first
```bash
npm run dev
```

### Run full dataset
```bash
python eval/test_extraction.py --dataset
```

### Run with verbose output
```bash
python eval/test_extraction.py --dataset --verbose
```

### Run single image
```bash
python eval/test_extraction.py --image eval/dataset/receipt.jpg --label eval/labels/receipt.json
```

### Run subset by name pattern
```bash
python eval/test_extraction.py --subset costco
```

### Save results to file
```bash
python eval/test_extraction.py --dataset --output eval/results/run1.json
```

## Eval Results
Results from the original evaluation run on 10 personal receipts across grocery, retail, and pet supply stores (images not included, see the note above).

| Metric | Score |
|--------|-------|
| Total tests | 10 |
| Passed (≥80%) | 9 |
| Failed | 1 |
| Average score | 96% |

### Per-field accuracy

| Field | Accuracy |
|-------|----------|
| merchant | 100% |
| date | 100% |
| category | 100% |
| tax | 100% |
| total | 90% |
| subtotal | 90% |

### Notable failure case
One Costco receipt with a split EBT + credit card payment caused Claude to read the credit card portion ($158.75) instead of the full pre-tax total ($302.30). This is a known edge case with receipts that have multiple payment methods and partial totals printed separately.

## OOP Architecture

| Class | Type | Responsibility |
|-------|------|----------------|
| BaseExtractor | Abstract | Anthropic API calls, response parsing |
| ReceiptExtractor | Concrete | Receipt-specific prompt building, item grouping |
| BaseRepository\<T\> | Abstract | Shared CRUD, error handling |
| ReceiptRepository | Concrete | Receipt DB operations, spending summary, image storage |
| CorrectionRepository | Concrete | Correction DB operations |
| CorrectionManager | Concrete | Correction logic, prompt injection |
| BaseDocument | Abstract | Shared model fields, validation |
| Receipt | Concrete | Receipt model, date/category normalization |
| BaseEvaluator | Abstract (Python) | Eval framework, dataset runner |
| ReceiptEvaluator | Concrete (Python) | Field comparison, weighted scoring |

## Demo Video
[Link to YouTube Demo](https://youtu.be/VKylNWob-K8)

## License
This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.