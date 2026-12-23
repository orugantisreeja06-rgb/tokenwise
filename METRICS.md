# Product Metrics

## Measurement principles
Separate verified engineering facts from product analytics. A test count is not a usage metric, and a deployment URL is not evidence of customer adoption.

## Known project facts
| Metric / fact | Known value | Qualification |
|---|---:|---|
| Automated tests | 109 | Reported in repository README; rerun `npm test` before submission |
| Pricing providers | 6 | Reported in repository README |
| Production URL | https://tokenwise-theta.vercel.app/ | Deployment URL supplied for this project |
| Browser end-to-end coverage | Manual script | README describes the browser script as manual |

## Metrics to instrument
| Metric | Definition | Purpose |
|---|---|---|
| Landing visits | Unique landing-page visits | Top-of-funnel reach |
| Workload start rate | Sessions starting the form ÷ landing sessions | Initial interest |
| Workload completion rate | Valid workloads ÷ workload starts | Form usability |
| Report generation rate | Reports generated ÷ valid submissions | Core value delivery |
| Share rate | Reports with a share-link open ÷ reports generated | Collaboration value |
| Repeat-use rate | Returning users in a defined cohort ÷ users in that cohort | Ongoing usefulness |
| Intake success rate | Successful AI-intake responses ÷ intake attempts | Intake reliability |
| Intake cost per success | AI intake spend ÷ successful intake responses | Variable cost control |
| Error rate | Failed requests ÷ total requests, by endpoint | Reliability |
| Pricing freshness | Time since a pricing entry was verified | Estimate trustworthiness |

## Suggested event names
- `workload_started`
- `workload_validated`
- `report_generated`
- `report_shared`
- `shared_report_viewed`
- `lead_submitted`
- `intake_requested`
- `intake_succeeded`
- `intake_failed`

Avoid sending raw prompts, secrets, personal information, or sensitive workload content to analytics. Prefer aggregate counts and non-identifying event properties.

## Current measurement status
No production analytics figures were provided for visits, completed workloads, report counts, share opens, repeat users, conversion, or production errors. These are **not yet measured / not supplied**; do not represent them as zero or as positive outcomes.

## Reporting cadence
- Weekly: visits, workload starts/completions, reports generated, and errors.
- Monthly: repeat use, retention cohorts, AI intake cost per success, and pricing freshness.
- After each pricing update: verify source URL, model identifier, unit, currency, and effective date.

## Baseline
| Period | Visits | Workloads completed | Reports generated | Share opens | Returning users | Intake spend |
|---|---:|---:|---:|---:|---:|---:|
| Not yet measured | — | — | — | — | — | — |

## Pre-submission checks
- [ ] Confirm whether analytics are implemented in production.
- [ ] If implemented, record the date range and data source for each metric.
- [ ] If not implemented, leave the baseline as not measured.
- [ ] Rerun the automated test suite and update the test count from actual output.
