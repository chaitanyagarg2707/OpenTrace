# Risk and disruption methodology

## What the score measures

The score answers one question. How concentrated is a particular production, processing or capacity measure across the economies named by its publisher? Geographic concentration receives **100% weight**. The score is a descriptive screen. The available records do not support country safety ratings, predictive failure probabilities, causal estimates or firm-level procurement risk weights.

For each series and period, let B equal the larger of its published total and sum of named quantities. A named country’s percentage share is sᵢ = 100 × qᵢ / B. The unassigned percentage is r = 100 − Σsᵢ. Calculations retain full precision until display.

| Measure | Calculation | Interpretation |
|---|---|---|
| Lower HHI | Σsᵢ² | Known contribution, with the residual dispersed in the limit |
| Upper HHI | Σsᵢ² + r² | Residual treated as a single additional producer |
| Score range | HHI bounds divided by 100 | Scale from 0 to 100, with 100 representing one producer |
| Effective number | 10,000 / HHI | Number of equal-sized producers that would give the same concentration |

Bounds assume residual output belongs to other producers. They do not model survey error, rounding uncertainty or production deliberately excluded from the source universe. Published totals can exclude withheld US quantities. For named sums above a rounded world total, normalising to that sum avoids shares exceeding 100% in aggregate.

The screen withholds a score where more than 20% of the reference base lacks named observations. This is an explicit coverage choice. At 20% the residual alone can widen the score by four points. Above this tolerance the known-contribution bar can still be displayed with the numerical score marked unavailable.

| Band | Rule |
|---|---|
| High | Lower score at least 50 |
| Moderate | Lower score at least 25 and upper score below 50 |
| Lower | Upper score below 25 |
| Uncertain | Bounds cross a threshold or the coverage rule fails |

The breakpoints equal the concentration of two and four equal producers. They are interpretive choices for this application. They have no regulatory status. For example, two 50% producers give HHI 5,000 and a score of 50. A sole quantified 80% producer gives HHI 6,400–6,800 and a score of 64–68.

## Reading the views

- **Concentration watch** shows the largest reported shares for mining and crops, or other stages if no such series exists. Coral indicates a leading share of at least 70%, amber at least 50% and teal below 50%. These are display cues for single-country share. HHI bands use the full distribution.
- **Product screening** highlights the stage with the largest usable lower bound. It does not average feeds, outputs and different production years. The comparison bars use each selected product’s highest lower bound and present the range beside it.
- **Country ranking** counts the number of selected series for which an economy has positive named production or capacity, using the latest period of each. Ties favour economies leading more series. The heatmap shows per-series percentage shares for up to six such economies. Missing figures are left blank with a dash.
- **Supplier evidence** includes named company examples and the OECD’s approximate combined foundry share. Individual supplier shares and corporate ownership data are incomplete. An HHI by firm would require a consistently defined market and non-overlapping supplier shares.
- **Alternative producers** are other reported origins ordered by observed size. For trade they are other named partners in the same importer and commodity record. Availability, grade, capacity, certification, pricing and contract compatibility require separate evidence.

## Scenario engine

A scenario selects one product, one registered production or capacity series and an economy, or one import relationship. The input must have a directed path to the product. The duration is 1–365 days, severity is 0–100% and the illustrative buffer is 0–365 days. Temporary shutdown fixes severity at 100%.

Let s be the selected share of the series base, expressed as a fraction. For a bilateral shock s = 1 within the specific link. Let f be severity as a fraction, d duration and b buffer days.

- Immediate exposed fraction = s × f.
- Uncovered days = max(0, d − b).
- Annual equivalent fraction = s × f × uncovered days / 365.
- Bilateral quantity equivalent = annual fraction × observed link amount, in its original mass or currency unit.

The model assumes a uniform daily rate, a buffer covering the affected stream first, no substitute output during the shock and immediate restoration after it. This is a deliberately simple stress test. A trade figure in USD is a reference trade value exposed under these assumptions. It cannot establish financial loss. A capacity shock describes exposure of reference capacity.

For an electric vehicle with an NMC-type pack, DR Congo’s 2024 cobalt mine estimate is 220,000 of 290,000 tonnes (USGS, usgs-cobalt). A 50% reduction over 90 days with no buffer exposes 37.93% of the input base during the event and 9.35% on a 365-day basis. The direct downstream node is cathode material. Cells, packs and cars are indirectly connected. Applying the 9.35% to car production would require evidence about actual sourcing, inventories, yields, recovery and alternative chemistries that is absent here.

The inputs and outputs of the worked case are included in examples/EV-cobalt.json. The model is deterministic. Changing an input clears the previous result until the scenario is run again.


## Release interpretation checks

The latest snapshot has 18 eligible series and eight in the High band. In refined nickel the named estimates are 43% and about 30%, leaving 27% unresolved. The API exposes the underlying lower and upper HHI contributions for inspection, with score set to null, usable set to false and band set to Uncertain. Reports and the interface withhold that numerical score. A tolerance of 10⁻¹⁰ percentage points accommodates floating-point noise at the 20% threshold. Rankings put eligible series first, then sort by descending lower bound and English series ID for ties.

The risk band selector narrows the matrix. The summary and country heatmap continue to describe the product scope. Map concentration filters apply only to numeric production or capacity series. Historical resource selections use that year for the selected series. A comparison identifies the period and the stage producing its maximum. Different stages can have the same geographic score while representing different units, technologies and vintages.

Only positive named quantities are selectable as producer shocks. No shock is assigned to an unallocated pool. A known producer remains selectable when the overall series fails the HHI coverage screen. Switching from an output reduction to a shutdown preserves the selected series and stage. For a bilateral restriction, 100% denotes that one reported flow across all uses. The graph starts at the selected stage, and its downstream links do not quantify commercial dependence.

The paired [example](examples/Cobalt-investigation.json) uses the same inputs with buffers of zero and 30 days. The annual equivalents are 9.3529% and 6.2352%. The 3.1176 percentage point difference is calculated before rounding and reflects only the buffer assumption.
