# Unit Economics

## Purpose and current status
This document defines the calculations needed to evaluate TokenWise economically. Actual revenue, customer acquisition cost, conversion, hosting invoices, database charges, AI usage bills, and support costs have not been supplied. Therefore no actual profit, margin, CAC, LTV, or break-even claim is made.

## Business model hypothesis
A possible future freemium model:
- Free: core workload estimates and model comparisons, with fair-use limits.
- Paid individual or team tier: potential saved workload history, team collaboration, scheduled reviews, or higher usage limits.

These are hypotheses only, not confirmed launched plans or features. Pricing requires user validation.

## Revenue formulas
- `MRR = paying customers × average monthly revenue per paying customer`
- `Usage revenue = billable units × price per unit`

## Cost categories to measure
| Cost | Required evidence | Current status |
|---|---|---|
| Hosting | Vercel invoice and usage | Actual bill not provided |
| Database | PostgreSQL provider invoice and usage | Actual bill not provided |
| AI intake | Provider usage and billed tokens | Actual bill not provided |
| Email | Email provider invoice, if enabled | Configuration not confirmed |
| Analytics / monitoring | Vendor invoices | Not provided |
| Support | Time spent supporting users | Not measured |
| Acquisition | Campaign spend and founder time | Not measured |

## Core formulas
- `Gross profit = revenue − direct cost of service`
- `Gross margin % = (gross profit ÷ revenue) × 100`
- `CAC = acquisition spend ÷ new paying customers`
- `Contribution margin = revenue − variable service costs − variable support costs`
- `CAC payback months = CAC ÷ monthly contribution per customer`
- `Simple LTV = monthly contribution per customer ÷ monthly customer churn rate`

Use consistent currencies and periods. Do not calculate LTV without a measured churn rate.

## AI intake cost
`AI intake cost = input tokens × input price per token + output tokens × output price per token`

Include retries and failed requests when estimating actual operating cost. Confirm the model identifier and current provider price before inserting rates.

## Break-even
`Break-even customers = monthly fixed costs ÷ (monthly revenue per customer − variable cost per customer)`

This formula is meaningful only when contribution per customer is positive.

## Data required
- [ ] Monthly hosting invoice.
- [ ] Database invoice and usage.
- [ ] AI API usage and billed cost.
- [ ] Email provider cost, if enabled.
- [ ] Acquisition spend.
- [ ] Active users and paying users, if any.
- [ ] Conversion and churn data when sufficient history exists.
- [ ] Support time per customer.

## Conclusion
The project is deployed, but available information does not establish paying customers or actual operating economics. Report these figures as **not yet measured**, not as zero or estimated actuals.
