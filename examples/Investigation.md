# How much cobalt input is exposed in this EV scenario?

**Finding.** With a 50% reduction in DR Congo’s estimated mine output for 90 days, annual-equivalent exposure is **9.35%** of the cobalt mine-production reference base. A hypothetical 30-day buffer reduces this to **6.24%**. Both cases have the same immediate exposure of **37.93%**.

![OpenTrace scenario](../screenshots/Disruption-simulator.jpg)

## Evidence and scope

The [USGS 2025 cobalt chapter](https://pubs.usgs.gov/periodicals/mcs2025/mcs2025.pdf#page=67) estimates 2024 DR Congo production at 220,000 tonnes of contained cobalt and the world total at 290,000 tonnes. OpenTrace divides the first by the second to obtain 75.8621%. The series leaves about 2.76% of the base unassigned to individual economies. No unnamed production is allocated to DR Congo.

The selected EV uses an illustrative nickel-manganese-cobalt battery chain. The [IEA technology review](https://www.iea.org/reports/the-role-of-critical-minerals-in-clean-energy-transitions) supports the material role. The graph follows cobalt through cathode material, battery cells, the battery pack and the vehicle. The industrial use is documented. The actual origin of cobalt in a particular vehicle remains unknown.

## Calculation

| Input or output | No buffer | Assumed buffer |
|---|---:|---:|
| Mine output reduction | 50% | 50% |
| Duration | 90 days | 90 days |
| Buffer | 0 days | 30 days |
| Uncovered time | 90 days | 60 days |
| Immediate share exposed | 37.9310% | 37.9310% |
| Annual equivalent | 9.3529% | 6.2352% |

Immediate exposure equals the producer share times 0.5. Multiply the unrounded result by uncovered days divided by 365 for the annual equivalent. The difference is 3.1176 percentage points, or one third of the no-buffer exposure. The model assumes uniform daily production, no replacement supply and restoration at the end of the shock.

## Interpretation

The strongest evidence supports an exposure estimate for one mined input. Converting it to lost EVs would require supplier allocations, inventories, yields, timing and pack chemistry. An LFP vehicle could have a different dependency. This example makes no estimate of lost sales, prices or downtime. The practical follow-up is to verify battery chemistry and available inventory before drawing conclusions about a particular manufacturer.

## Reproduce

Import [Cobalt-investigation.json](Cobalt-investigation.json) through Settings. Open each case in Saved investigations. Inspect the producer and buffer controls, then run the calculation. The zero-buffer case is also provided as [PDF](EV-cobalt.pdf), [CSV](EV-cobalt.csv) and [JSON](EV-cobalt.json). The two investigation notes are confined to the backup.
