# Go-to-Market Plan

## Product
TokenWise helps engineers and founders estimate LLM workload costs, compare supported model options, and explore cost levers such as caching, batching, and routing.

## Initial target segments
- Indie developers building LLM-powered applications.
- Startup engineering teams estimating AI feature operating costs.
- Technical founders and product managers who need to explain AI spend.

These are target segments, not confirmed customers.

## Problem
Provider pricing is distributed across provider websites and can be difficult to translate into a monthly workload estimate. Teams may overlook token volume, model choice, caching, batching, and routing effects.

## Positioning
A transparent first-pass LLM cost estimator: enter workload assumptions, inspect estimated spend, compare eligible options, and understand the assumptions behind the result.

## Differentiators
- Deterministic cost calculations.
- Pricing entries with source references and verification status.
- Explicit assumptions and treatment of unconfirmed prices.
- Savings levers applied in a documented order to reduce double-counting.
- A “keep your models” scenario alongside model-switching opportunities.

## Acquisition experiments
| Channel | Experiment | Success signal |
|---|---|---|
| Developer communities | Share a walkthrough and request critique | Qualified visits and completed calculations |
| Technical content | Publish worked LLM cost examples | Search visits and useful feedback |
| GitHub | Maintain public code, methodology, and tests | Repository visits, issues, contributions |
| Direct outreach | Invite developers building LLM features to try one workload | Completed trials and interview feedback |

No channel results are claimed until measured.

## Activation
The activation moment is when a user enters a representative workload and receives a monthly estimate with understandable cost drivers. Suggested event: `report_generated`.

## Retention hypotheses
Repeat use may be triggered by changes in request volume, model pricing, application features, or optimization strategy. Validate these hypotheses through real user conversations and observed repeat use.

## Success metrics
Track landing-to-form-start conversion, workload completion, report generation, share-link opens, repeat usage, and user-reported usefulness. Do not report numerical results until measured.

## Risks and mitigations
- Pricing changes: retain source URLs and verification dates; review regularly.
- Uncertain inputs: expose assumptions and label estimates.
- Model-quality trade-offs: describe tiers as guidance, not universal quality guarantees.
- Savings uncertainty: disclose assumptions and avoid promising guaranteed savings.
- Trust: keep calculations deterministic and document methodology.

## Next steps
1. Conduct and document real conversations with target users.
2. Observe users completing a workload estimate.
3. Prioritize confusing inputs and missing provider/model coverage.
4. Add privacy-conscious analytics if appropriate.
5. Review pricing sources regularly.
