# Data methodology

## Scope and provenance

The evidence catalogue covers 45 selected records. These include distinct tables and chapters within some publications. The 19 production, processing, cultivation or capacity series contain 361 country-period observations. There are 34 importer-reported trade links and 27 environmental observations. The snapshot was assembled on 19 December 2026. The dates of the underlying data vary.

The four JSON files in data are reviewed extracts of public reports and tables. Publication precision is retained. Undated sources remain marked. Selection favours country observations with explicit units and reference periods. See DATA_SOURCES.md for exact source URLs, scope, units, transformation notes and limitations. The pages referred to in a method may be printed page numbers while the PDF link uses the viewer’s page number.

## Stages and country quantities

1. Match published countries and territories to ISO alpha-2 codes. Standardise variants such as Congo (Kinshasa) to CD. Retain reporting territories separately where the publisher does. Never split pooled regions into countries.
2. Keep a separate series for every material, processing stage, scope and unit. A quantity in tonnes of lithium content differs from lithium carbonate mass. Rare-earth mine production uses oxide equivalents. Refined magnet rare earths are a narrower measure. Aluminium figures describe primary metal. Silicon figures refer to silicon metal. The capacity series covers wafer fabrication across technology nodes.
3. USGS primary quantities use the unit in each chapter. Where a table uses thousands of metric tonnes, scale by 1,000 to tonnes. The coffee table retains thousands of 60 kg bags. Its labels use marketing-year starts. A year starting in 2024 is shown as 2024/25. A fixed-period country percentage is stored against a total of 100. A capacity share cannot be interpreted as a share of device output.
4. Omit aggregate “other” rows and withheld quantities from named shares. A blank, NA, W or long dash in the importer becomes null. Zero is used only for an explicit quantity. World totals retain their publisher’s exclusions, including withheld US production for lithium and silicon. Year-level estimate flags and named 2023 exceptions are retained.
5. The denominator is the larger of the reported total and sum of named rows. Reconcile only small overages from rounding. The build rejects named totals exceeding the published total by 3% or more. For 2024 natural graphite the named rows total 1,630,670 tonnes against a rounded 1,600,000 tonnes. Dividing China’s 1,270,000 by the named sum gives the displayed 77.9%. This is a derived share. See RISK_METHODOLOGY.md.
6. The history table calculates relative change as 100 × (later value / earlier value − 1). A missing value or zero baseline leaves change unavailable. For reported percentages this is relative growth in the share, distinct from percentage-point change.

The dashboard counts distinct graph inputs excluding two component or capacity nodes, positive geographic records, selected product profiles and scored series in the high band. The country count is the union of production, trade and documented roles. These counts describe the installed catalogue. Risk rankings count only positive series observations. Country names may vary slightly with browser locale data.

## Network and map

The 40 directed relationships across 34 nodes describe the use of an input in a component or process. Roles and company examples have separate sources. Each graph edge inherits the period, geography and evidence class of its source. A reference edge has qualitative support for the process. It does not specify a quantity or confirm a particular commercial relationship.

Traverse incoming edges to find a product’s dependencies. Reverse the direction to find reachable products for an input. A visited set removes repeat visits. Path enumeration retains multiple distinct routes, such as copper through both a motor and a cell. Degree centrality divides incoming plus outgoing links by the count of other nodes within the selected directed graph. Downstream reach counts unique descendants. Both results depend on graph coverage.

The map uses an equirectangular projection of Natural Earth country geometry. Most marker anchors use geographic centroids. Selected anchors are adjusted for large, fragmented or small territories. A marker’s colour reflects the stage of the largest included national share at that location, falling back to documented context or trade. Marker prominence also reflects the number of links, selection and large shares. It is not a proportional volume scale. The legend groups cultivation with mining and assembly with manufacturing.

The trade extract uses WITS/UN Comtrade reporter imports under the stated HS editions. Partner → reporter is the display direction. Mass stays in kg of the traded form. Microcircuit values use USD after conversion from thousands of dollars. No trade quantities are added to mine output. Arcs connect economy anchors and do not describe a transport itinerary. Qualitative links and numeric observations have separate filter settings.

## Environmental information

A record retains the product, optional resource, location, data vintage, unit, basis, stage, study boundary, publisher and interpretation. The reference case shown first is selected for context. It does not estimate an average product. Alternatives such as grid and renewable charging or NMC and LFP battery scenarios remain separate.

Only a single study’s internally compatible stage shares are applied to its own total. For the 61 kg CO₂e handset example, 79% production gives approximately 48.19 kg CO₂e. The shares are rounded and the reported end-of-life contribution below 1% is omitted. The software requires the included percentages to total 100 within 0.1 percentage point and rejects negative shares. It never combines water, emissions and energy into a synthetic score.

## Update procedure

The source files and compiler provide a repeatable manual refresh. No credentials or online services are needed at runtime.

1. Obtain the public table, record its title, issuer, reference period, publication date, retrieval date, URL, unit, scope, methods and exclusions. Create a new ID if scope or technology changes. Preserve prior snapshots under version control when updating historical work.
2. Update the appropriate data file. A series lists years, estimate flags and world totals with one parallel array per country. Double-check footnotes, estimate flags, values and duplicate records. For new periods update the source period and tests. For data retrieved on a later day, supply the source-specific retrieved field.
3. For bulk replacement of registered series, the optional tab-separated normalizer expects a header with five columns in this order, **series**, **year**, **country**, **value**, **unit**. Provide a WORLD row and named rows for each registered year. Name the exact stage using the series ID. Country codes, selected aliases and English names are recognised. Use the canonical unit, or its matched kg or kt scale for tonne series. Coffee also accepts 60 kg bags.
4. Run `npm run normalize -- input.tsv reviewed.json`. The command writes a new candidate file and refuses to overwrite an existing path. Review the candidate and merge it into the relevant series array. The importer does not fabricate source metadata or grant permission to reuse a publisher’s files.
5. Run `npm run check`, `npm test`, `npm run build` and `node --import tsx tools/catalogue.ts`. Check source links, country mappings and dashboard totals. Restart the local server and retain the updated application with the associated catalogue. The release tests include fixed edition checks which should change only after reviewing new data.


## How to read an observation

| Evidence class | How OpenTrace uses it |
|---|---|
| Reported | An issuer gives a quantity, trade value, country or process. Source dates and units stay attached. |
| Estimated | A source estimates a year, country, output share or modelled case. Check estimate markers, source classification and the study boundary. |
| Calculated | Country shares, changes, bounds, centrality and within-study stage equivalents are computed from the listed observations. |
| Inferred | Multi-step reachability describes a possible dependency. No actual purchaser is identified. |
| Illustrative | Selected severity, duration and buffer are adjustable scenario assumptions. |
| Unavailable | Missing quantities are omitted from denominators of named rows and displayed as unavailable where applicable. Aggregates and withheld rows are never turned into named producers. |

## Release checks and corrections

The [source register](DATA_SOURCES.md) links the 45 records and identifies each transformation. The compiler verifies references, calendar dates, metadata, units, distinct keys, valid country codes, named sums, non-negative measurements, percentage bounds and instrument-specific study units. It verifies the reporter, year and HS form for trade records. The graph must have unique directed pairs, explained edges and paths from its inputs to finished products. Cycles are invalid in this snapshot. A future recycling network would need a separately specified model.

The release review compared every one of the 34 bilateral values with the 11 WITS importer tables, checking the partner and reporting year. The [German HS 090111 table](https://wits.worldbank.org/trade/comtrade/en/country/DEU/year/2024/tradeflow/Imports/partner/ALL/product/090111) gives 185,002,000 kg for Vietnam. This replaces 185,003,000 kg in the earlier extract. Values in the US digital circuit table are multiplied by 1,000 to convert thousands of US dollars to dollars. Commodity kg, elemental tonnes, tonnes of oxide equivalent, USD and capacity percentages stay in separate series.

The catalogue flags any two adjacent, available quantities when one is at least twice the other and they differ. Eleven such changes were reviewed against the corresponding USGS 2025 tables, USDA coffee summary and Cobalt Institute refining table. This is a review prompt, with no statistical exclusion or automatic imputation. Published small bases can yield a large ratio. The release retains all eleven observations. Later revisions of tables may differ from these vintages.

Other checks included the cobalt and lithium mine totals, the four polysilicon shares, the IEA cell and magnet rare earth shares, Apple’s selected 128 GB handset, ICCT’s regional battery examples, TSMC water intensity and IEA PVPS rooftop and processing metrics. China’s refined nickel share is approximate. The two named producers cannot support an HHI score under the 20% rule. A [separate IEA discussion, p. 75](https://www.iea.org/files/0b32e014-f1c6-43f6-9c9f-ee9bfc8c2e65/Whatnextfortheglobalcarindustry.pdf#page=75) also describes the approximate Chinese share.

Some direct document links did not open in the review environment, including several PDFs and the lithium-water DOI. Indexed extracts enabled selected checks. This review does not certify every country-year cell, the 22.9 m³ water allocation or continued publisher availability. The source register records the original snapshot and any source-specific retrieval dates. Undated publication metadata remains explicit.
