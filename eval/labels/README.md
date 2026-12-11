# Ground Truth Label Format

Each label file is a JSON file whose name matches the corresponding image in `eval/dataset/`.
For example, `costco_01.json` is the ground truth for `costco_01.jpg`.

## Schema

```json
{
  "merchant": "Trader Joe's",
  "date": "2026-01-15",
  "category": "groceries",
  "subtotal": 42.50,
  "tax": 3.40,
  "tip": 0,
  "total": 45.90,
  "lineItems": [
    { "name": "Bananas", "quantity": 1, "price": 0.49, "category": "produce" }
  ]
}
```

## Field Notes

| Field | Type | Notes |
|-------|------|-------|
| `merchant` | string | Store name exactly as printed |
| `date` | string | ISO 8601 — `YYYY-MM-DD` |
| `category` | string | One of: `groceries`, `dining`, `gas`, `retail`, `pharmacy`, `other` |
| `subtotal` | number | Pre-tax total |
| `tax` | number | Sales tax amount |
| `tip` | number | Tip amount (0 if none) |
| `total` | number | Final amount charged |
| `lineItems` | array | Optional; individual line items |

## Numeric Tolerances

The evaluator allows ±$0.01 on `total`, `subtotal`, and `tax` to account for floating-point rounding.

## Date Formats

The evaluator normalises common date formats before comparing, so `01/15/2026` and `2026-01-15` are treated as equal.
