// src/server.ts
import { DatabaseSync } from "node:sqlite";
import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

// data/network.json
var network_default = {
  sources: [
    {
      id: "usgs-mobile",
      title: "A world of minerals in your mobile device",
      publisher: "U.S. Geological Survey",
      date: "2016-09-15",
      period: "2016",
      url: "https://pubs.usgs.gov/gip/0167/gip167.pdf",
      metric: "Selected mineral uses in electronics",
      scope: "Global technology examples",
      method: "USGS GIP 167, functional description of components.",
      limitations: "Examples vary by model and year. Recycled content and material grades differ.",
      kind: "Published research"
    },
    {
      id: "apple-in",
      title: "Apple celebrates more than 25 years in India",
      publisher: "Apple",
      date: "2023-04",
      period: "2017\u20132023",
      url: "https://www.apple.com/in/newsroom/2023/04/apple-celebrates-more-than-25-years-in-india/",
      metric: "iPhone assembly presence",
      scope: "India",
      method: "Manufacturer statement about local assembly.",
      limitations: "No shipment, supplier allocation or market share is inferred.",
      kind: "Company disclosure"
    },
    {
      id: "iea-min",
      title: "The Role of Critical Minerals in Clean Energy Transitions",
      publisher: "IEA",
      date: "2021",
      period: "2021",
      url: "https://www.iea.org/reports/the-role-of-critical-minerals-in-clean-energy-transitions",
      metric: "Material roles, environmental pressures and design alternatives",
      scope: "Global",
      method: "Technology review, especially p. 90 on motors and cells, and the chapter on responsible development.",
      limitations: "Chemistry and design determine the actual bill of materials. Environmental pressures depend on the site.",
      kind: "Published research"
    },
    {
      id: "iea-ev",
      title: "Global EV Outlook 2025",
      publisher: "IEA",
      date: "2025-05-14",
      period: "2024\u20132025",
      url: "https://www.iea.org/reports/global-ev-outlook-2025",
      metric: "Electric car and battery production examples",
      scope: "Global",
      method: "Production and trade chapters, electric vehicle batteries and technology case studies.",
      limitations: "Examples include several types of electric car and battery. No supplier contracts are inferred.",
      kind: "Published research"
    },
    {
      id: "iea-pv",
      title: "Solar PV Global Supply Chains",
      publisher: "IEA",
      date: "2022-07-07",
      period: "2021\u20132022",
      url: "https://www.iea.org/reports/solar-pv-global-supply-chains/executive-summary",
      metric: "Solar value chain stages and electricity demand",
      scope: "Global",
      method: "Manufacturing chain analysis for crystalline silicon, including concentration and process energy.",
      limitations: "The technology and production landscape can change. Plant-specific carbon intensity is unknown.",
      kind: "Published research"
    },
    {
      id: "doe-pv",
      title: "Solar Photovoltaic Manufacturing Basics",
      publisher: "U.S. Department of Energy",
      date: "Undated",
      period: "Process description",
      url: "https://www.energy.gov/cmei/systems/solar-photovoltaic-manufacturing-basics",
      metric: "Materials and processes in a module",
      scope: "Crystalline silicon technology",
      method: "Process description from polysilicon to module assembly.",
      limitations: "Thin films and other cell architectures follow different paths.",
      kind: "Official guidance"
    },
    {
      id: "oecd-chip",
      title: "Mapping the semiconductor value chain",
      publisher: "OECD",
      date: "2025-06-24",
      period: "2022\u20132025",
      url: "https://www.oecd.org/en/publications/mapping-the-semiconductor-value-chain_4154cdbf-en.html",
      metric: "Foundries, wafer supply, design and packaging",
      scope: "Global",
      method: "Industry structure and examples in chapter 2 and figure 2.3. Five named foundries represent approximately 80% of foundry sales in the study.",
      limitations: "The combined share is specific to foundry sales. It cannot identify individual sourcing or leading-node capacity.",
      kind: "Published research"
    },
    {
      id: "fao-beans",
      title: "Arabica coffee manual for Lao PDR \xB7 Processing",
      publisher: "FAO",
      date: "2005-08",
      period: "2005",
      url: "https://www.fao.org/4/ae939e/ae939e08.htm",
      metric: "From cherry to exportable beans",
      scope: "Laos, Arabica example",
      method: "Agricultural manual describing processing, grading, storage and transport.",
      limitations: "A reference process. Regional practices and varieties differ.",
      kind: "Official guidance"
    },
    {
      id: "nca",
      title: "Lifecycle of Coffee",
      publisher: "National Coffee Association",
      date: "Undated",
      period: "Process description",
      url: "https://www.aboutcoffee.org/origins/lifecycle-of-coffee/",
      metric: "Cultivation, processing and roasting",
      scope: "Global overview",
      method: "Industry description of alternative production practices.",
      limitations: "No farm-specific volumes, origin trace or roast yield.",
      kind: "Industry guidance"
    }
  ],
  products: [
    {
      id: "phone",
      name: "Smartphone",
      sector: "Electronics",
      overview: "Follow the minerals in a mobile device through its circuit board, speaker, battery and processor to handset assembly.",
      boundary: "A representative handset with a lithium-ion cell. The assembly example covers Apple in India. Models use different metals and battery chemistries. Recycled cobalt and aluminium can decouple a handset from primary output.",
      gap: "A mine cannot be assigned to a particular handset. Assembly volumes, retail routes and recycled shares vary.",
      concern: "A shortage of suitable capacitors or processors can hold up assembly even when other materials are available.",
      source: "usgs-mobile"
    },
    {
      id: "ev",
      name: "Electric vehicle",
      sector: "Transport",
      overview: "Trace a battery electric car with a nickel-based lithium-ion pack and a permanent-magnet drive motor.",
      boundary: "Selected inputs to a passenger car with an NMC-type battery. LFP batteries can avoid nickel and cobalt. Induction motors can avoid rare-earth magnets.",
      gap: "Actual pack chemistry, contracts, inventory, logistics and vehicle-specific material quantities are unknown.",
      concern: "A constrained cathode input can affect the pack. An alternative cell chemistry may require a vehicle redesign.",
      source: "iea-min"
    },
    {
      id: "battery",
      name: "Lithium-ion battery",
      sector: "Energy storage",
      overview: "Explore how metal compounds, conductive graphite and current collectors become cells and a battery pack.",
      boundary: "Illustrative nickel manganese cobalt oxide (NMC) pack with natural graphite. The model covers selected inputs only. Synthetic graphite and LFP are alternatives in some designs.",
      gap: "No factory sourcing, conversion yields, manganese production or grade-specific inventories are modelled.",
      concern: "Access to mined material alone cannot guarantee battery-grade chemicals or qualified cells.",
      source: "iea-min"
    },
    {
      id: "solar",
      name: "Solar panel",
      sector: "Renewable energy",
      overview: "Follow the crystalline silicon route from purification through wafer slicing, solar cell fabrication and module assembly.",
      boundary: "A framed, crystalline silicon module with copper interconnects. Thin-film panels have a different chain.",
      gap: "No brand-level sourcing, glass production, installation route or panel-specific recycled content.",
      concern: "Disruptions at purification and wafer production can affect multiple module makers.",
      source: "doe-pv"
    },
    {
      id: "chip",
      name: "Semiconductor",
      sector: "Electronics",
      overview: "Explore the silicon wafer, chip design, fabrication, packaging and testing needed to produce an integrated circuit.",
      boundary: "A general silicon device. Fabrication capacity spans different technologies. Bulk silicon statistics include uses outside electronics.",
      gap: "No process-node allocation, equipment qualification, customer contracts or fab-level utilisation.",
      concern: "Available capacity may be incompatible with a chip design, even at another established foundry.",
      source: "oecd-chip"
    },
    {
      id: "coffee",
      name: "Coffee",
      sector: "Agriculture",
      overview: "Follow a coffee harvest from cherries through processing, grading, trade and roasting.",
      boundary: "An example washed coffee chain. Output is reported in green bean equivalents. Some beans are dry processed or roasted at origin.",
      gap: "No individual farms, certification status, container routes, roast losses or brand purchases are assigned.",
      concern: "Quality, variety and harvest season can limit substitution between producing countries.",
      source: "fao-beans"
    }
  ],
  materials: [
    [
      "lithium",
      "Lithium",
      "Cathode chemistry",
      "Brine and rock extraction have different water and energy needs.",
      "Changing from NMC to LFP retains lithium demand.",
      "iea-min"
    ],
    [
      "cobalt",
      "Cobalt",
      "Cathode stabilisation",
      "Mining waste and metal recovery require site-specific assessment.",
      "LFP can remove cobalt from the cathode.",
      "iea-min"
    ],
    [
      "nickel",
      "Nickel",
      "Nickel-rich cathodes",
      "Ore grade and processing energy influence emissions.",
      "LFP cathodes use no nickel.",
      "iea-min"
    ],
    [
      "copper",
      "Copper",
      "Electrical conductors and collectors",
      "Mine waste, water use and recovery are relevant to primary supply.",
      "Check conductor specifications before assuming interchangeability.",
      "iea-min"
    ],
    [
      "graphite",
      "Natural graphite",
      "Anode material",
      "Mining waste and purification energy depend on process.",
      "Synthetic graphite is another anode input. Its production is excluded here.",
      "iea-min"
    ],
    [
      "rare",
      "Rare earths",
      "Magnets in motors and speakers",
      "Separation creates waste streams that require treatment.",
      "Induction motors can avoid permanent magnets.",
      "iea-min"
    ],
    [
      "tin",
      "Tin",
      "Solder and display coatings",
      "Review mining waste and end-of-life recovery.",
      "No qualified solder substitute is assessed.",
      "usgs-mobile"
    ],
    [
      "tantalum",
      "Tantalum",
      "Capacitors",
      "Assess mine waste and component recovery separately.",
      "No capacitor redesign is assumed.",
      "usgs-mobile"
    ],
    [
      "aluminium",
      "Aluminium",
      "Battery enclosures and panel frames",
      "Check electricity supply and recycled content when assessing smelting.",
      "Recovered metal can reduce demand for primary metal where specifications permit.",
      "iea-min"
    ],
    [
      "silicon",
      "Silicon",
      "Feedstock for high-purity silicon",
      "Smelting and purification energy vary by process.",
      "Bulk silicon is not a substitute for wafer-grade material.",
      "oecd-chip"
    ],
    [
      "polysilicon",
      "Polysilicon",
      "Crystalline wafers",
      "Purification and ingot production are energy intensive.",
      "Thin-film PV uses a different production route.",
      "doe-pv"
    ],
    [
      "beans",
      "Coffee beans",
      "Green coffee for roasting",
      "Wet processing needs water and management of waste streams.",
      "Other origins may differ in variety and quality.",
      "fao-beans"
    ],
    [
      "cells",
      "Battery cells",
      "Storage modules",
      "Assess energy, yield and cell lifetime together.",
      "Qualification depends on chemistry and pack architecture.",
      "iea-ev"
    ],
    [
      "chips",
      "Wafer fabrication",
      "Integrated circuits",
      "Water per wafer layer and electricity vary by technology.",
      "Process technology and packaging must match the design.",
      "oecd-chip"
    ]
  ],
  components: [
    [
      "board",
      "Circuit board",
      "Manufacturing"
    ],
    [
      "speaker",
      "Speaker magnets",
      "Manufacturing"
    ],
    [
      "mobilecell",
      "Handset cell",
      "Manufacturing"
    ],
    [
      "cathode",
      "Cathode material",
      "Processing"
    ],
    [
      "anode",
      "Anode material",
      "Processing"
    ],
    [
      "motor",
      "Electric motor",
      "Manufacturing"
    ],
    [
      "wafer",
      "Silicon wafer",
      "Processing"
    ],
    [
      "pvcell",
      "Solar cell",
      "Manufacturing"
    ],
    [
      "design",
      "Chip design",
      "Design"
    ],
    [
      "test",
      "Packaging and test",
      "Manufacturing"
    ],
    [
      "cherries",
      "Coffee cherries",
      "Cultivation"
    ],
    [
      "milling",
      "Drying and milling",
      "Processing"
    ],
    [
      "shipment",
      "Green bean transport",
      "Trade"
    ],
    [
      "roast",
      "Roasting",
      "Manufacturing"
    ]
  ],
  edges: [
    [
      "copper",
      "board",
      "usgs-mobile",
      "Conductive connections"
    ],
    [
      "tantalum",
      "board",
      "usgs-mobile",
      "Capacitors"
    ],
    [
      "tin",
      "board",
      "usgs-mobile",
      "Solder"
    ],
    [
      "board",
      "phone",
      "usgs-mobile",
      "Electronics integration"
    ],
    [
      "rare",
      "speaker",
      "usgs-mobile",
      "Permanent magnets"
    ],
    [
      "speaker",
      "phone",
      "usgs-mobile",
      "Audio hardware"
    ],
    [
      "lithium",
      "mobilecell",
      "usgs-mobile",
      "Cathode"
    ],
    [
      "graphite",
      "mobilecell",
      "usgs-mobile",
      "Anode"
    ],
    [
      "mobilecell",
      "phone",
      "usgs-mobile",
      "Power supply"
    ],
    [
      "chip",
      "phone",
      "oecd-chip",
      "Application processor"
    ],
    [
      "nickel",
      "cathode",
      "iea-min",
      "Selected NMC chemistry"
    ],
    [
      "cobalt",
      "cathode",
      "iea-min",
      "Selected NMC chemistry"
    ],
    [
      "lithium",
      "cathode",
      "iea-min",
      "Lithium compounds"
    ],
    [
      "graphite",
      "anode",
      "iea-min",
      "Graphitic carbon"
    ],
    [
      "anode",
      "cells",
      "iea-min",
      "Negative electrode"
    ],
    [
      "cathode",
      "cells",
      "iea-min",
      "Positive electrode"
    ],
    [
      "copper",
      "cells",
      "iea-min",
      "Current collector"
    ],
    [
      "cells",
      "battery",
      "iea-min",
      "Cell integration"
    ],
    [
      "aluminium",
      "battery",
      "iea-min",
      "Pack housing"
    ],
    [
      "battery",
      "ev",
      "iea-min",
      "Traction pack"
    ],
    [
      "rare",
      "motor",
      "iea-min",
      "Permanent magnets"
    ],
    [
      "copper",
      "motor",
      "iea-min",
      "Motor windings"
    ],
    [
      "motor",
      "ev",
      "iea-min",
      "Propulsion"
    ],
    [
      "silicon",
      "polysilicon",
      "oecd-chip",
      "Purification"
    ],
    [
      "polysilicon",
      "wafer",
      "oecd-chip",
      "Ingot growth and slicing"
    ],
    [
      "wafer",
      "chips",
      "oecd-chip",
      "Circuit fabrication"
    ],
    [
      "design",
      "chips",
      "oecd-chip",
      "Process-specific layout"
    ],
    [
      "chips",
      "test",
      "oecd-chip",
      "Dicing and packaging"
    ],
    [
      "test",
      "chip",
      "oecd-chip",
      "Tested device"
    ],
    [
      "wafer",
      "pvcell",
      "doe-pv",
      "Solar-grade wafer processing"
    ],
    [
      "pvcell",
      "solar",
      "doe-pv",
      "Joined cell strings"
    ],
    [
      "copper",
      "solar",
      "doe-pv",
      "Interconnect ribbons"
    ],
    [
      "aluminium",
      "solar",
      "doe-pv",
      "Frame"
    ],
    [
      "cherries",
      "milling",
      "fao-beans",
      "Harvest and process"
    ],
    [
      "milling",
      "beans",
      "fao-beans",
      "Grade green beans"
    ],
    [
      "beans",
      "shipment",
      "fao-beans",
      "Storage and transport"
    ],
    [
      "shipment",
      "roast",
      "nca",
      "Receive green beans"
    ],
    [
      "roast",
      "coffee",
      "nca",
      "Roasted coffee"
    ],
    [
      "cobalt",
      "mobilecell",
      "env-apple",
      "Cobalt in a handset battery, including recycled supply"
    ],
    [
      "aluminium",
      "phone",
      "env-apple",
      "Enclosure metal, including recycled supply"
    ]
  ],
  roles: [
    [
      "IN",
      "phone",
      "Assembly",
      "Apple iPhone assembly example",
      "apple-in"
    ],
    [
      "CN",
      "ev",
      "Assembly",
      "Electric car production",
      "iea-ev"
    ],
    [
      "US",
      "ev",
      "Assembly",
      "Electric car production",
      "iea-ev"
    ],
    [
      "MX",
      "ev",
      "Assembly",
      "Electric car production",
      "iea-ev"
    ],
    [
      "JP",
      "wafer",
      "Processing",
      "Silicon wafer supply",
      "oecd-chip"
    ],
    [
      "KR",
      "wafer",
      "Processing",
      "Silicon wafer supply",
      "oecd-chip"
    ],
    [
      "TW",
      "wafer",
      "Processing",
      "Silicon wafer supply",
      "oecd-chip"
    ],
    [
      "CN",
      "solar",
      "Assembly",
      "Solar module assembly",
      "iea-pv"
    ],
    [
      "US",
      "cells",
      "Manufacturing",
      "Battery cell production",
      "iea-ev"
    ],
    [
      "KR",
      "cells",
      "Manufacturing",
      "Battery cell production",
      "iea-ev"
    ],
    [
      "JP",
      "cells",
      "Manufacturing",
      "Battery cell production",
      "iea-ev"
    ],
    [
      "LA",
      "milling",
      "Processing",
      "Arabica processing example",
      "fao-beans"
    ]
  ],
  companies: [
    [
      "Apple",
      "phone",
      "Assembly in India",
      "apple-in"
    ],
    [
      "CATL",
      "cells",
      "Shenxing battery example",
      "iea-ev"
    ],
    [
      "BYD",
      "ev",
      "Electric vehicle platform example",
      "iea-ev"
    ],
    [
      "TSMC",
      "chips",
      "Chip foundry",
      "oecd-chip"
    ],
    [
      "UMC",
      "chips",
      "Chip foundry",
      "oecd-chip"
    ],
    [
      "SMIC",
      "chips",
      "Chip foundry",
      "oecd-chip"
    ],
    [
      "GlobalFoundries",
      "chips",
      "Chip foundry",
      "oecd-chip"
    ],
    [
      "Hua Hong",
      "chips",
      "Chip foundry",
      "oecd-chip"
    ]
  ]
};

// data/minerals.json
var minerals_default = {
  sources: [
    {
      id: "usgs-lithium",
      title: "Mineral Commodity Summaries 2025 \xB7 Lithium",
      publisher: "U.S. Geological Survey",
      date: "2025-03",
      period: "2023\u20132024",
      url: "https://pubs.usgs.gov/periodicals/mcs2025/mcs2025.pdf#page=115",
      metric: "Mine output, contained lithium",
      unit: "t Li",
      scope: "World excluding the United States",
      method: "USGS Mineral Commodity Summaries 2025, version 1.2, printed p. 111. Transcribed country and rounded world production for the two years. Reported metric tonnes retained.",
      limitations: "2024 is estimated. World totals are rounded. US production is withheld and excluded from the total. Values measure lithium content. Lithium carbonate equivalent would use a different basis. Estimates for 2023 include BR, CA, CN, NA, PT, ZW.",
      kind: "Official estimate",
      retrieved: "2026-12-19"
    },
    {
      id: "usgs-cobalt",
      title: "Mineral Commodity Summaries 2025 \xB7 Cobalt",
      publisher: "U.S. Geological Survey",
      date: "2025-03",
      period: "2023\u20132024",
      url: "https://pubs.usgs.gov/periodicals/mcs2025/mcs2025.pdf#page=67",
      metric: "Mine output, contained cobalt",
      unit: "t Co",
      scope: "Worldwide",
      method: "USGS Mineral Commodity Summaries 2025, version 1.2, printed p. 63. Transcribed country and rounded world production for the two years. Reported metric tonnes retained.",
      limitations: "2024 is estimated. World totals are rounded. Mine output does not establish where cobalt was refined. New Caledonia is a separate reporting territory.",
      kind: "Official estimate",
      retrieved: "2026-12-19"
    },
    {
      id: "usgs-nickel",
      title: "Mineral Commodity Summaries 2025 \xB7 Nickel",
      publisher: "U.S. Geological Survey",
      date: "2025-03",
      period: "2023\u20132024",
      url: "https://pubs.usgs.gov/periodicals/mcs2025/mcs2025.pdf#page=129",
      metric: "Mine output, contained nickel",
      unit: "t Ni",
      scope: "Worldwide",
      method: "USGS Mineral Commodity Summaries 2025, version 1.2, printed p. 125. Transcribed country and rounded world production for the two years. Reported metric tonnes retained.",
      limitations: "2024 is estimated. World totals are rounded. The series covers all nickel grades. It cannot isolate battery-grade output. New Caledonia is reported separately. Estimates for 2023 include CN, PH.",
      kind: "Official estimate",
      retrieved: "2026-12-19"
    },
    {
      id: "usgs-copper",
      title: "Mineral Commodity Summaries 2025 \xB7 Copper",
      publisher: "U.S. Geological Survey",
      date: "2025-03",
      period: "2023\u20132024",
      url: "https://pubs.usgs.gov/periodicals/mcs2025/mcs2025.pdf#page=69",
      metric: "Mine output and refinery production in separate columns, contained copper",
      unit: "t Cu",
      scope: "Worldwide",
      method: "USGS Mineral Commodity Summaries 2025, version 1.2, printed p. 65. Transcribed country and rounded world production for the two years. Multiplied thousand tonnes by 1,000.",
      limitations: "2024 is estimated. World totals are rounded. Mining and refining are separate series. The 2023 mine figures for Kazakhstan and Russia and the refinery figure for Russia are estimated.",
      kind: "Official estimate",
      retrieved: "2026-12-19"
    },
    {
      id: "usgs-graphite",
      title: "Mineral Commodity Summaries 2025 \xB7 Graphite (Natural)",
      publisher: "U.S. Geological Survey",
      date: "2025-03",
      period: "2023\u20132024",
      url: "https://pubs.usgs.gov/periodicals/mcs2025/mcs2025.pdf#page=89",
      metric: "Natural graphite mine output",
      unit: "t graphite",
      scope: "Worldwide",
      method: "USGS Mineral Commodity Summaries 2025, version 1.2, printed p. 85. Transcribed country and rounded world production for the two years. Reported metric tonnes retained.",
      limitations: "2024 is estimated. World totals are rounded. Includes natural graphite across grades. Synthetic graphite and downstream anode processing are outside this series. Estimates for 2023 include KP, MG, MZ, RU, TZ. Country entries exceed both rounded totals.",
      kind: "Official estimate",
      retrieved: "2026-12-19"
    },
    {
      id: "usgs-rare",
      title: "Mineral Commodity Summaries 2025 \xB7 Rare Earths",
      publisher: "U.S. Geological Survey",
      date: "2025-03",
      period: "2023\u20132024",
      url: "https://pubs.usgs.gov/periodicals/mcs2025/mcs2025.pdf#page=149",
      metric: "Mined rare earths in oxide equivalent",
      unit: "t REO",
      scope: "Worldwide",
      method: "USGS Mineral Commodity Summaries 2025, version 1.2, printed p. 145. Transcribed country and rounded world production for the two years. Reported metric tonnes retained.",
      limitations: "2024 is estimated. World totals are rounded. China reports a production quota excluding undocumented output. Estimates for AU, MM, MG, MY, NG, TH and VN use Chinese import records for both years. This aggregate cannot isolate magnet-grade materials. Country entries exceed the rounded 2024 total.",
      kind: "Official estimate",
      retrieved: "2026-12-19"
    },
    {
      id: "usgs-tin",
      title: "Mineral Commodity Summaries 2025 \xB7 Tin",
      publisher: "U.S. Geological Survey",
      date: "2025-03",
      period: "2023\u20132024",
      url: "https://pubs.usgs.gov/periodicals/mcs2025/mcs2025.pdf#page=189",
      metric: "Mine output, contained tin",
      unit: "t Sn",
      scope: "Worldwide",
      method: "USGS Mineral Commodity Summaries 2025, version 1.2, printed p. 185. Transcribed country and rounded world production for the two years. Reported metric tonnes retained.",
      limitations: "2024 is estimated. World totals are rounded. These figures represent contained tin. Solder production and the share available for electronics are unknown. Estimates for 2023 include MM, CN, CD, ID, LA, NG, RU, RW, VN.",
      kind: "Official estimate",
      retrieved: "2026-12-19"
    },
    {
      id: "usgs-tantalum",
      title: "Mineral Commodity Summaries 2025 \xB7 Tantalum",
      publisher: "U.S. Geological Survey",
      date: "2025-03",
      period: "2023\u20132024",
      url: "https://pubs.usgs.gov/periodicals/mcs2025/mcs2025.pdf#page=181",
      metric: "Mine output, contained tantalum",
      unit: "t Ta",
      scope: "Worldwide",
      method: "USGS Mineral Commodity Summaries 2025, version 1.2, printed p. 177. Transcribed country and rounded world production for the two years. Reported metric tonnes retained.",
      limitations: "2024 is estimated. World totals are rounded. Mine production alone cannot verify an individual capacitor\u2019s origin. Estimates for 2023 include BI, CN, CD, ET, NG, RU, RW.",
      kind: "Official estimate",
      retrieved: "2026-12-19"
    },
    {
      id: "usgs-aluminium",
      title: "Mineral Commodity Summaries 2025 \xB7 Aluminum",
      publisher: "U.S. Geological Survey",
      date: "2025-03",
      period: "2023\u20132024",
      url: "https://pubs.usgs.gov/periodicals/mcs2025/mcs2025.pdf#page=37",
      metric: "Primary aluminium smelter output",
      unit: "t Al",
      scope: "Worldwide",
      method: "USGS Mineral Commodity Summaries 2025, version 1.2, printed p. 33. Transcribed country and rounded world production for the two years. Multiplied thousand tonnes by 1,000.",
      limitations: "2024 is estimated. World totals are rounded. Primary metal production only. Bauxite mining, alumina refining and recycled aluminium use different boundaries. Estimates for 2023 include CA, IS, IN, MY, NO, RU.",
      kind: "Official estimate",
      retrieved: "2026-12-19"
    },
    {
      id: "usgs-silicon",
      title: "Mineral Commodity Summaries 2025 \xB7 Silicon",
      publisher: "U.S. Geological Survey",
      date: "2025-03",
      period: "2023\u20132024",
      url: "https://pubs.usgs.gov/periodicals/mcs2025/mcs2025.pdf#page=165",
      metric: "Metallurgical silicon metal production by silicon content",
      unit: "t Si",
      scope: "World excluding the United States",
      method: "USGS Mineral Commodity Summaries 2025, version 1.2, printed p. 161. Transcribed country and rounded world production for the two years. Multiplied thousand tonnes by 1,000.",
      limitations: "2024 is estimated. World totals are rounded. US production is withheld and excluded. The silicon metal column excludes ferrosilicon. This upstream measure cannot identify solar or semiconductor grade output.",
      kind: "Official estimate",
      retrieved: "2026-12-19"
    }
  ],
  series: [
    {
      id: "lithium",
      material: "lithium",
      stage: "Extraction",
      source: "usgs-lithium",
      unit: "t Li",
      years: [
        2023,
        2024
      ],
      estimated: [
        false,
        true
      ],
      totals: [
        204e3,
        24e4
      ],
      rows: {
        AR: [
          8630,
          18e3
        ],
        AU: [
          91700,
          88e3
        ],
        BR: [
          5260,
          1e4
        ],
        CA: [
          3240,
          4300
        ],
        CL: [
          41400,
          49e3
        ],
        CN: [
          35700,
          41e3
        ],
        NA: [
          2700,
          2700
        ],
        PT: [
          380,
          380
        ],
        ZW: [
          14900,
          22e3
        ]
      },
      note: "US production is withheld and excluded from the total. Values measure lithium content. Lithium carbonate equivalent would use a different basis. Estimates for 2023 include BR, CA, CN, NA, PT, ZW.",
      estimated2023: [
        "BR",
        "CA",
        "CN",
        "NA",
        "PT",
        "ZW"
      ]
    },
    {
      id: "cobalt",
      material: "cobalt",
      stage: "Extraction",
      source: "usgs-cobalt",
      unit: "t Co",
      years: [
        2023,
        2024
      ],
      estimated: [
        false,
        true
      ],
      totals: [
        238e3,
        29e4
      ],
      rows: {
        US: [
          500,
          300
        ],
        AU: [
          5220,
          3600
        ],
        CA: [
          4220,
          4500
        ],
        CD: [
          175e3,
          22e4
        ],
        CU: [
          3300,
          3500
        ],
        ID: [
          19e3,
          28e3
        ],
        MG: [
          4e3,
          2600
        ],
        NC: [
          2570,
          1500
        ],
        PG: [
          3070,
          2800
        ],
        PH: [
          3800,
          3800
        ],
        RU: [
          8700,
          8700
        ],
        TR: [
          2500,
          2700
        ]
      },
      note: "Mine output does not establish where cobalt was refined. New Caledonia is a separate reporting territory."
    },
    {
      id: "nickel",
      material: "nickel",
      stage: "Extraction",
      source: "usgs-nickel",
      unit: "t Ni",
      years: [
        2023,
        2024
      ],
      estimated: [
        false,
        true
      ],
      totals: [
        375e4,
        37e5
      ],
      rows: {
        US: [
          16400,
          8e3
        ],
        AU: [
          149e3,
          11e4
        ],
        BR: [
          82700,
          77e3
        ],
        CA: [
          159e3,
          19e4
        ],
        CN: [
          117e3,
          12e4
        ],
        ID: [
          203e4,
          22e5
        ],
        NC: [
          231e3,
          11e4
        ],
        PH: [
          413e3,
          33e4
        ],
        RU: [
          21e4,
          21e4
        ]
      },
      note: "The series covers all nickel grades. It cannot isolate battery-grade output. New Caledonia is reported separately. Estimates for 2023 include CN, PH.",
      estimated2023: [
        "CN",
        "PH"
      ]
    },
    {
      id: "copper",
      material: "copper",
      stage: "Extraction",
      source: "usgs-copper",
      unit: "t Cu",
      years: [
        2023,
        2024
      ],
      estimated: [
        false,
        true
      ],
      totals: [
        226e5,
        23e6
      ],
      rows: {
        US: [
          113e4,
          11e5
        ],
        AU: [
          778e3,
          8e5
        ],
        CA: [
          5e5,
          45e4
        ],
        CL: [
          525e4,
          53e5
        ],
        CN: [
          182e4,
          18e5
        ],
        CD: [
          293e4,
          33e5
        ],
        IN: [
          27e3,
          3e4
        ],
        ID: [
          907e3,
          11e5
        ],
        KZ: [
          74e4,
          74e4
        ],
        MX: [
          699e3,
          7e5
        ],
        PE: [
          276e4,
          26e5
        ],
        PL: [
          395e3,
          41e4
        ],
        RU: [
          89e4,
          93e4
        ],
        ZM: [
          712e3,
          68e4
        ]
      },
      note: "Mining and refining are separate series. The 2023 mine figures for Kazakhstan and Russia and the refinery figure for Russia are estimated.",
      estimated2023: [
        "KZ",
        "RU"
      ]
    },
    {
      id: "copper-refined",
      material: "copper",
      stage: "Processing",
      source: "usgs-copper",
      unit: "t Cu",
      years: [
        2023,
        2024
      ],
      estimated: [
        false,
        true
      ],
      totals: [
        27e6,
        27e6
      ],
      rows: {
        US: [
          882e3,
          89e4
        ],
        AU: [
          442e3,
          46e4
        ],
        CA: [
          315e3,
          32e4
        ],
        CL: [
          208e4,
          19e5
        ],
        CN: [
          12e6,
          12e6
        ],
        CD: [
          217e4,
          25e5
        ],
        DE: [
          609e3,
          63e4
        ],
        IN: [
          509e3,
          51e4
        ],
        ID: [
          225e3,
          35e4
        ],
        JP: [
          149e4,
          16e5
        ],
        KZ: [
          458e3,
          47e4
        ],
        KR: [
          604e3,
          62e4
        ],
        MX: [
          509e3,
          35e4
        ],
        PE: [
          403e3,
          39e4
        ],
        PL: [
          592e3,
          59e4
        ],
        RU: [
          1e6,
          96e4
        ],
        ZM: [
          222e3,
          17e4
        ]
      },
      note: "Refinery figures do not identify concentrate origins or trade flows. Estimates for 2023 include RU.",
      estimated2023: [
        "RU"
      ]
    },
    {
      id: "graphite",
      material: "graphite",
      stage: "Extraction",
      source: "usgs-graphite",
      unit: "t graphite",
      years: [
        2023,
        2024
      ],
      estimated: [
        false,
        true
      ],
      totals: [
        153e4,
        16e5
      ],
      rows: {
        AT: [
          500,
          500
        ],
        BR: [
          66300,
          68e3
        ],
        CA: [
          5470,
          2e4
        ],
        CN: [
          121e4,
          127e4
        ],
        DE: [
          180,
          170
        ],
        IN: [
          25600,
          27800
        ],
        KP: [
          8100,
          8100
        ],
        KR: [
          9620,
          9600
        ],
        MG: [
          63e3,
          89e3
        ],
        MX: [
          1300,
          900
        ],
        MZ: [
          98e3,
          75e3
        ],
        NO: [
          6480,
          7e3
        ],
        RU: [
          15e3,
          2e4
        ],
        LK: [
          3e3,
          3300
        ],
        TZ: [
          13200,
          25e3
        ],
        TR: [
          2800,
          3100
        ],
        UA: [
          1670,
          1200
        ],
        VN: [
          2500,
          2e3
        ]
      },
      note: "Includes natural graphite across grades. Synthetic graphite and downstream anode processing are outside this series. Estimates for 2023 include KP, MG, MZ, RU, TZ. Country entries exceed both rounded totals.",
      estimated2023: [
        "KP",
        "MG",
        "MZ",
        "RU",
        "TZ"
      ]
    },
    {
      id: "rare",
      material: "rare",
      stage: "Extraction",
      source: "usgs-rare",
      unit: "t REO",
      years: [
        2023,
        2024
      ],
      estimated: [
        false,
        true
      ],
      totals: [
        376e3,
        39e4
      ],
      rows: {
        US: [
          41600,
          45e3
        ],
        AU: [
          16e3,
          13e3
        ],
        BR: [
          140,
          20
        ],
        MM: [
          43e3,
          31e3
        ],
        CN: [
          255e3,
          27e4
        ],
        IN: [
          2900,
          2900
        ],
        MG: [
          2100,
          2e3
        ],
        MY: [
          310,
          130
        ],
        NG: [
          7200,
          13e3
        ],
        RU: [
          2500,
          2500
        ],
        TH: [
          3600,
          13e3
        ],
        VN: [
          300,
          300
        ]
      },
      note: "China reports a production quota excluding undocumented output. Estimates for AU, MM, MG, MY, NG, TH and VN use Chinese import records for both years. This aggregate cannot isolate magnet-grade materials. Country entries exceed the rounded 2024 total.",
      estimated2023: [
        "AU",
        "MM",
        "MG",
        "MY",
        "NG",
        "TH",
        "VN"
      ]
    },
    {
      id: "tin",
      material: "tin",
      stage: "Extraction",
      source: "usgs-tin",
      unit: "t Sn",
      years: [
        2023,
        2024
      ],
      estimated: [
        false,
        true
      ],
      totals: [
        305e3,
        3e5
      ],
      rows: {
        AU: [
          9850,
          9900
        ],
        BO: [
          18700,
          21e3
        ],
        BR: [
          29300,
          29e3
        ],
        MM: [
          34e3,
          34e3
        ],
        CN: [
          7e4,
          69e3
        ],
        CD: [
          2e4,
          25e3
        ],
        ID: [
          69e3,
          5e4
        ],
        LA: [
          1700,
          1500
        ],
        MY: [
          3770,
          3e3
        ],
        NG: [
          7e3,
          7e3
        ],
        PE: [
          26200,
          31e3
        ],
        RU: [
          2700,
          3e3
        ],
        RW: [
          3600,
          3600
        ],
        VN: [
          7600,
          6700
        ]
      },
      note: "These figures represent contained tin. Solder production and the share available for electronics are unknown. Estimates for 2023 include MM, CN, CD, ID, LA, NG, RU, RW, VN.",
      estimated2023: [
        "MM",
        "CN",
        "CD",
        "ID",
        "LA",
        "NG",
        "RU",
        "RW",
        "VN"
      ]
    },
    {
      id: "tantalum",
      material: "tantalum",
      stage: "Extraction",
      source: "usgs-tantalum",
      unit: "t Ta",
      years: [
        2023,
        2024
      ],
      estimated: [
        false,
        true
      ],
      totals: [
        2040,
        2100
      ],
      rows: {
        AU: [
          44,
          52
        ],
        BO: [
          1,
          2
        ],
        BR: [
          138,
          210
        ],
        BI: [
          1,
          2
        ],
        CN: [
          78,
          76
        ],
        CD: [
          920,
          880
        ],
        ET: [
          40,
          40
        ],
        MZ: [
          51,
          55
        ],
        NG: [
          390,
          390
        ],
        RU: [
          23,
          29
        ],
        RW: [
          350,
          350
        ]
      },
      note: "Mine production alone cannot verify an individual capacitor\u2019s origin. Estimates for 2023 include BI, CN, CD, ET, NG, RU, RW.",
      estimated2023: [
        "BI",
        "CN",
        "CD",
        "ET",
        "NG",
        "RU",
        "RW"
      ]
    },
    {
      id: "aluminium",
      material: "aluminium",
      stage: "Processing",
      source: "usgs-aluminium",
      unit: "t Al",
      years: [
        2023,
        2024
      ],
      estimated: [
        false,
        true
      ],
      totals: [
        7e7,
        72e6
      ],
      rows: {
        US: [
          75e4,
          67e4
        ],
        AU: [
          156e4,
          15e5
        ],
        BH: [
          162e4,
          16e5
        ],
        BR: [
          102e4,
          11e5
        ],
        CA: [
          32e5,
          33e5
        ],
        CN: [
          416e5,
          43e6
        ],
        IS: [
          77e4,
          78e4
        ],
        IN: [
          41e5,
          42e5
        ],
        MY: [
          94e4,
          87e4
        ],
        NO: [
          13e5,
          13e5
        ],
        RU: [
          37e5,
          38e5
        ],
        AE: [
          266e4,
          27e5
        ]
      },
      note: "Primary metal production only. Bauxite mining, alumina refining and recycled aluminium use different boundaries. Estimates for 2023 include CA, IS, IN, MY, NO, RU.",
      estimated2023: [
        "CA",
        "IS",
        "IN",
        "MY",
        "NO",
        "RU"
      ]
    },
    {
      id: "silicon",
      material: "silicon",
      stage: "Processing",
      source: "usgs-silicon",
      unit: "t Si",
      years: [
        2023,
        2024
      ],
      estimated: [
        false,
        true
      ],
      totals: [
        428e4,
        46e5
      ],
      rows: {
        AU: [
          39e3,
          4e4
        ],
        BR: [
          196e3,
          19e4
        ],
        CA: [
          29e3,
          3e4
        ],
        CN: [
          363e4,
          39e5
        ],
        FR: [
          9e4,
          9e4
        ],
        DE: [
          59e3,
          6e4
        ],
        IS: [
          24e3,
          2e4
        ],
        KZ: [
          7e3,
          7e3
        ],
        NO: [
          123e3,
          12e4
        ],
        RU: [
          54e3,
          5e4
        ],
        ZA: [
          13e3,
          1e4
        ],
        ES: [
          5e3,
          5e3
        ]
      },
      note: "US production is withheld and excluded. The silicon metal column excludes ferrosilicon. This upstream measure cannot identify solar or semiconductor grade output."
    }
  ]
};

// data/industry.json
var industry_default = {
  sources: [
    {
      id: "ind-coffee",
      title: "Coffee: World Markets and Trade \xB7 Coffee Summary, p. 7",
      publisher: "USDA Foreign Agricultural Service",
      date: "2026-07",
      period: "2023/24 and 2024/25",
      url: "https://apps.fas.usda.gov/psdonline/circulars/2026/07/coffee.pdf#page=7",
      metric: "Total coffee production by marketing year",
      unit: "thousand 60 kg bags",
      scope: "Global, 25 named producers",
      method: "USDA Production, Supply and Distribution estimates. Production includes both Arabica and Robusta. The year label gives the start of the marketing year.",
      limitations: "Start months vary by country. Excludes the pooled other producers from individual country rows. Estimates can change with revisions.",
      kind: "Official estimate"
    },
    {
      id: "ind-cobalt",
      title: "Cobalt Market Report 2024 \xB7 Table 2, p. 43",
      publisher: "Cobalt Institute",
      date: "2025-05",
      period: "2023 and 2024",
      url: "https://www.cobaltinstitute.org/wp-content/uploads/2025/05/Cobalt-Market-Report-2024.pdf#page=44",
      metric: "Country shares of refined cobalt production",
      unit: "%",
      scope: "Global, 8 named producers",
      method: "Benchmark Mineral Intelligence estimates of refined cobalt output by location. Shares are rounded to one decimal.",
      limitations: "Shares span refined cobalt products. Published percentages may differ from 100% by rounding. The remainder includes producers grouped together.",
      kind: "Industry estimate"
    },
    {
      id: "ind-lithium",
      title: "Battery Circularity \xB7 Critical minerals, p. 23",
      publisher: "European Patent Office & International Energy Agency",
      date: "2026-04-29",
      period: "2024",
      url: "https://www.iea.org/reports/battery-circularity",
      metric: "Country shares of refined lithium output",
      unit: "%",
      scope: "Global, China and Chile",
      method: "EPO and IEA summary of IEA critical mineral data. Approximate shares stated in the text as about 70% and around one fifth are represented as 70% and 20%.",
      limitations: "Rounded shares for two countries only. Chemical processing occurs separately from mining. Other producers are unresolved.",
      kind: "Published research"
    },
    {
      id: "ind-minerals",
      title: "Global Critical Minerals Outlook 2025 \xB7 Refining, pp. 27, 30\u201331 and 175",
      publisher: "International Energy Agency",
      date: "2025-05-21",
      period: "2024",
      url: "https://www.iea.org/reports/global-critical-minerals-outlook-2025",
      metric: "Country shares of refined nickel and magnet rare earths",
      unit: "%",
      scope: "Global, selected leading producers",
      method: "Rounded shares reported by the IEA for the location of production. Adapted from IEA (2025), Global Critical Minerals Outlook 2025, CC BY 4.0.",
      limitations: "Selected countries only. Production location and corporate ownership differ. Magnet rare earths are a subset of all rare earths.",
      kind: "Published research"
    },
    {
      id: "ind-poly",
      title: "Trends in Photovoltaic Applications 2025 \xB7 Figure 4.5, p. 55",
      publisher: "IEA PVPS",
      date: "2025",
      period: "2024",
      url: "https://iea-pvps.org/wp-content/uploads/2025/10/IEA-PVPS_Trends_2025-.pdf#page=57",
      metric: "Country shares of polysilicon production",
      unit: "%",
      scope: "Global, 4 named producers",
      method: "IEA PVPS and RTS Corporation estimate of production by location, including material for semiconductors under the chart footnote.",
      limitations: "The rounded percentages in the original sum to 100.1%. The app assigns the 0.7% residual to unnamed producers. No split by final application.",
      kind: "Published research"
    },
    {
      id: "ind-cells",
      title: "Global EV Outlook 2025 \xB7 Electric vehicle batteries",
      publisher: "International Energy Agency",
      date: "2025-05-14",
      period: "2024",
      url: "https://www.iea.org/reports/global-ev-outlook-2025/electric-vehicle-batteries",
      metric: "Share of battery cell production",
      unit: "%",
      scope: "Global, China",
      method: "IEA estimate for battery cell output by manufacturing location in the EV battery supply chain discussion.",
      limitations: "The text provides one rounded national share. It also names the US, EU, Korea and Japan without giving individual shares in the passage. The measure excludes unused manufacturing capacity.",
      kind: "Published research"
    },
    {
      id: "ind-chips",
      title: "SIA comments on reciprocal trade \xB7 Semiconductor diversification, p. 4",
      publisher: "Semiconductor Industry Association",
      date: "2025-03-11",
      period: "2022",
      url: "https://www.semiconductors.org/wp-content/uploads/2025/03/SIA-Comments-Reciprocal-Trade-Practices-03-11-25.pdf#page=4",
      metric: "Share of wafer fabrication site capacity",
      unit: "%",
      scope: "Global, 5 named economies",
      method: "SIA chart using SEMI, Yole Group and BCG analysis. The wafer fabrication row assigns capacity by fab location across technology nodes.",
      limitations: "Capacity is distinct from production, sales or leading-edge capability. The EU and other regions remain pooled. Rounding affects the residual.",
      kind: "Industry estimate"
    },
    {
      id: "ind-wits-us-090111",
      title: "United States imports \xB7 Green coffee, excluding decaffeinated beans (HS 090111)",
      publisher: "World Bank WITS / UN Comtrade",
      date: "Release date unspecified",
      period: "2024",
      url: "https://wits.worldbank.org/trade/comtrade/en/country/USA/year/2024/tradeflow/Imports/partner/ALL/product/090111",
      metric: "Reported gross imports of green coffee, excluding decaffeinated beans",
      unit: "kg",
      scope: "United States as reporter, 3 named trade partners",
      method: "Importer-reported trade by partner under HS 1988/92 code 090111. The 3 leading individually named partners by trade value are shown. Quantities are in kilograms of the traded commodity.",
      limitations: "Trade across all end uses. Customs data do not identify specific buyers, manufacturing inputs or physical shipping routes. Partner reports can differ.",
      kind: "Official observed data"
    },
    {
      id: "ind-wits-de-090111",
      title: "Germany imports \xB7 Green coffee, excluding decaffeinated beans (HS 090111)",
      publisher: "World Bank WITS / UN Comtrade",
      date: "Release date unspecified",
      period: "2024",
      url: "https://wits.worldbank.org/trade/comtrade/en/country/DEU/year/2024/tradeflow/Imports/partner/ALL/product/090111",
      metric: "Reported gross imports of green coffee, excluding decaffeinated beans",
      unit: "kg",
      scope: "Germany as reporter, 3 named trade partners",
      method: "Importer-reported trade by partner under HS 1988/92 code 090111. The 3 leading individually named partners by trade value are shown. Quantities are in kilograms of the traded commodity.",
      limitations: "Trade across all end uses. Customs data do not identify specific buyers, manufacturing inputs or physical shipping routes. Partner reports can differ.",
      kind: "Official observed data"
    },
    {
      id: "ind-wits-cn-283691",
      title: "China imports \xB7 Lithium carbonates (HS 283691)",
      publisher: "World Bank WITS / UN Comtrade",
      date: "Release date unspecified",
      period: "2024",
      url: "https://wits.worldbank.org/trade/comtrade/en/country/CHN/year/2024/tradeflow/Imports/partner/ALL/product/283691",
      metric: "Reported gross imports of lithium carbonates",
      unit: "kg",
      scope: "China as reporter, 3 named trade partners",
      method: "Importer-reported trade by partner under HS 1988/92 code 283691. The 3 leading individually named partners by trade value are shown. Quantities are in kilograms of the traded commodity.",
      limitations: "Trade across all end uses. Customs data do not identify specific buyers, manufacturing inputs or physical shipping routes. Partner reports can differ.",
      kind: "Official observed data"
    },
    {
      id: "ind-wits-kr-282520",
      title: "South Korea imports \xB7 Lithium oxide and hydroxide (HS 282520)",
      publisher: "World Bank WITS / UN Comtrade",
      date: "Release date unspecified",
      period: "2024",
      url: "https://wits.worldbank.org/trade/comtrade/en/country/KOR/year/2024/tradeflow/Imports/partner/ALL/product/282520",
      metric: "Reported gross imports of lithium oxide and hydroxide",
      unit: "kg",
      scope: "South Korea as reporter, 4 named trade partners",
      method: "Importer-reported trade by partner under HS 1988/92 code 282520. The 4 leading individually named partners by trade value are shown. Quantities are in kilograms of the traded commodity.",
      limitations: "Trade across all end uses. Customs data do not identify specific buyers, manufacturing inputs or physical shipping routes. Partner reports can differ.",
      kind: "Official observed data"
    },
    {
      id: "ind-wits-cn-810510",
      title: "China imports \xB7 Unwrought cobalt, mattes and other intermediates (HS 810510)",
      publisher: "World Bank WITS / UN Comtrade",
      date: "Release date unspecified",
      period: "2024",
      url: "https://wits.worldbank.org/trade/comtrade/en/country/CHN/year/2024/tradeflow/Imports/partner/ALL/product/810510",
      metric: "Reported gross imports of unwrought cobalt, mattes and other intermediates",
      unit: "kg",
      scope: "China as reporter, 3 named trade partners",
      method: "Importer-reported trade by partner under HS 1988/92 code 810510. The 3 leading individually named partners by trade value are shown. Quantities are in kilograms of the traded commodity.",
      limitations: "Trade across all end uses. Customs data do not identify specific buyers, manufacturing inputs or physical shipping routes. Partner reports can differ.",
      kind: "Official observed data"
    },
    {
      id: "ind-wits-cn-260300",
      title: "China imports \xB7 Copper ores and concentrates (HS 260300)",
      publisher: "World Bank WITS / UN Comtrade",
      date: "Release date unspecified",
      period: "2024",
      url: "https://wits.worldbank.org/trade/comtrade/en/country/CHN/year/2024/tradeflow/Imports/partner/ALL/product/260300",
      metric: "Reported gross imports of copper ores and concentrates",
      unit: "kg",
      scope: "China as reporter, 3 named trade partners",
      method: "Importer-reported trade by partner under HS 1988/92 code 260300. The 3 leading individually named partners by trade value are shown. Quantities are in kilograms of the traded commodity.",
      limitations: "Trade across all end uses. Customs data do not identify specific buyers, manufacturing inputs or physical shipping routes. Partner reports can differ.",
      kind: "Official observed data"
    },
    {
      id: "ind-wits-jp-260400",
      title: "Japan imports \xB7 Nickel ores and concentrates (HS 260400)",
      publisher: "World Bank WITS / UN Comtrade",
      date: "Release date unspecified",
      period: "2024",
      url: "https://wits.worldbank.org/trade/comtrade/en/country/JPN/year/2024/tradeflow/Imports/partner/ALL/product/260400",
      metric: "Reported gross imports of nickel ores and concentrates",
      unit: "kg",
      scope: "Japan as reporter, 3 named trade partners",
      method: "Importer-reported trade by partner under HS 1988/92 code 260400. The 3 leading individually named partners by trade value are shown. Quantities are in kilograms of the traded commodity.",
      limitations: "Trade across all end uses. Customs data do not identify specific buyers, manufacturing inputs or physical shipping routes. Partner reports can differ.",
      kind: "Official observed data"
    },
    {
      id: "ind-wits-cn-280461",
      title: "China imports \xB7 Silicon of at least 99.99% purity by weight (HS 280461)",
      publisher: "World Bank WITS / UN Comtrade",
      date: "Release date unspecified",
      period: "2024",
      url: "https://wits.worldbank.org/trade/comtrade/en/country/CHN/year/2024/tradeflow/Imports/partner/ALL/product/280461",
      metric: "Reported gross imports of silicon of at least 99.99% purity by weight",
      unit: "kg",
      scope: "China as reporter, 3 named trade partners",
      method: "Importer-reported trade by partner under HS 1988/92 code 280461. The 3 leading individually named partners by trade value are shown. Quantities are in kilograms of the traded commodity.",
      limitations: "Trade across all end uses. Customs data do not identify specific buyers, manufacturing inputs or physical shipping routes. Partner reports can differ.",
      kind: "Official observed data"
    },
    {
      id: "ind-wits-us-854211",
      title: "United States imports \xB7 Digital monolithic integrated circuits (HS 854211)",
      publisher: "World Bank WITS / UN Comtrade",
      date: "Release date unspecified",
      period: "2024",
      url: "https://wits.worldbank.org/trade/comtrade/en/country/USA/year/2024/tradeflow/Imports/partner/ALL/product/854211",
      metric: "Reported gross imports of digital monolithic integrated circuits",
      unit: "USD",
      scope: "United States as reporter, 3 named trade partners",
      method: "Importer-reported trade by partner under HS 1988/92 code 854211. The 3 leading individually named partners by trade value are shown. USD thousands multiplied by 1,000. The pooled Other Asia category is omitted.",
      limitations: "Trade across all end uses. Customs data do not identify specific buyers, manufacturing inputs or physical shipping routes. Partner reports can differ.",
      kind: "Official observed data"
    },
    {
      id: "ind-wits-us-250410",
      title: "United States imports \xB7 Natural graphite powder and flakes (HS 250410)",
      publisher: "World Bank WITS / UN Comtrade",
      date: "Release date unspecified",
      period: "2024",
      url: "https://wits.worldbank.org/trade/comtrade/en/country/USA/year/2024/tradeflow/Imports/partner/ALL/product/250410",
      metric: "Reported gross imports of natural graphite powder and flakes",
      unit: "kg",
      scope: "United States as reporter, 3 named trade partners",
      method: "Importer-reported trade by partner under HS 1988/92 code 250410. The 3 leading individually named partners by trade value are shown. Quantities are in kilograms of the traded commodity.",
      limitations: "Trade across all end uses. Customs data do not identify specific buyers, manufacturing inputs or physical shipping routes. Partner reports can differ.",
      kind: "Official observed data"
    },
    {
      id: "ind-wits-in-800110",
      title: "India imports \xB7 Unalloyed unwrought tin (HS 800110)",
      publisher: "World Bank WITS / UN Comtrade",
      date: "Release date unspecified",
      period: "2024",
      url: "https://wits.worldbank.org/trade/comtrade/en/country/IND/year/2024/tradeflow/Imports/partner/ALL/product/800110",
      metric: "Reported gross imports of unalloyed unwrought tin",
      unit: "kg",
      scope: "India as reporter, 3 named trade partners",
      method: "Importer-reported trade by partner under HS 1988/92 code 800110. The 3 leading individually named partners by trade value are shown. Quantities are in kilograms of the traded commodity.",
      limitations: "Trade across all end uses. Customs data do not identify specific buyers, manufacturing inputs or physical shipping routes. Partner reports can differ.",
      kind: "Official observed data"
    }
  ],
  series: [
    {
      id: "beans",
      material: "beans",
      stage: "Cultivation",
      source: "ind-coffee",
      unit: "thousand 60 kg bags",
      years: [
        2023,
        2024
      ],
      estimated: [
        true,
        true
      ],
      totals: [
        169335,
        176816
      ],
      rows: {
        BR: [
          66300,
          65500
        ],
        VN: [
          27550,
          29e3
        ],
        CO: [
          12760,
          14800
        ],
        ET: [
          9130,
          11460
        ],
        ID: [
          8150,
          10700
        ],
        UG: [
          6400,
          6700
        ],
        IN: [
          6560,
          6059
        ],
        HN: [
          5050,
          5200
        ],
        PE: [
          3912,
          4120
        ],
        MX: [
          3856,
          3928
        ],
        GT: [
          3469,
          3270
        ],
        NI: [
          2347,
          2660
        ],
        CN: [
          1800,
          1900
        ],
        TZ: [
          1350,
          1350
        ],
        MY: [
          1330,
          1400
        ],
        CI: [
          1325,
          650
        ],
        CR: [
          1158,
          1315
        ],
        KE: [
          825,
          950
        ],
        TH: [
          750,
          900
        ],
        PG: [
          980,
          790
        ],
        SV: [
          604,
          581
        ],
        LA: [
          410,
          450
        ],
        VE: [
          500,
          500
        ],
        PH: [
          450,
          450
        ],
        EC: [
          370,
          355
        ]
      },
      note: "USDA coffee production. Years 2023 and 2024 refer to marketing years 2023/24 and 2024/25. Harvest calendars vary by country."
    },
    {
      id: "cobalt-refining",
      material: "cobalt",
      stage: "Processing",
      source: "ind-cobalt",
      unit: "%",
      years: [
        2023,
        2024
      ],
      estimated: [
        true,
        true
      ],
      totals: [
        100,
        100
      ],
      rows: {
        CN: [
          78.6,
          78.6
        ],
        FI: [
          8.3,
          7.2
        ],
        CA: [
          2.9,
          2.7
        ],
        JP: [
          1.8,
          1.9
        ],
        MG: [
          1.6,
          1.8
        ],
        ID: [
          0.8,
          1.7
        ],
        NO: [
          1.6,
          1.4
        ],
        AU: [
          1.6,
          1.4
        ]
      },
      note: "Refined cobalt production across all applications. Unlisted countries and rounding account for the residual."
    },
    {
      id: "lithium-refining",
      material: "lithium",
      stage: "Processing",
      source: "ind-lithium",
      unit: "%",
      years: [
        2024
      ],
      estimated: [
        true
      ],
      totals: [
        100
      ],
      rows: {
        CN: [
          70
        ],
        CL: [
          20
        ]
      },
      note: "Approximate shares of refined lithium output for the two largest producers. Remaining shares are unresolved."
    },
    {
      id: "nickel-refining",
      material: "nickel",
      stage: "Processing",
      source: "ind-minerals",
      unit: "%",
      years: [
        2024
      ],
      estimated: [
        true
      ],
      totals: [
        100
      ],
      rows: {
        ID: [
          43
        ],
        CN: [
          30
        ]
      },
      note: "Refined nickel by production location, including forms used in steelmaking. China\u2019s share is approximate. Only the two leading shares are included."
    },
    {
      id: "rare-refining",
      material: "rare",
      stage: "Processing",
      source: "ind-minerals",
      unit: "%",
      years: [
        2024
      ],
      estimated: [
        true
      ],
      totals: [
        100
      ],
      rows: {
        CN: [
          91
        ]
      },
      note: "Magnet rare earths only. The IEA\u2019s mineral-specific assessment on p. 175 gives China\u2019s share across these refined elements."
    },
    {
      id: "polysilicon",
      material: "polysilicon",
      stage: "Processing",
      source: "ind-poly",
      unit: "%",
      years: [
        2024
      ],
      estimated: [
        true
      ],
      totals: [
        100
      ],
      rows: {
        CN: [
          93.2
        ],
        DE: [
          3.1
        ],
        US: [
          1.6
        ],
        MY: [
          1.4
        ]
      },
      note: "Includes both solar and semiconductor applications. Published shares differ slightly from 100% due to rounding."
    },
    {
      id: "cells",
      material: "cells",
      stage: "Manufacturing",
      source: "ind-cells",
      unit: "%",
      years: [
        2024
      ],
      estimated: [
        true
      ],
      totals: [
        100
      ],
      rows: {
        CN: [
          80
        ]
      },
      note: "Battery cell output. Only China\u2019s share is quantified here. The other producers jointly account for the residual."
    },
    {
      id: "chips",
      material: "chips",
      stage: "Manufacturing",
      source: "ind-chips",
      unit: "%",
      years: [
        2022
      ],
      estimated: [
        true
      ],
      totals: [
        100
      ],
      rows: {
        CN: [
          24
        ],
        TW: [
          18
        ],
        KR: [
          17
        ],
        JP: [
          17
        ],
        US: [
          10
        ]
      },
      note: "Wafer fabrication site capacity across technology nodes in 2022. Capacity shares cannot establish chip output or availability."
    }
  ],
  trade: [
    {
      id: "trade-090111-br-us",
      material: "beans",
      from: "BR",
      to: "US",
      source: "ind-wits-us-090111",
      value: 43884e4,
      unit: "kg",
      period: "2024",
      note: "Green coffee, excluding decaffeinated beans \xB7 HS 090111. Commodity mass across all uses, reported by United States."
    },
    {
      id: "trade-090111-co-us",
      material: "beans",
      from: "CO",
      to: "US",
      source: "ind-wits-us-090111",
      value: 251617e3,
      unit: "kg",
      period: "2024",
      note: "Green coffee, excluding decaffeinated beans \xB7 HS 090111. Commodity mass across all uses, reported by United States."
    },
    {
      id: "trade-090111-gt-us",
      material: "beans",
      from: "GT",
      to: "US",
      source: "ind-wits-us-090111",
      value: 77880500,
      unit: "kg",
      period: "2024",
      note: "Green coffee, excluding decaffeinated beans \xB7 HS 090111. Commodity mass across all uses, reported by United States."
    },
    {
      id: "trade-090111-br-de",
      material: "beans",
      from: "BR",
      to: "DE",
      source: "ind-wits-de-090111",
      value: 502695e3,
      unit: "kg",
      period: "2024",
      note: "Green coffee, excluding decaffeinated beans \xB7 HS 090111. Commodity mass across all uses, reported by Germany."
    },
    {
      id: "trade-090111-vn-de",
      material: "beans",
      from: "VN",
      to: "DE",
      source: "ind-wits-de-090111",
      value: 185002e3,
      unit: "kg",
      period: "2024",
      note: "Green coffee, excluding decaffeinated beans \xB7 HS 090111. Commodity mass across all uses, reported by Germany."
    },
    {
      id: "trade-090111-co-de",
      material: "beans",
      from: "CO",
      to: "DE",
      source: "ind-wits-de-090111",
      value: 51098e3,
      unit: "kg",
      period: "2024",
      note: "Green coffee, excluding decaffeinated beans \xB7 HS 090111. Commodity mass across all uses, reported by Germany."
    },
    {
      id: "trade-283691-cl-cn",
      material: "lithium",
      from: "CL",
      to: "CN",
      source: "ind-wits-cn-283691",
      value: 183634e3,
      unit: "kg",
      period: "2024",
      note: "Lithium carbonates \xB7 HS 283691. Commodity mass across all uses, reported by China."
    },
    {
      id: "trade-283691-ar-cn",
      material: "lithium",
      from: "AR",
      to: "CN",
      source: "ind-wits-cn-283691",
      value: 46508800,
      unit: "kg",
      period: "2024",
      note: "Lithium carbonates \xB7 HS 283691. Commodity mass across all uses, reported by China."
    },
    {
      id: "trade-283691-kr-cn",
      material: "lithium",
      from: "KR",
      to: "CN",
      source: "ind-wits-cn-283691",
      value: 2622230,
      unit: "kg",
      period: "2024",
      note: "Lithium carbonates \xB7 HS 283691. Commodity mass across all uses, reported by China."
    },
    {
      id: "trade-282520-cn-kr",
      material: "lithium",
      from: "CN",
      to: "KR",
      source: "ind-wits-kr-282520",
      value: 83863400,
      unit: "kg",
      period: "2024",
      note: "Lithium oxide and hydroxide \xB7 HS 282520. Commodity mass across all uses, reported by South Korea."
    },
    {
      id: "trade-282520-cl-kr",
      material: "lithium",
      from: "CL",
      to: "KR",
      source: "ind-wits-kr-282520",
      value: 13400100,
      unit: "kg",
      period: "2024",
      note: "Lithium oxide and hydroxide \xB7 HS 282520. Commodity mass across all uses, reported by South Korea."
    },
    {
      id: "trade-282520-us-kr",
      material: "lithium",
      from: "US",
      to: "KR",
      source: "ind-wits-kr-282520",
      value: 2121690,
      unit: "kg",
      period: "2024",
      note: "Lithium oxide and hydroxide \xB7 HS 282520. Commodity mass across all uses, reported by South Korea."
    },
    {
      id: "trade-282520-au-kr",
      material: "lithium",
      from: "AU",
      to: "KR",
      source: "ind-wits-kr-282520",
      value: 2061480,
      unit: "kg",
      period: "2024",
      note: "Lithium oxide and hydroxide \xB7 HS 282520. Commodity mass across all uses, reported by South Korea."
    },
    {
      id: "trade-810510-cd-cn",
      material: "cobalt",
      from: "CD",
      to: "CN",
      source: "ind-wits-cn-810510",
      value: 628191e3,
      unit: "kg",
      period: "2024",
      note: "Unwrought cobalt, mattes and other intermediates \xB7 HS 810510. Commodity mass across all uses, reported by China."
    },
    {
      id: "trade-810510-ca-cn",
      material: "cobalt",
      from: "CA",
      to: "CN",
      source: "ind-wits-cn-810510",
      value: 1274030,
      unit: "kg",
      period: "2024",
      note: "Unwrought cobalt, mattes and other intermediates \xB7 HS 810510. Commodity mass across all uses, reported by China."
    },
    {
      id: "trade-810510-id-cn",
      material: "cobalt",
      from: "ID",
      to: "CN",
      source: "ind-wits-cn-810510",
      value: 2994930,
      unit: "kg",
      period: "2024",
      note: "Unwrought cobalt, mattes and other intermediates \xB7 HS 810510. Commodity mass across all uses, reported by China."
    },
    {
      id: "trade-260300-cl-cn",
      material: "copper",
      from: "CL",
      to: "CN",
      source: "ind-wits-cn-260300",
      value: 92104e5,
      unit: "kg",
      period: "2024",
      note: "Copper ores and concentrates \xB7 HS 260300. Commodity mass across all uses, reported by China."
    },
    {
      id: "trade-260300-pe-cn",
      material: "copper",
      from: "PE",
      to: "CN",
      source: "ind-wits-cn-260300",
      value: 698435e4,
      unit: "kg",
      period: "2024",
      note: "Copper ores and concentrates \xB7 HS 260300. Commodity mass across all uses, reported by China."
    },
    {
      id: "trade-260300-mx-cn",
      material: "copper",
      from: "MX",
      to: "CN",
      source: "ind-wits-cn-260300",
      value: 147079e4,
      unit: "kg",
      period: "2024",
      note: "Copper ores and concentrates \xB7 HS 260300. Commodity mass across all uses, reported by China."
    },
    {
      id: "trade-260400-nc-jp",
      material: "nickel",
      from: "NC",
      to: "JP",
      source: "ind-wits-jp-260400",
      value: 28201e4,
      unit: "kg",
      period: "2024",
      note: "Nickel ores and concentrates \xB7 HS 260400. Commodity mass across all uses, reported by Japan."
    },
    {
      id: "trade-260400-ph-jp",
      material: "nickel",
      from: "PH",
      to: "JP",
      source: "ind-wits-jp-260400",
      value: 30719e4,
      unit: "kg",
      period: "2024",
      note: "Nickel ores and concentrates \xB7 HS 260400. Commodity mass across all uses, reported by Japan."
    },
    {
      id: "trade-260400-za-jp",
      material: "nickel",
      from: "ZA",
      to: "JP",
      source: "ind-wits-jp-260400",
      value: 62189,
      unit: "kg",
      period: "2024",
      note: "Nickel ores and concentrates \xB7 HS 260400. Commodity mass across all uses, reported by Japan."
    },
    {
      id: "trade-280461-de-cn",
      material: "silicon",
      from: "DE",
      to: "CN",
      source: "ind-wits-cn-280461",
      value: 28936300,
      unit: "kg",
      period: "2024",
      note: "Silicon of at least 99.99% purity by weight \xB7 HS 280461. Commodity mass across all uses, reported by China."
    },
    {
      id: "trade-280461-my-cn",
      material: "silicon",
      from: "MY",
      to: "CN",
      source: "ind-wits-cn-280461",
      value: 8018880,
      unit: "kg",
      period: "2024",
      note: "Silicon of at least 99.99% purity by weight \xB7 HS 280461. Commodity mass across all uses, reported by China."
    },
    {
      id: "trade-280461-jp-cn",
      material: "silicon",
      from: "JP",
      to: "CN",
      source: "ind-wits-cn-280461",
      value: 1358160,
      unit: "kg",
      period: "2024",
      note: "Silicon of at least 99.99% purity by weight \xB7 HS 280461. Commodity mass across all uses, reported by China."
    },
    {
      id: "trade-854211-my-us",
      material: "chips",
      from: "MY",
      to: "US",
      source: "ind-wits-us-854211",
      value: 9533199040,
      unit: "USD",
      period: "2024",
      note: "Digital monolithic integrated circuits \xB7 HS 854211. Import value across all uses, reported by United States."
    },
    {
      id: "trade-854211-il-us",
      material: "chips",
      from: "IL",
      to: "US",
      source: "ind-wits-us-854211",
      value: 4178578250,
      unit: "USD",
      period: "2024",
      note: "Digital monolithic integrated circuits \xB7 HS 854211. Import value across all uses, reported by United States."
    },
    {
      id: "trade-854211-kr-us",
      material: "chips",
      from: "KR",
      to: "US",
      source: "ind-wits-us-854211",
      value: 2418702850,
      unit: "USD",
      period: "2024",
      note: "Digital monolithic integrated circuits \xB7 HS 854211. Import value across all uses, reported by United States."
    },
    {
      id: "trade-250410-cn-us",
      material: "graphite",
      from: "CN",
      to: "US",
      source: "ind-wits-us-250410",
      value: 25783200,
      unit: "kg",
      period: "2024",
      note: "Natural graphite powder and flakes \xB7 HS 250410. Commodity mass across all uses, reported by United States."
    },
    {
      id: "trade-250410-ca-us",
      material: "graphite",
      from: "CA",
      to: "US",
      source: "ind-wits-us-250410",
      value: 10462e3,
      unit: "kg",
      period: "2024",
      note: "Natural graphite powder and flakes \xB7 HS 250410. Commodity mass across all uses, reported by United States."
    },
    {
      id: "trade-250410-mg-us",
      material: "graphite",
      from: "MG",
      to: "US",
      source: "ind-wits-us-250410",
      value: 8398220,
      unit: "kg",
      period: "2024",
      note: "Natural graphite powder and flakes \xB7 HS 250410. Commodity mass across all uses, reported by United States."
    },
    {
      id: "trade-800110-id-in",
      material: "tin",
      from: "ID",
      to: "IN",
      source: "ind-wits-in-800110",
      value: 10219e3,
      unit: "kg",
      period: "2024",
      note: "Unalloyed unwrought tin \xB7 HS 800110. Commodity mass across all uses, reported by India."
    },
    {
      id: "trade-800110-my-in",
      material: "tin",
      from: "MY",
      to: "IN",
      source: "ind-wits-in-800110",
      value: 2275380,
      unit: "kg",
      period: "2024",
      note: "Unalloyed unwrought tin \xB7 HS 800110. Commodity mass across all uses, reported by India."
    },
    {
      id: "trade-800110-cn-in",
      material: "tin",
      from: "CN",
      to: "IN",
      source: "ind-wits-in-800110",
      value: 250623,
      unit: "kg",
      period: "2024",
      note: "Unalloyed unwrought tin \xB7 HS 800110. Commodity mass across all uses, reported by India."
    }
  ]
};

// data/environment.json
var environment_default = {
  sources: [
    {
      id: "env-apple",
      title: "iPhone 15 and iPhone 15 Plus Product Environmental Report",
      publisher: "Apple",
      date: "2023-09",
      period: "2023 launch",
      url: "https://www.apple.com/environment/pdf/products/iphone/iPhone_15_and_iPhone_15_Plus_PER_Sept2023.pdf",
      metric: "Device emissions and recycled material shares",
      unit: "kg CO\u2082e per device, %",
      scope: "US configurations \xB7 worldwide supply chain",
      method: "Apple\u2019s product assessment uses ISO 14040, 14044 and 14067 with a three-year use period. See pp. 5, 10\u201312.",
      limitations: "Applies to specific configurations. The company models electricity and transport. Recycled shares refer to the named material and component.",
      kind: "Industry estimate"
    },
    {
      id: "env-icct",
      title: "Life-cycle greenhouse gas emissions from passenger cars in the European Union: A 2025 update and key factors to consider",
      publisher: "International Council on Clean Transportation",
      date: "2025-07-08",
      period: "2023\u201324 inputs \xB7 2025\u201344 projection",
      url: "https://theicct.org/wp-content/uploads/2025/07/ID-392-%E2%80%93-Life-cycle-GHG_report_final.pdf",
      metric: "Electric car lifecycle emissions, electricity demand and battery production",
      unit: "g CO\u2082e/km, kWh/100 km, kg CO\u2082e/kWh capacity",
      scope: "European Union vehicle market \xB7 regional battery production",
      method: "Negri and Bieker estimate 20 years of driving over 240,000 km. Table 2 uses regionalised R&D GREET 2024. Table 4 models energy demand. Figure 4 compares electricity scenarios.",
      limitations: "Projected electricity mixes and representative cars differ from individual vehicles. The vehicle total already includes its battery.",
      kind: "Published research"
    },
    {
      id: "env-lithium",
      title: "Life cycle assessment and water use impacts of lithium production from salar deposits: Challenges and opportunities",
      publisher: "Resources, Conservation & Recycling \xB7 Elsevier",
      date: "2024-05-10",
      period: "2021 case study reviewed in 2024",
      url: "https://doi.org/10.1016/j.resconrec.2024.107554",
      metric: "Freshwater consumption for brine-derived lithium carbonate",
      unit: "m\xB3 per tonne Li\u2082CO\u2083",
      scope: "Chile \xB7 Salar de Atacama and Antofagasta",
      method: "Halkes et al. compare water accounting methods. Table 3 summarises four allocations in Kelly et al. (2021). We retain the product-level case.",
      limitations: "The underlying analysis excludes water in brine from the freshwater total. This metric cannot describe aquifer depletion or local ecosystem effects by itself.",
      kind: "Published research"
    },
    {
      id: "env-pvps",
      title: "Environmental Life Cycle Assessment of Electricity from PV systems \u2013 2023 data update",
      publisher: "IEA Photovoltaic Power Systems Programme \xB7 Task 12",
      date: "2024-05",
      period: "2022 reference \xB7 mixed 2019\u201323 inputs",
      url: "https://iea-pvps.org/wp-content/uploads/2024/05/Slides_IEA-PVPS-T12_Fact-Sheet-update-2023_v2.0.pdf",
      metric: "Monocrystalline silicon PV emissions, process energy and energy payback",
      unit: "g CO\u2082e/kWh AC, kWh/kg, years",
      scope: "European rooftop scenario \xB7 international production",
      method: "Stucki et al. use 976 kWh per kWp per year for a 3 kWp rooftop installation. See slides 4, 6, 7 and 13.",
      limitations: "These system results depend on sunlight, efficiency, degradation and lifetime. Process energy is reported separately per kilogram of material.",
      kind: "Published research"
    },
    {
      id: "env-tsmc",
      title: "TSMC 2024 Sustainability Report",
      publisher: "Taiwan Semiconductor Manufacturing Company",
      date: "2025",
      period: "2024",
      url: "https://esg.tsmc.com/en-US/file/public/2024-TSMC-Sustainability-Report-e.pdf",
      metric: "Factory water, energy, effluent and water footprint shares",
      unit: "L or kWh per 12-inch equivalent wafer mask layer, %",
      scope: "TSMC in Taiwan, China, Japan and the United States \xB7 scope varies by metric",
      method: "Company operating indicators on pp. 119 and 129 use a 12-inch wafer equivalent adjusted for mask layers. Page 130 reports a separate ISO 14046 water footprint survey.",
      limitations: "A wafer has multiple mask layers and can yield many chips. Factory coverage differs between energy and water. The company\u2019s water indicator uses tap water.",
      kind: "Industry estimate"
    },
    {
      id: "env-coffee",
      title: "Comparative life cycle assessment for conventional and organic coffee cultivation in Vietnam",
      publisher: "International Journal of Environmental Science and Technology \xB7 Springer",
      date: "2020-03",
      period: "2020 issue \xB7 annualised productivity",
      url: "https://doi.org/10.1007/s13762-019-02539-5",
      metric: "Cultivation emissions for green Robusta",
      unit: "kg CO\u2082e per kg of green coffee",
      scope: "Tan Ha, Lam Ha district, Vietnam",
      method: "Trinh et al. compare cradle-to-gate cultivation methods using SimaPro with IPCC 2013 and ReCiPe. The abstract reports footprints using one-year average productivity.",
      limitations: "Case study in a single commune. The abstract does not specify field dates. Roasting, international transport and brewing are outside the boundary.",
      kind: "Published research"
    },
    {
      id: "env-water",
      title: "The green, blue and grey water footprint of crops and derived crop products",
      publisher: "Hydrology and Earth System Sciences \xB7 Copernicus",
      date: "2011-05-25",
      period: "1996\u20132005",
      url: "https://doi.org/10.5194/hess-15-1577-2011",
      metric: "Green coffee water footprint",
      unit: "m\xB3 per tonne",
      scope: "Global",
      method: "Mekonnen and Hoekstra model crop water balances and pollution dilution. Table 3, FAO code 656. CC BY 3.0.",
      limitations: "Historical mean. Grey water is a pollution dilution equivalent. Rainwater dominates the reported volume. This is not a water withdrawal figure.",
      kind: "Published research"
    },
    {
      id: "env-land",
      title: "Land use per kilogram of food product",
      publisher: "Our World in Data",
      date: "2019-10-08",
      period: "2010 median study year",
      url: "https://ourworldindata.org/grapher/land-use-per-kg-poore?tab=table",
      metric: "Mean land occupation for coffee",
      unit: "m\xB2 over one year per kg",
      scope: "Global",
      method: "Our World in Data standardised the results of the 2018 food system meta-analysis by Poore and Nemecek. The date denotes the dataset update.",
      limitations: "The food category combines many sites and farming methods. The source reports coffee by mass without a site-specific green bean conversion.",
      kind: "Published research"
    }
  ],
  indicators: [
    {
      id: "impact-phone-ghg",
      product: "phone",
      source: "env-apple",
      metric: "Lifecycle emissions",
      value: 61,
      unit: "kg CO\u2082e",
      basis: "per iPhone 15 Plus, 128 GB",
      scope: "United States \xB7 model configuration",
      period: "2023",
      boundary: "Materials, assembly, packaging, in-box accessories, transport, three years of use and end of life.",
      stage: "Lifecycle",
      note: "Production dominates this model\u2019s footprint. Apple rounds the shares. End-of-life processing accounts for under 1% and is omitted from the breakdown.",
      countries: [
        "US"
      ],
      parts: {
        Production: 79,
        Transport: 3,
        Use: 18
      }
    },
    {
      id: "impact-phone-aluminium",
      product: "phone",
      source: "env-apple",
      metric: "Recycled aluminium",
      value: 75,
      unit: "%",
      basis: "of enclosure aluminium",
      scope: "United States \xB7 model configuration",
      period: "2023",
      boundary: "Material inputs for iPhone 15 and 15 Plus at launch.",
      stage: "Manufacturing",
      note: "Refers to the enclosure only. The balance may still require primary aluminium.",
      material: "aluminium",
      countries: [
        "US"
      ]
    },
    {
      id: "impact-phone-cobalt",
      product: "phone",
      source: "env-apple",
      metric: "Recycled cobalt",
      value: 100,
      unit: "%",
      basis: "of battery cobalt",
      scope: "United States \xB7 model configuration",
      period: "2023",
      boundary: "Material inputs for iPhone 15 and 15 Plus at launch.",
      stage: "Manufacturing",
      note: "Apple allocates cobalt by mass balance. This accounting method cannot trace each atom to a recycler.",
      material: "cobalt",
      countries: [
        "US"
      ]
    },
    {
      id: "impact-phone-tin",
      product: "phone",
      source: "env-apple",
      metric: "Recycled tin",
      value: 100,
      unit: "%",
      basis: "of tin in selected circuit board solder",
      scope: "United States \xB7 model configuration",
      period: "2023",
      boundary: "Material inputs for iPhone 15 and 15 Plus at launch.",
      stage: "Manufacturing",
      note: "Apple specifies multiple printed circuit boards. This does not establish the recycled share of every solder joint.",
      material: "tin",
      countries: [
        "US"
      ]
    },
    {
      id: "impact-phone-rare",
      product: "phone",
      source: "env-apple",
      metric: "Recycled rare earths",
      value: 100,
      unit: "%",
      basis: "of rare earths in magnets",
      scope: "United States \xB7 model configuration",
      period: "2023",
      boundary: "Material inputs for iPhone 15 and 15 Plus at launch.",
      stage: "Manufacturing",
      note: "The company excludes trace rare earths outside the magnets from this claim.",
      material: "rare",
      countries: [
        "US"
      ]
    },
    {
      id: "impact-ev-grid",
      product: "ev",
      source: "env-icct",
      metric: "Lifecycle emissions \xB7 grid",
      value: 63,
      unit: "g CO\u2082e",
      basis: "per vehicle-km \xB7 midsize electric car",
      scope: "European Union",
      period: "2025\u20132044",
      boundary: "Vehicle and battery manufacture, maintenance, electricity supply, driving and recycling.",
      stage: "Lifecycle",
      note: "Baseline using the projected EU grid mix over 20 years. A slower grid transition would increase this result."
    },
    {
      id: "impact-ev-renewables",
      product: "ev",
      source: "env-icct",
      metric: "Lifecycle emissions \xB7 renewables",
      value: 52,
      unit: "g CO\u2082e",
      basis: "per vehicle-km \xB7 midsize electric car",
      scope: "European Union",
      period: "2025\u20132044",
      boundary: "Vehicle and battery manufacture, maintenance, electricity supply, driving and recycling.",
      stage: "Lifecycle",
      note: "The study changes the charging supply to renewables. Vehicle production and energy infrastructure still contribute emissions."
    },
    {
      id: "impact-ev-energy",
      product: "ev",
      source: "env-icct",
      metric: "Driving electricity",
      value: 20.2,
      unit: "kWh",
      basis: "per 100 km \xB7 midsize electric car",
      scope: "European Union",
      period: "2023 sales \xB7 2025 model",
      boundary: "Driving and charging losses only.",
      stage: "Use",
      note: "ICCT adjusts the sales-weighted test value of 16.2 kWh per 100 km to estimate real-world electricity use."
    },
    {
      id: "impact-battery-mix",
      product: "battery",
      source: "env-icct",
      metric: "NMC622 battery emissions",
      value: 72.8,
      unit: "kg CO\u2082e",
      basis: "per kWh of battery capacity",
      scope: "European Union \xB7 supply mix",
      period: "2024 model and sourcing mix",
      boundary: "Battery production and end-of-life treatment. Excludes driving and future recycling credits.",
      stage: "Manufacturing",
      note: "ICCT weights production locations by estimated cell sourcing for EU electric cars and plug-in hybrids. This is a modeled market mix."
    },
    {
      id: "impact-battery-nmc622-europe",
      product: "battery",
      source: "env-icct",
      metric: "NMC622 \xB7 Europe",
      value: 60,
      unit: "kg CO\u2082e",
      basis: "per kWh of battery capacity",
      scope: "Europe",
      period: "2024 GREET model",
      boundary: "Battery production and end-of-life treatment. Excludes driving and future recycling credits.",
      stage: "Manufacturing",
      note: "Regional electricity and input supply affect this estimate. NMC622 uses nickel, manganese and cobalt in its cathode."
    },
    {
      id: "impact-battery-nmc622-china",
      product: "battery",
      source: "env-icct",
      metric: "NMC622 \xB7 China",
      value: 80,
      unit: "kg CO\u2082e",
      basis: "per kWh of battery capacity",
      scope: "China",
      period: "2024 GREET model",
      boundary: "Battery production and end-of-life treatment. Excludes driving and future recycling credits.",
      stage: "Manufacturing",
      note: "Regional electricity and input supply affect this estimate. NMC622 uses nickel, manganese and cobalt in its cathode.",
      countries: [
        "CN"
      ]
    },
    {
      id: "impact-battery-lfp-europe",
      product: "battery",
      source: "env-icct",
      metric: "LFP \xB7 Europe",
      value: 52,
      unit: "kg CO\u2082e",
      basis: "per kWh of battery capacity",
      scope: "Europe",
      period: "2024 GREET model",
      boundary: "Battery production and end-of-life treatment. Excludes driving and future recycling credits.",
      stage: "Manufacturing",
      note: "Regional electricity and input supply affect this estimate. Lithium iron phosphate is a different cathode chemistry. Equal capacity alone does not guarantee equal service."
    },
    {
      id: "impact-battery-lfp-china",
      product: "battery",
      source: "env-icct",
      metric: "LFP \xB7 China",
      value: 69,
      unit: "kg CO\u2082e",
      basis: "per kWh of battery capacity",
      scope: "China",
      period: "2024 GREET model",
      boundary: "Battery production and end-of-life treatment. Excludes driving and future recycling credits.",
      stage: "Manufacturing",
      note: "Regional electricity and input supply affect this estimate. Lithium iron phosphate is a different cathode chemistry. Equal capacity alone does not guarantee equal service.",
      countries: [
        "CN"
      ]
    },
    {
      id: "impact-battery-water",
      product: "battery",
      source: "env-lithium",
      metric: "Lithium carbonate freshwater",
      value: 22.9,
      unit: "m\xB3",
      basis: "per tonne of lithium carbonate",
      scope: "Chile \xB7 Atacama and Antofagasta",
      period: "2021 study \xB7 2024 review",
      boundary: "Brine extraction through lithium carbonate production. Excludes water in the brine.",
      stage: "Extraction",
      note: "Product-level allocation in one case study. Different allocations in the same study yield 15.5\u201332.8 m\xB3 per tonne. A battery total requires its material inventory.",
      material: "lithium",
      countries: [
        "CL"
      ]
    },
    {
      id: "impact-solar-ghg",
      product: "solar",
      source: "env-pvps",
      metric: "Lifecycle emissions",
      value: 35.8,
      unit: "g CO\u2082e",
      basis: "per kWh AC delivered at grid connection",
      scope: "Europe \xB7 rooftop PV",
      period: "2022 reference \xB7 2020\u201323 inputs",
      boundary: "3 kWp monocrystalline rooftop system, from extraction through disposal. Panel life is 30 years and inverter life is 15.",
      stage: "Lifecycle",
      note: "The reference system loses 0.7% of output each year. A sunnier site can spread production emissions over more electricity."
    },
    {
      id: "impact-solar-payback",
      product: "solar",
      source: "env-pvps",
      metric: "Non-renewable energy payback",
      value: 1,
      unit: "year",
      basis: "per rooftop reference system",
      scope: "Europe \xB7 rooftop PV",
      period: "2022 reference \xB7 2023 update",
      boundary: "3 kWp monocrystalline rooftop system, from extraction through disposal. Panel life is 30 years and inverter life is 15.",
      stage: "Lifecycle",
      note: "Time to offset the non-renewable primary energy invested, using Europe\u2019s non-renewable generation mix as reference. Financial payback depends on prices."
    },
    {
      id: "impact-solar-poly",
      product: "solar",
      source: "env-pvps",
      metric: "Polysilicon electricity",
      value: 52.3,
      unit: "kWh",
      basis: "per kg of polysilicon",
      scope: "International \xB7 PV inventory",
      period: "2019\u20132023 inventory",
      boundary: "Electricity for the polysilicon production step in the monocrystalline pathway.",
      stage: "Processing",
      note: "Thermal energy is separate. Multiplying this by the weight of a finished panel would overstate its polysilicon content.",
      material: "polysilicon"
    },
    {
      id: "impact-solar-si",
      product: "solar",
      source: "env-pvps",
      metric: "Silicon smelting electricity",
      value: 12,
      unit: "kWh",
      basis: "per kg of metallurgical silicon",
      scope: "International \xB7 PV inventory",
      period: "2019\u20132023 inventory",
      boundary: "Electricity for metallurgical-grade silicon production only.",
      stage: "Processing",
      note: "The source lists purification and crystal growth separately. The material yields between steps differ.",
      material: "silicon"
    },
    {
      id: "impact-chip-water",
      product: "chip",
      source: "env-tsmc",
      metric: "Tap water intensity",
      value: 161,
      unit: "L",
      basis: "per 12-inch equivalent wafer mask layer",
      scope: "TSMC \xB7 Taiwan, China, Japan and United States",
      period: "2024",
      boundary: "Tap water used at reporting fabs and subsidiaries, including Arizona.",
      stage: "Manufacturing",
      note: "This production indicator cannot establish water use per chip. Chip size, yield and mask count vary.",
      countries: [
        "TW",
        "CN",
        "JP",
        "US"
      ]
    },
    {
      id: "impact-chip-energy",
      product: "chip",
      source: "env-tsmc",
      metric: "Factory energy intensity",
      value: 37.1,
      unit: "kWh",
      basis: "per 12-inch equivalent wafer mask layer",
      scope: "TSMC \xB7 Taiwan, China, Japan and United States",
      period: "2024",
      boundary: "Selected TSMC fabs and subsidiaries, including Washington. The list for this metric omits Arizona.",
      stage: "Manufacturing",
      note: "TSMC excludes diesel and natural gas used outside production. This indicator covers operations only.",
      countries: [
        "TW",
        "CN",
        "JP",
        "US"
      ]
    },
    {
      id: "impact-chip-discharge",
      product: "chip",
      source: "env-tsmc",
      metric: "Wastewater discharge",
      value: 126.9,
      unit: "L",
      basis: "per 12-inch equivalent wafer mask layer",
      scope: "TSMC \xB7 Taiwan, China, Japan and United States",
      period: "2024",
      boundary: "Discharge at reporting fabs and subsidiaries, including Arizona.",
      stage: "Manufacturing",
      note: "Discharge and tap water measure different flows. Subtracting these values cannot establish a full water balance.",
      countries: [
        "TW",
        "CN",
        "JP",
        "US"
      ]
    },
    {
      id: "impact-chip-fab",
      product: "chip",
      source: "env-tsmc",
      metric: "Fab share of water footprint",
      value: 85,
      unit: "%",
      basis: "of the water consumption indicator",
      scope: "TSMC \xB7 supply chain survey",
      period: "2024",
      boundary: "TSMC product water footprint survey of wafer manufacturing and raw material suppliers.",
      stage: "Manufacturing",
      note: "Raw material suppliers account for the remaining 15%. This survey uses a broader boundary than factory tap water."
    },
    {
      id: "impact-coffee-intensive",
      product: "coffee",
      source: "env-coffee",
      metric: "Conventional intensive emissions",
      value: 0.935,
      unit: "kg CO\u2082e",
      basis: "per kg of green Robusta beans",
      scope: "Vietnam \xB7 Tan Ha",
      period: "2020 study \xB7 annual average",
      boundary: "From input production through cultivation to the farm gate.",
      stage: "Cultivation",
      note: "Higher fertiliser inputs contributed to the largest footprint among the three systems in this case study.",
      material: "beans",
      countries: [
        "VN"
      ]
    },
    {
      id: "impact-coffee-moderate",
      product: "coffee",
      source: "env-coffee",
      metric: "Conventional moderate emissions",
      value: 0.729,
      unit: "kg CO\u2082e",
      basis: "per kg of green Robusta beans",
      scope: "Vietnam \xB7 Tan Ha",
      period: "2020 study \xB7 annual average",
      boundary: "From input production through cultivation to the farm gate.",
      stage: "Cultivation",
      note: "A local alternative in the same study. Yields and inputs elsewhere can differ.",
      material: "beans",
      countries: [
        "VN"
      ]
    },
    {
      id: "impact-coffee-organic",
      product: "coffee",
      source: "env-coffee",
      metric: "Organic intensive emissions",
      value: 0.644,
      unit: "kg CO\u2082e",
      basis: "per kg of green Robusta beans",
      scope: "Vietnam \xB7 Tan Ha",
      period: "2020 study \xB7 annual average",
      boundary: "From input production through cultivation to the farm gate.",
      stage: "Cultivation",
      note: "The lowest result in this local study. The finding does not establish a universal ranking of farming systems.",
      material: "beans",
      countries: [
        "VN"
      ]
    },
    {
      id: "impact-coffee-water",
      product: "coffee",
      source: "env-water",
      metric: "Crop water footprint",
      value: 15897,
      unit: "m\xB3",
      basis: "per tonne of green coffee",
      scope: "Global",
      period: "1996\u20132005",
      boundary: "Historical crop production average, including rainfall and a pollution dilution equivalent.",
      stage: "Cultivation",
      note: "Per tonne, 15,249 m\xB3 comes from rainfall, 116 m\xB3 from surface or groundwater and 532 m\xB3 represents pollution dilution. Only a small share reflects irrigation.",
      material: "beans"
    },
    {
      id: "impact-coffee-land",
      product: "coffee",
      source: "env-land",
      metric: "Land occupation",
      value: 21.62,
      unit: "m\xB2",
      basis: "for one year per kg of coffee",
      scope: "Global",
      period: "2010 median reference year",
      boundary: "Land occupied for production of the coffee category in the food study.",
      stage: "Cultivation",
      note: "This global mean cannot establish recent deforestation or the land used by a specific farm.",
      material: "beans"
    }
  ]
};

// node_modules/i18n-iso-countries/codes.json
var codes_default = [
  ["AF", "AFG", "004", "ISO 3166-2:AF"],
  ["AL", "ALB", "008", "ISO 3166-2:AL"],
  ["DZ", "DZA", "012", "ISO 3166-2:DZ"],
  ["AS", "ASM", "016", "ISO 3166-2:AS"],
  ["AD", "AND", "020", "ISO 3166-2:AD"],
  ["AO", "AGO", "024", "ISO 3166-2:AO"],
  ["AI", "AIA", "660", "ISO 3166-2:AI"],
  ["AQ", "ATA", "010", "ISO 3166-2:AQ"],
  ["AG", "ATG", "028", "ISO 3166-2:AG"],
  ["AR", "ARG", "032", "ISO 3166-2:AR"],
  ["AM", "ARM", "051", "ISO 3166-2:AM"],
  ["AW", "ABW", "533", "ISO 3166-2:AW"],
  ["AU", "AUS", "036", "ISO 3166-2:AU"],
  ["AT", "AUT", "040", "ISO 3166-2:AT"],
  ["AZ", "AZE", "031", "ISO 3166-2:AZ"],
  ["BS", "BHS", "044", "ISO 3166-2:BS"],
  ["BH", "BHR", "048", "ISO 3166-2:BH"],
  ["BD", "BGD", "050", "ISO 3166-2:BD"],
  ["BB", "BRB", "052", "ISO 3166-2:BB"],
  ["BY", "BLR", "112", "ISO 3166-2:BY"],
  ["BE", "BEL", "056", "ISO 3166-2:BE"],
  ["BZ", "BLZ", "084", "ISO 3166-2:BZ"],
  ["BJ", "BEN", "204", "ISO 3166-2:BJ"],
  ["BM", "BMU", "060", "ISO 3166-2:BM"],
  ["BT", "BTN", "064", "ISO 3166-2:BT"],
  ["BO", "BOL", "068", "ISO 3166-2:BO"],
  ["BA", "BIH", "070", "ISO 3166-2:BA"],
  ["BW", "BWA", "072", "ISO 3166-2:BW"],
  ["BV", "BVT", "074", "ISO 3166-2:BV"],
  ["BR", "BRA", "076", "ISO 3166-2:BR"],
  ["IO", "IOT", "086", "ISO 3166-2:IO"],
  ["BN", "BRN", "096", "ISO 3166-2:BN"],
  ["BG", "BGR", "100", "ISO 3166-2:BG"],
  ["BF", "BFA", "854", "ISO 3166-2:BF"],
  ["BI", "BDI", "108", "ISO 3166-2:BI"],
  ["KH", "KHM", "116", "ISO 3166-2:KH"],
  ["CM", "CMR", "120", "ISO 3166-2:CM"],
  ["CA", "CAN", "124", "ISO 3166-2:CA"],
  ["CV", "CPV", "132", "ISO 3166-2:CV"],
  ["KY", "CYM", "136", "ISO 3166-2:KY"],
  ["CF", "CAF", "140", "ISO 3166-2:CF"],
  ["TD", "TCD", "148", "ISO 3166-2:TD"],
  ["CL", "CHL", "152", "ISO 3166-2:CL"],
  ["CN", "CHN", "156", "ISO 3166-2:CN"],
  ["CX", "CXR", "162", "ISO 3166-2:CX"],
  ["CC", "CCK", "166", "ISO 3166-2:CC"],
  ["CO", "COL", "170", "ISO 3166-2:CO"],
  ["KM", "COM", "174", "ISO 3166-2:KM"],
  ["CG", "COG", "178", "ISO 3166-2:CG"],
  ["CD", "COD", "180", "ISO 3166-2:CD"],
  ["CK", "COK", "184", "ISO 3166-2:CK"],
  ["CR", "CRI", "188", "ISO 3166-2:CR"],
  ["CI", "CIV", "384", "ISO 3166-2:CI"],
  ["HR", "HRV", "191", "ISO 3166-2:HR"],
  ["CU", "CUB", "192", "ISO 3166-2:CU"],
  ["CY", "CYP", "196", "ISO 3166-2:CY"],
  ["CZ", "CZE", "203", "ISO 3166-2:CZ"],
  ["DK", "DNK", "208", "ISO 3166-2:DK"],
  ["DJ", "DJI", "262", "ISO 3166-2:DJ"],
  ["DM", "DMA", "212", "ISO 3166-2:DM"],
  ["DO", "DOM", "214", "ISO 3166-2:DO"],
  ["EC", "ECU", "218", "ISO 3166-2:EC"],
  ["EG", "EGY", "818", "ISO 3166-2:EG"],
  ["SV", "SLV", "222", "ISO 3166-2:SV"],
  ["GQ", "GNQ", "226", "ISO 3166-2:GQ"],
  ["ER", "ERI", "232", "ISO 3166-2:ER"],
  ["EE", "EST", "233", "ISO 3166-2:EE"],
  ["ET", "ETH", "231", "ISO 3166-2:ET"],
  ["FK", "FLK", "238", "ISO 3166-2:FK"],
  ["FO", "FRO", "234", "ISO 3166-2:FO"],
  ["FJ", "FJI", "242", "ISO 3166-2:FJ"],
  ["FI", "FIN", "246", "ISO 3166-2:FI"],
  ["FR", "FRA", "250", "ISO 3166-2:FR"],
  ["GF", "GUF", "254", "ISO 3166-2:GF"],
  ["PF", "PYF", "258", "ISO 3166-2:PF"],
  ["TF", "ATF", "260", "ISO 3166-2:TF"],
  ["GA", "GAB", "266", "ISO 3166-2:GA"],
  ["GM", "GMB", "270", "ISO 3166-2:GM"],
  ["GE", "GEO", "268", "ISO 3166-2:GE"],
  ["DE", "DEU", "276", "ISO 3166-2:DE"],
  ["GH", "GHA", "288", "ISO 3166-2:GH"],
  ["GI", "GIB", "292", "ISO 3166-2:GI"],
  ["GR", "GRC", "300", "ISO 3166-2:GR"],
  ["GL", "GRL", "304", "ISO 3166-2:GL"],
  ["GD", "GRD", "308", "ISO 3166-2:GD"],
  ["GP", "GLP", "312", "ISO 3166-2:GP"],
  ["GU", "GUM", "316", "ISO 3166-2:GU"],
  ["GT", "GTM", "320", "ISO 3166-2:GT"],
  ["GN", "GIN", "324", "ISO 3166-2:GN"],
  ["GW", "GNB", "624", "ISO 3166-2:GW"],
  ["GY", "GUY", "328", "ISO 3166-2:GY"],
  ["HT", "HTI", "332", "ISO 3166-2:HT"],
  ["HM", "HMD", "334", "ISO 3166-2:HM"],
  ["VA", "VAT", "336", "ISO 3166-2:VA"],
  ["HN", "HND", "340", "ISO 3166-2:HN"],
  ["HK", "HKG", "344", "ISO 3166-2:HK"],
  ["HU", "HUN", "348", "ISO 3166-2:HU"],
  ["IS", "ISL", "352", "ISO 3166-2:IS"],
  ["IN", "IND", "356", "ISO 3166-2:IN"],
  ["ID", "IDN", "360", "ISO 3166-2:ID"],
  ["IR", "IRN", "364", "ISO 3166-2:IR"],
  ["IQ", "IRQ", "368", "ISO 3166-2:IQ"],
  ["IE", "IRL", "372", "ISO 3166-2:IE"],
  ["IL", "ISR", "376", "ISO 3166-2:IL"],
  ["IT", "ITA", "380", "ISO 3166-2:IT"],
  ["JM", "JAM", "388", "ISO 3166-2:JM"],
  ["JP", "JPN", "392", "ISO 3166-2:JP"],
  ["JO", "JOR", "400", "ISO 3166-2:JO"],
  ["KZ", "KAZ", "398", "ISO 3166-2:KZ"],
  ["KE", "KEN", "404", "ISO 3166-2:KE"],
  ["KI", "KIR", "296", "ISO 3166-2:KI"],
  ["KP", "PRK", "408", "ISO 3166-2:KP"],
  ["KR", "KOR", "410", "ISO 3166-2:KR"],
  ["KW", "KWT", "414", "ISO 3166-2:KW"],
  ["KG", "KGZ", "417", "ISO 3166-2:KG"],
  ["LA", "LAO", "418", "ISO 3166-2:LA"],
  ["LV", "LVA", "428", "ISO 3166-2:LV"],
  ["LB", "LBN", "422", "ISO 3166-2:LB"],
  ["LS", "LSO", "426", "ISO 3166-2:LS"],
  ["LR", "LBR", "430", "ISO 3166-2:LR"],
  ["LY", "LBY", "434", "ISO 3166-2:LY"],
  ["LI", "LIE", "438", "ISO 3166-2:LI"],
  ["LT", "LTU", "440", "ISO 3166-2:LT"],
  ["LU", "LUX", "442", "ISO 3166-2:LU"],
  ["MO", "MAC", "446", "ISO 3166-2:MO"],
  ["MG", "MDG", "450", "ISO 3166-2:MG"],
  ["MW", "MWI", "454", "ISO 3166-2:MW"],
  ["MY", "MYS", "458", "ISO 3166-2:MY"],
  ["MV", "MDV", "462", "ISO 3166-2:MV"],
  ["ML", "MLI", "466", "ISO 3166-2:ML"],
  ["MT", "MLT", "470", "ISO 3166-2:MT"],
  ["MH", "MHL", "584", "ISO 3166-2:MH"],
  ["MQ", "MTQ", "474", "ISO 3166-2:MQ"],
  ["MR", "MRT", "478", "ISO 3166-2:MR"],
  ["MU", "MUS", "480", "ISO 3166-2:MU"],
  ["YT", "MYT", "175", "ISO 3166-2:YT"],
  ["MX", "MEX", "484", "ISO 3166-2:MX"],
  ["FM", "FSM", "583", "ISO 3166-2:FM"],
  ["MD", "MDA", "498", "ISO 3166-2:MD"],
  ["MC", "MCO", "492", "ISO 3166-2:MC"],
  ["MN", "MNG", "496", "ISO 3166-2:MN"],
  ["MS", "MSR", "500", "ISO 3166-2:MS"],
  ["MA", "MAR", "504", "ISO 3166-2:MA"],
  ["MZ", "MOZ", "508", "ISO 3166-2:MZ"],
  ["MM", "MMR", "104", "ISO 3166-2:MM"],
  ["NA", "NAM", "516", "ISO 3166-2:NA"],
  ["NR", "NRU", "520", "ISO 3166-2:NR"],
  ["NP", "NPL", "524", "ISO 3166-2:NP"],
  ["NL", "NLD", "528", "ISO 3166-2:NL"],
  ["NC", "NCL", "540", "ISO 3166-2:NC"],
  ["NZ", "NZL", "554", "ISO 3166-2:NZ"],
  ["NI", "NIC", "558", "ISO 3166-2:NI"],
  ["NE", "NER", "562", "ISO 3166-2:NE"],
  ["NG", "NGA", "566", "ISO 3166-2:NG"],
  ["NU", "NIU", "570", "ISO 3166-2:NU"],
  ["NF", "NFK", "574", "ISO 3166-2:NF"],
  ["MP", "MNP", "580", "ISO 3166-2:MP"],
  ["MK", "MKD", "807", "ISO 3166-2:MK"],
  ["NO", "NOR", "578", "ISO 3166-2:NO"],
  ["OM", "OMN", "512", "ISO 3166-2:OM"],
  ["PK", "PAK", "586", "ISO 3166-2:PK"],
  ["PW", "PLW", "585", "ISO 3166-2:PW"],
  ["PS", "PSE", "275", "ISO 3166-2:PS"],
  ["PA", "PAN", "591", "ISO 3166-2:PA"],
  ["PG", "PNG", "598", "ISO 3166-2:PG"],
  ["PY", "PRY", "600", "ISO 3166-2:PY"],
  ["PE", "PER", "604", "ISO 3166-2:PE"],
  ["PH", "PHL", "608", "ISO 3166-2:PH"],
  ["PN", "PCN", "612", "ISO 3166-2:PN"],
  ["PL", "POL", "616", "ISO 3166-2:PL"],
  ["PT", "PRT", "620", "ISO 3166-2:PT"],
  ["PR", "PRI", "630", "ISO 3166-2:PR"],
  ["QA", "QAT", "634", "ISO 3166-2:QA"],
  ["RE", "REU", "638", "ISO 3166-2:RE"],
  ["RO", "ROU", "642", "ISO 3166-2:RO"],
  ["RU", "RUS", "643", "ISO 3166-2:RU"],
  ["RW", "RWA", "646", "ISO 3166-2:RW"],
  ["SH", "SHN", "654", "ISO 3166-2:SH"],
  ["KN", "KNA", "659", "ISO 3166-2:KN"],
  ["LC", "LCA", "662", "ISO 3166-2:LC"],
  ["PM", "SPM", "666", "ISO 3166-2:PM"],
  ["VC", "VCT", "670", "ISO 3166-2:VC"],
  ["WS", "WSM", "882", "ISO 3166-2:WS"],
  ["SM", "SMR", "674", "ISO 3166-2:SM"],
  ["ST", "STP", "678", "ISO 3166-2:ST"],
  ["SA", "SAU", "682", "ISO 3166-2:SA"],
  ["SN", "SEN", "686", "ISO 3166-2:SN"],
  ["SC", "SYC", "690", "ISO 3166-2:SC"],
  ["SL", "SLE", "694", "ISO 3166-2:SL"],
  ["SG", "SGP", "702", "ISO 3166-2:SG"],
  ["SK", "SVK", "703", "ISO 3166-2:SK"],
  ["SI", "SVN", "705", "ISO 3166-2:SI"],
  ["SB", "SLB", "090", "ISO 3166-2:SB"],
  ["SO", "SOM", "706", "ISO 3166-2:SO"],
  ["ZA", "ZAF", "710", "ISO 3166-2:ZA"],
  ["GS", "SGS", "239", "ISO 3166-2:GS"],
  ["ES", "ESP", "724", "ISO 3166-2:ES"],
  ["LK", "LKA", "144", "ISO 3166-2:LK"],
  ["SD", "SDN", "729", "ISO 3166-2:SD"],
  ["SR", "SUR", "740", "ISO 3166-2:SR"],
  ["SJ", "SJM", "744", "ISO 3166-2:SJ"],
  ["SZ", "SWZ", "748", "ISO 3166-2:SZ"],
  ["SE", "SWE", "752", "ISO 3166-2:SE"],
  ["CH", "CHE", "756", "ISO 3166-2:CH"],
  ["SY", "SYR", "760", "ISO 3166-2:SY"],
  ["TW", "TWN", "158", "ISO 3166-2:TW"],
  ["TJ", "TJK", "762", "ISO 3166-2:TJ"],
  ["TZ", "TZA", "834", "ISO 3166-2:TZ"],
  ["TH", "THA", "764", "ISO 3166-2:TH"],
  ["TL", "TLS", "626", "ISO 3166-2:TL"],
  ["TG", "TGO", "768", "ISO 3166-2:TG"],
  ["TK", "TKL", "772", "ISO 3166-2:TK"],
  ["TO", "TON", "776", "ISO 3166-2:TO"],
  ["TT", "TTO", "780", "ISO 3166-2:TT"],
  ["TN", "TUN", "788", "ISO 3166-2:TN"],
  ["TR", "TUR", "792", "ISO 3166-2:TR"],
  ["TM", "TKM", "795", "ISO 3166-2:TM"],
  ["TC", "TCA", "796", "ISO 3166-2:TC"],
  ["TV", "TUV", "798", "ISO 3166-2:TV"],
  ["UG", "UGA", "800", "ISO 3166-2:UG"],
  ["UA", "UKR", "804", "ISO 3166-2:UA"],
  ["AE", "ARE", "784", "ISO 3166-2:AE"],
  ["GB", "GBR", "826", "ISO 3166-2:GB"],
  ["US", "USA", "840", "ISO 3166-2:US"],
  ["UM", "UMI", "581", "ISO 3166-2:UM"],
  ["UY", "URY", "858", "ISO 3166-2:UY"],
  ["UZ", "UZB", "860", "ISO 3166-2:UZ"],
  ["VU", "VUT", "548", "ISO 3166-2:VU"],
  ["VE", "VEN", "862", "ISO 3166-2:VE"],
  ["VN", "VNM", "704", "ISO 3166-2:VN"],
  ["VG", "VGB", "092", "ISO 3166-2:VG"],
  ["VI", "VIR", "850", "ISO 3166-2:VI"],
  ["WF", "WLF", "876", "ISO 3166-2:WF"],
  ["EH", "ESH", "732", "ISO 3166-2:EH"],
  ["YE", "YEM", "887", "ISO 3166-2:YE"],
  ["ZM", "ZMB", "894", "ISO 3166-2:ZM"],
  ["ZW", "ZWE", "716", "ISO 3166-2:ZW"],
  ["AX", "ALA", "248", "ISO 3166-2:AX"],
  ["BQ", "BES", "535", "ISO 3166-2:BQ"],
  ["CW", "CUW", "531", "ISO 3166-2:CW"],
  ["GG", "GGY", "831", "ISO 3166-2:GG"],
  ["IM", "IMN", "833", "ISO 3166-2:IM"],
  ["JE", "JEY", "832", "ISO 3166-2:JE"],
  ["ME", "MNE", "499", "ISO 3166-2:ME"],
  ["BL", "BLM", "652", "ISO 3166-2:BL"],
  ["MF", "MAF", "663", "ISO 3166-2:MF"],
  ["RS", "SRB", "688", "ISO 3166-2:RS"],
  ["SX", "SXM", "534", "ISO 3166-2:SX"],
  ["SS", "SSD", "728", "ISO 3166-2:SS"],
  ["XK", "XKK", "983", "ISO 3166-2:XK"]
];

// src/engine.ts
var retrieved = "2026-12-19";
var { products, edges, components, roles, companies } = network_default;
var materials = network_default.materials.map(
  ([id, name2, use, impact, alternative, source2]) => ({
    id,
    name: name2,
    use,
    impact,
    alternative,
    source: source2
  })
);
var series = [
  ...minerals_default.series,
  ...industry_default.series
];
var trade = industry_default.trade;
var indicators = environment_default.indicators;
var sources = [
  ...network_default.sources,
  ...minerals_default.sources,
  ...industry_default.sources,
  ...environment_default.sources
].map((x) => ({ unit: "Qualitative", retrieved, ...x }));
var source = (id) => sources.find((x) => x.id === id);
var getSeries = (id) => series.find((x) => x.id === id);
var prod = (id) => products.find((x) => x.id === id);
var mat = (id) => materials.find((x) => x.id === id);
var labels = Object.fromEntries(
  [...materials, ...products].map((x) => [x.id, x.name]).concat(components.map(([id, n]) => [id, n]))
);
var name = (id) => labels[id] || id;
var english = new Intl.DisplayNames(["en"], { type: "region" });
var country = (c) => ({
  CD: "DR Congo",
  KR: "South Korea",
  TW: "Taiwan",
  US: "United States",
  TR: "T\xFCrkiye",
  CI: "C\xF4te d\u2019Ivoire",
  LA: "Laos"
})[c] || english.of(c) || c;
var codes = Object.fromEntries(codes_default.map((row) => [row[2], row[0]]));
var unique = (a) => Array.from(new Set(a));
var period = (s, i = s.years.length - 1) => s.id === "beans" ? s.years[i] + "/" + String(s.years[i] + 1).slice(-2) : String(s.years[i]);
var seriesName = (s) => name(s.material) + " \xB7 " + (s.id === "chips" ? "Capacity" : s.stage);
function traverse(id, backward = false) {
  const seen = /* @__PURE__ */ new Set([id]);
  for (const node of seen)
    for (const [a, b] of edges)
      if ((backward ? b : a) === node) seen.add(backward ? a : b);
  return [...seen];
}
function paths(start, end, path = []) {
  if (path.includes(start)) return [];
  const p = [...path, start];
  return start === end ? [p] : edges.filter((e) => e[0] === start).flatMap((e) => paths(e[1], end, p));
}
var upstream = (p) => p ? traverse(p, true) : Object.keys(labels);
var dependent = (m) => products.filter((p) => upstream(p.id).includes(m));
var inProduct = (p, m) => !p || upstream(p).includes(m);
var forProduct = (p) => series.filter((s) => inProduct(p, s.material));
var forMaterial = (m) => series.filter((s) => s.material === m);
var countriesFor = (p) => unique([
  ...forProduct(p).flatMap(
    (s) => Object.entries(s.rows).filter(([, v]) => Number(v.at(-1)) > 0).map(([c]) => c)
  ),
  ...roles.filter((r) => inProduct(p, r[1])).map((r) => r[0]),
  ...trade.filter((t) => inProduct(p, t.material)).flatMap((t) => [t.from, t.to])
]).sort((a, b) => country(a).localeCompare(country(b)));
var countries = countriesFor("");
function stats(s, index = s.years.length - 1) {
  const reported = s.totals[index];
  const values = Object.entries(s.rows).flatMap(([cc, values2]) => {
    const v = values2[index];
    return v == null ? [] : [{ cc, v }];
  });
  if (!Number.isFinite(reported) || reported <= 0 || values.some((x) => !Number.isFinite(x.v) || x.v < 0))
    throw Error("Invalid totals or quantities: " + s.id);
  const sum = values.reduce((a, b) => a + b.v, 0);
  const base = Math.max(reported, sum);
  if (!Number.isFinite(base) || base <= 0 || !values.length)
    throw Error("Missing denominator or observations: " + s.id);
  const rows = values.map((x) => ({
    ...x,
    share: x.v / base * 100,
    estimated: s.estimated[index] || !!(s.years[index] === 2023 && s.estimated2023?.includes(x.cc))
  })).sort((a, b) => b.v - a.v);
  const residual = Math.max(0, 100 - 100 * sum / base);
  const low = rows.reduce((a, b) => a + b.share ** 2, 0), high = Math.min(1e4, low + residual ** 2);
  const usable = residual <= 20 + 1e-10;
  const band = !usable ? "Uncertain" : low >= 5e3 ? "High" : high < 2500 ? "Lower" : low >= 2500 && high < 5e3 ? "Moderate" : "Uncertain";
  return {
    s,
    index,
    reported,
    base,
    rows,
    leader: rows[0],
    residual,
    low,
    high,
    score: usable ? low / 100 : null,
    band,
    usable
  };
}
var byConcentration = (a, b) => Number(b.usable) - Number(a.usable) || b.low - a.low || a.s.id.localeCompare(b.s.id, "en");
var ranking = (p) => forProduct(p).map((s) => stats(s)).sort(byConcentration);
function phase(node) {
  return components.find((c) => c[0] === node)?.[2] || forMaterial(node)[0]?.stage || (node === "coffee" ? "Distribution" : "Assembly");
}
var scenarioTypes = [
  "Output reduction",
  "Temporary shutdown",
  "Import restriction"
];
function defaultScenario(product = "ev") {
  const s = forProduct(product).find((s2) => s2.id === "cobalt") || forProduct(product)[0];
  return {
    product,
    target: s.id,
    cc: stats(s).leader.cc,
    type: "Output reduction",
    severity: 50,
    days: 90,
    buffer: 0
  };
}
function simulate(x) {
  const { product, cc, type, target, days, buffer } = x;
  if (!prod(product) || typeof cc !== "string" || typeof target !== "string" || !scenarioTypes.includes(type) || !Number.isInteger(days) || days < 1 || days > 365 || !Number.isInteger(buffer) || buffer < 0 || buffer > 365 || !Number.isInteger(x.severity) || x.severity < 0 || x.severity > 100)
    throw Error("Invalid scenario inputs");
  const link = type === "Import restriction" ? trade.find((t) => t.id === target && t.from === cc) : void 0;
  const s = getSeries(target);
  if (type === "Import restriction" ? !link : !s || !(Number(s.rows[cc]?.at(-1)) > 0))
    throw Error("Missing baseline");
  const material = link?.material || s.material;
  if (!inProduct(product, material)) throw Error("Unrelated product");
  const a = link ? null : stats(s);
  const share = link ? 100 : a.rows.find((r) => r.cc === cc).share;
  const severity = type === "Temporary shutdown" ? 100 : x.severity;
  const acute = share * severity / 100;
  const uncovered = Math.max(0, days - buffer);
  const annual = acute * uncovered / 365;
  const alternatives = link ? trade.filter((t) => t.source === link.source && t.from !== cc).map((t) => t.from) : a.rows.filter((r) => r.cc !== cc && r.v > 0).map((r) => r.cc);
  return {
    material,
    cc,
    share,
    severity,
    acute,
    annual,
    uncovered,
    alternatives,
    unit: link?.unit,
    quantity: link ? link.value * annual / 100 : void 0,
    baselineStage: link ? "Trade" : s.id === "chips" ? "Fab capacity" : s.stage,
    baselineTotal: link?.value ?? a.base,
    baselinePeriod: link?.period || period(s),
    baselineUnit: link?.unit || s.unit,
    baselineValue: link?.value ?? a.rows.find((r) => r.cc === cc).v,
    baselineEstimated: link ? false : a.rows.find((r) => r.cc === cc).estimated,
    residual: a?.residual ?? null,
    scope: link ? country(link.from) + " to " + country(link.to) + " \xB7 " + link.period + " reported flow" : seriesName(s) + " \xB7 " + period(s),
    source: link?.source || s.source,
    paths: paths(material, product),
    downstream: dependent(material).map((p) => p.id),
    direct: edges.filter((e) => e[0] === material && inProduct(product, e[1])).map((e) => e[1]),
    link
  };
}
function aggregateParts(i) {
  if (!i.parts) return [];
  const entries = Object.entries(i.parts);
  if (Math.abs(entries.reduce((n, [, v]) => n + v, 0) - 100) > 0.1 || !Number.isFinite(i.value) || i.value < 0 || entries.some(
    ([k, v]) => !k.trim() || !Number.isFinite(v) || v < 0 || v > 100
  ))
    throw Error("Incompatible breakdown");
  return entries.map(([label, percent]) => ({
    label,
    percent,
    value: i.value * percent / 100
  }));
}
var layers = ["Network", "Production", "Trade"];
var initialMap = {
  material: "",
  stage: "",
  cc: "",
  band: "",
  coverage: "",
  layer: "Network",
  zoom: 1,
  dx: 0,
  dy: 0
};
var environmentalUnits = {
  "env-apple": ["kg CO\u2082e", "%"],
  "env-icct": ["kg CO\u2082e", "g CO\u2082e", "kWh"],
  "env-lithium": ["m\xB3"],
  "env-pvps": ["g CO\u2082e", "year", "kWh"],
  "env-tsmc": ["L", "kWh", "%"],
  "env-coffee": ["kg CO\u2082e"],
  "env-water": ["m\xB3"],
  "env-land": ["m\xB2"]
};
function calendarDate(s) {
  return /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
}
function validate() {
  const check = (ok, why) => {
    if (!ok) throw Error("Dataset validation: " + why);
  };
  const codes2 = new Set(Object.values(codes));
  const nonempty = (s) => typeof s === "string" && !!s.trim();
  const nodes = [
    ...products.map((x) => x.id),
    ...materials.map((x) => x.id),
    ...components.map((c) => c[0])
  ];
  check(
    nodes.every(nonempty) && unique(nodes).length === nodes.length,
    "duplicate or blank graph node"
  );
  check(
    components.every(
      ([id, label, stage]) => nonempty(label) && nonempty(stage) && edges.some((e) => e[0] === id) && dependent(id).length
    ),
    "orphan component"
  );
  check(
    unique(edges.map(([a, b]) => JSON.stringify([a, b]))).length === edges.length,
    "duplicate edge"
  );
  check(
    unique(
      trade.map(
        (t) => [t.from, t.to, t.period, t.note.match(/HS (\d{6})/)?.[1]].join("/")
      )
    ).length === trade.length,
    "duplicate trade observation"
  );
  check(
    unique(series.map((s) => [s.material, s.stage].join("/"))).length === series.length,
    "duplicate material stage"
  );
  check(
    unique(
      indicators.map(
        (i) => JSON.stringify([
          i.product,
          i.source,
          i.metric,
          i.basis,
          i.scope,
          i.period,
          i.stage,
          i.material
        ])
      )
    ).length === indicators.length,
    "duplicate indicator"
  );
  for (const data of [products, materials, sources, series, trade, indicators])
    check(
      data.every((x) => nonempty(x.id)) && data.length === unique(data.map((x) => x.id)).length,
      "duplicate id"
    );
  for (const s of sources)
    check(
      URL.canParse(s.url) && new URL(s.url).protocol === "https:" && !!new URL(s.url).hostname && calendarDate(s.retrieved) && s.retrieved <= retrieved && (["Undated", "Release date unspecified"].includes(s.date) || /^\d{4}(-\d\d){0,2}$/.test(s.date) && calendarDate(
        s.date + (s.date.length === 4 ? "-01-01" : s.date.length === 7 ? "-01" : "")
      ) && s.date <= s.retrieved) && [
        s.publisher,
        s.title,
        s.kind,
        s.date,
        s.period,
        s.metric,
        s.method,
        s.scope,
        s.limitations,
        s.retrieved,
        s.unit
      ].every(nonempty),
      s.id
    );
  for (const s of series) {
    check(
      source(s.source) && mat(s.material) && s.unit === source(s.source).unit && mapStages.includes(s.stage) && nonempty(s.note) && s.years.length > 0 && s.estimated.every((x) => typeof x === "boolean") && (!s.estimated2023 || s.estimated2023.every(
        (c) => s.years.includes(2023) && Object.hasOwn(s.rows, c)
      )) && s.totals.length === s.years.length && s.estimated.length === s.years.length,
      s.id
    );
    s.years.forEach((y, i) => {
      check(
        Number.isInteger(y) && y > 1900 && y <= Number(retrieved.slice(0, 4)) && Number.isFinite(s.totals[i]) && (s.unit !== "%" || s.totals[i] === 100) && (!i || y > s.years[i - 1]) && s.totals[i] > 0 && source(s.source).period.includes(String(y)),
        s.id + " period"
      );
      check(stats(s, i).base / s.totals[i] < 1.03, "large discrepancy " + s.id);
    });
    for (const [cc, vs] of Object.entries(s.rows))
      check(
        codes2.has(cc) && vs.length === s.years.length && vs.every(
          (v) => v === null || Number.isFinite(v) && v >= 0 && (s.unit !== "%" || v <= 100)
        ),
        s.id + cc
      );
  }
  for (const [a, b, id, role] of edges)
    check(
      nodes.includes(a) && nodes.includes(b) && nonempty(role) && source(id) && !traverse(b).includes(a),
      a + " \u2192 " + b
    );
  for (const t of trade)
    check(
      source(t.source) && ["kg", "USD"].includes(t.unit) && source(t.source).unit === t.unit && t.from !== t.to && /^\d{4}$/.test(t.period) && source(t.source).period === t.period && Number.isFinite(t.value) && source(t.source).url.includes(
        "/country/" + codes_default.find((r) => r[0] === t.to)?.[1] + "/year/" + t.period + "/tradeflow/Imports/"
      ) && source(t.source).url.endsWith("/" + t.note.match(/HS (\d{6})/)?.[1]) && t.value > 0 && mat(t.material) && [t.from, t.to].every((c) => Object.values(codes).includes(c)),
      t.id
    );
  for (const i of indicators) {
    check(
      source(i.source) && prod(i.product) && (!i.material || mat(i.material)) && Number.isFinite(i.value) && i.value >= 0 && (i.unit !== "%" || i.value <= 100) && environmentalUnits[i.source]?.includes(i.unit) && (!i.countries || i.countries.every((c) => codes2.has(c)) && unique(i.countries).length === i.countries.length) && (!i.material || inProduct(i.product, i.material)) && [
        i.metric,
        i.basis,
        i.scope,
        i.stage,
        i.note,
        i.period,
        i.boundary
      ].every(nonempty),
      i.id
    );
    aggregateParts(i);
  }
  for (const p of products)
    check(
      source(p.source) && edges.some((e) => e[1] === p.id) && forProduct(p.id).length && indicators.some((i) => i.product === p.id),
      p.id
    );
  for (const r of roles)
    check(
      source(r[4]) && nodes.includes(r[1]) && mapStages.includes(r[2]) && nonempty(r[3]) && codes2.has(r[0]),
      r[0]
    );
  for (const r of companies) check(source(r[3]) && nodes.includes(r[1]), r[0]);
  for (const m of materials)
    check(
      source(m.source) && forMaterial(m.id).length && dependent(m.id).length,
      m.id
    );
}
var mapStages = [
  "Extraction",
  "Cultivation",
  "Processing",
  "Manufacturing",
  "Assembly",
  "Trade"
];

// src/storage.ts
var pageNames = {
  dashboard: "Global dashboard",
  products: "Product explorer",
  map: "Supply chain map",
  resources: "Resource intelligence",
  risk: "Risk intelligence",
  environment: "Environmental impact",
  simulator: "Disruption simulator",
  compare: "Product comparison",
  evidence: "Evidence centre",
  saved: "Saved investigations",
  settings: "Settings",
  country: "Country profile"
};
var initial = {
  page: "dashboard",
  p: "",
  sid: "lithium",
  cc: "CN",
  compare: ["ev", "battery"],
  scenario: defaultScenario(),
  ran: false,
  map: initialMap
};
var empty = { entries: [], folders: ["Research"] };
var MAX_BYTES = 4e6;
var SCHEMA = 1;
var WorkspaceError = class extends Error {
};
function requireValue(ok, message) {
  if (!ok) throw new WorkspaceError(message);
}
var text = (s, l) => typeof s === "string" && s.length <= l && !/[\u0000\uD800-\uDFFF]/u.test(s);
var fields = (v, keys) => !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).every((k) => keys.split(" ").includes(k));
var bands = ["High", "Moderate", "Lower", "Uncertain"];
function validDate(date) {
  if (!text(date, 40) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(date) || !Number.isFinite(Date.parse(date)))
    return false;
  return new Date(date).toISOString().slice(0, 19) === date.slice(0, 19);
}
function validateNotebook(n) {
  requireValue(
    fields(n, "entries folders") && Array.isArray(n.entries) && Array.isArray(n.folders),
    "Expected a notebook with entries and folders."
  );
  requireValue(
    n.entries.length <= 500 && n.folders.length <= 80,
    "Workspace limit exceeded. Keep at most 500 investigations and 80 folders."
  );
  requireValue(
    n.folders.length > 0 && n.folders.every((f) => text(f, 60) && f.trim()) && unique(n.folders).length === n.folders.length,
    "Folders must be named and unique (up to 60 characters)."
  );
  const ids = /* @__PURE__ */ new Set();
  for (const [index, x] of n.entries.entries()) {
    const issue = "Investigation " + (index + 1);
    requireValue(
      fields(x, "id title folder date note view") && text(x.id, 100) && x.id.trim() && text(x.title, 120) && x.title.trim() && text(x.note, 5e3) && n.folders.includes(x.folder) && validDate(x.date),
      issue + " has an invalid ID, title, note, folder or UTC date."
    );
    requireValue(
      !ids.has(x.id),
      "Duplicate investigation ID in this file. Each ID must occur once."
    );
    ids.add(x.id);
    const v = x.view;
    requireValue(
      fields(v, "page p sid cc compare scenario ran map filters") && typeof v.page === "string" && Object.hasOwn(pageNames, v.page) && typeof v.p === "string" && (!v.p || prod(v.p)) && countries.includes(v.cc) && getSeries(v.sid) && Array.isArray(v.compare) && v.compare.length >= 2 && v.compare.length <= 3 && v.compare.every((id) => prod(id)) && unique(v.compare).length === v.compare.length && typeof v.ran === "boolean",
      issue + " has an invalid view or selection."
    );
    const f = v.map;
    requireValue(
      fields(f, "dx dy zoom layer cc material stage band coverage") && [f.dx, f.dy, f.zoom].every(Number.isFinite) && f.zoom >= 1 && f.zoom <= 8 && Math.abs(f.dx) <= 4e3 && Math.abs(f.dy) <= 1800 && layers.includes(f.layer) && (f.cc === "" || countries.includes(f.cc)) && (f.material === "" || mat(f.material)) && ["", ...bands].includes(f.band) && ["", "Numeric", "Context"].includes(f.coverage) && ["", ...mapStages].includes(f.stage),
      issue + " has an invalid map."
    );
    if (v.page === "country")
      requireValue(
        countriesFor(v.p).includes(v.cc),
        issue + " has an unrelated country."
      );
    if (v.page === "map")
      requireValue(
        (!f.material || inProduct(v.p, f.material)) && (!f.cc || countriesFor(v.p).includes(f.cc)),
        issue + " has an unrelated map selection."
      );
    const q = v.filters;
    if (q !== void 0)
      requireValue(
        fields(q, "stage impact region year band trace graphStage") && Object.values(q).every((y) => text(y, 60)) && (!q.region || countries.includes(q.region)) && (!q.impact || mat(q.impact)) && (!q.trace || q.trace !== v.p && upstream(v.p).includes(q.trace)) && (!q.band || bands.includes(q.band)) && (!q.stage || indicators.some((i) => i.stage === q.stage)) && (!q.year || getSeries(v.sid).years.some((y) => String(y) === q.year)) && (!q.graphStage || upstream(v.p).some((n2) => phase(n2) === q.graphStage)),
        issue + " has invalid filters."
      );
    requireValue(
      fields(v.scenario, "product target cc type severity days buffer") && (v.page !== "simulator" || v.scenario.product === v.p) && (v.scenario.type !== "Temporary shutdown" || v.scenario.severity === 100),
      issue + " has an invalid scenario."
    );
    try {
      simulate(v.scenario);
    } catch {
      throw new WorkspaceError(
        issue + " has invalid scenario inputs or an unavailable baseline."
      );
    }
  }
  return n;
}
function serializeBackup(book) {
  validateNotebook(book);
  const json = JSON.stringify({
    schemaVersion: SCHEMA,
    folders: book.folders,
    entries: book.entries
  });
  requireValue(
    new TextEncoder().encode(json).byteLength <= MAX_BYTES,
    "The combined workspace exceeds 4 MB. Shorten notes or use Export with notes for individual records."
  );
  return json;
}

// src/server.ts
function init(db) {
  validate();
  db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS workspace_revision(singleton INTEGER PRIMARY KEY CHECK(singleton=1), revision INTEGER NOT NULL);
 INSERT OR IGNORE INTO workspace_revision VALUES (1,0);
 CREATE TABLE IF NOT EXISTS folder(name TEXT PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS investigation(id TEXT PRIMARY KEY,title TEXT,note TEXT,folder TEXT REFERENCES folder(name),saved TEXT,view TEXT);
 CREATE TEMP TABLE source(id TEXT PRIMARY KEY,title TEXT,metadata TEXT);
 CREATE TEMP TABLE region(code TEXT PRIMARY KEY,name TEXT);
 CREATE TEMP TABLE node(id TEXT PRIMARY KEY,label TEXT,stage TEXT,kind TEXT);
 CREATE TEMP TABLE edge(origin TEXT REFERENCES node(id),destination TEXT REFERENCES node(id),evidence TEXT REFERENCES source(id),use TEXT,PRIMARY KEY(origin,destination));
 CREATE TEMP TABLE company(name TEXT,node TEXT REFERENCES node(id),role TEXT,source TEXT REFERENCES source(id));
 CREATE TEMP TABLE facility(id TEXT PRIMARY KEY,company TEXT,region TEXT REFERENCES region(code),source TEXT REFERENCES source(id));
 CREATE TEMP TABLE series(id TEXT PRIMARY KEY,node TEXT REFERENCES node(id),stage TEXT,unit TEXT,source TEXT REFERENCES source(id));
 CREATE TEMP TABLE production(series TEXT REFERENCES series(id),region TEXT REFERENCES region(code),year INTEGER,amount REAL,estimated INTEGER,PRIMARY KEY(series,region,year));
 CREATE INDEX temp.by_region ON production(region,year);
 CREATE TEMP TABLE trade(id TEXT PRIMARY KEY,node TEXT REFERENCES node(id),origin TEXT REFERENCES region(code),destination TEXT REFERENCES region(code),amount REAL,unit TEXT,period TEXT,source TEXT REFERENCES source(id));
 CREATE TEMP TABLE indicator(id TEXT PRIMARY KEY,product TEXT REFERENCES node(id),metric TEXT,value REAL,unit TEXT,basis TEXT,source TEXT REFERENCES source(id),details TEXT);
 BEGIN;`);
  const add = (table, ...row) => db.prepare(
    "INSERT INTO " + table + " VALUES (" + row.map(() => "?").join(",") + ")"
  ).run(...row);
  for (const s of sources) add("source", s.id, s.title, JSON.stringify(s));
  for (const cc of unique([
    ...countries,
    ...series.flatMap((s) => Object.keys(s.rows))
  ]))
    add("region", cc, country(cc));
  for (const [id, label] of Object.entries(labels))
    add(
      "node",
      id,
      label,
      phase(id),
      prod(id) ? "product" : mat(id) ? "material" : "component"
    );
  for (const e of edges) add("edge", ...e);
  for (const co of companies) add("company", ...co);
  for (const s of series) {
    add("series", s.id, s.material, s.stage, s.unit, s.source);
    for (const [cc, rows] of Object.entries(s.rows))
      rows.forEach(
        (v, i) => add(
          "production",
          s.id,
          cc,
          s.years[i],
          v,
          Number(
            s.estimated[i] || s.years[i] === 2023 && !!s.estimated2023?.includes(cc)
          )
        )
      );
  }
  for (const t of trade)
    add(
      "trade",
      t.id,
      t.material,
      t.from,
      t.to,
      t.value,
      t.unit,
      t.period,
      t.source
    );
  for (const i of indicators)
    add(
      "indicator",
      i.id,
      i.product,
      i.metric,
      i.value,
      i.unit,
      i.basis,
      i.source,
      JSON.stringify(i)
    );
  db.exec("COMMIT");
}
function load(db) {
  const folders = db.prepare("SELECT name FROM folder ORDER BY rowid").all().map((x) => String(x.name));
  if (!folders.length) return empty;
  const entries = db.prepare("SELECT * FROM investigation ORDER BY rowid").all().map((x) => ({
    id: String(x.id),
    title: String(x.title),
    note: String(x.note),
    folder: String(x.folder),
    date: String(x.saved),
    view: JSON.parse(String(x.view))
  }));
  return validateNotebook({ folders, entries });
}
function revision(db) {
  return '"' + String(
    db.prepare("SELECT revision FROM workspace_revision WHERE singleton=1").get().revision
  ) + '"';
}
var Conflict = class extends Error {
};
function save(db, n, expected) {
  serializeBackup(n);
  db.exec("BEGIN IMMEDIATE");
  try {
    if (expected !== void 0 && expected !== revision(db))
      throw new Conflict();
    db.exec("DELETE FROM investigation;DELETE FROM folder;");
    for (const f of n.folders)
      db.prepare("INSERT INTO folder VALUES (?)").run(f);
    for (const x of n.entries)
      db.prepare("INSERT INTO investigation VALUES (?,?,?,?,?,?)").run(
        x.id,
        x.title,
        x.note,
        x.folder,
        x.date,
        JSON.stringify(x.view)
      );
    db.exec("UPDATE workspace_revision SET revision=revision+1");
    const tag = revision(db);
    db.exec("COMMIT");
    return tag;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
function backend(db, html, port, previewPort = port) {
  return createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
    );
    const reply = (status, value) => {
      res.statusCode = status;
      res.end(JSON.stringify(value));
    };
    try {
      const path = req.url || "", host = req.headers.host || "";
      if (![port, previewPort].some(
        (p) => ["localhost:" + p, "127.0.0.1:" + p].includes(host)
      ) || req.headers.origin && req.headers.origin !== "http://" + host)
        return reply(403, "Local access only");
      if (req.method === "GET") {
        if (path === "/" || path === "/index.html") {
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(
            html.replace('data-backend="offline"', 'data-backend="local"')
          );
          return;
        }
        if (path === "/api/investigations") {
          db.exec("BEGIN");
          try {
            res.setHeader("ETag", revision(db));
            const n = load(db);
            db.exec("COMMIT");
            return reply(200, n);
          } catch (e) {
            if (db.isTransaction) db.exec("ROLLBACK");
            throw e;
          }
        }
        if (path === "/api/catalog")
          return reply(200, {
            products,
            series,
            indicators,
            trade,
            sources,
            edges,
            materials
          });
        if (/^\/api\/country\/[A-Z]{2}$/.test(path) && countries.includes(path.slice(-2)))
          return reply(
            200,
            db.prepare(
              "SELECT p.*,s.unit,s.stage,s.source FROM production p JOIN series s ON s.id=p.series WHERE region=? ORDER BY year DESC"
            ).all(path.slice(-2))
          );
        if (path === "/api/risks") return reply(200, ranking(""));
      }
      if (path === "/api/investigations" && req.method === "PUT" || path === "/api/scenario" && req.method === "POST") {
        if (req.headers["x-opentrace"] !== "workspace" || req.headers["content-type"] !== "application/json")
          return reply(403, "Invalid request");
        let size = 0;
        const bytes = [];
        for await (const block of req) {
          size += block.length;
          if (size > MAX_BYTES) return reply(413, "Request too large");
          bytes.push(block);
        }
        const data = JSON.parse(
          new TextDecoder("utf-8", { fatal: true }).decode(
            Buffer.concat(bytes)
          )
        );
        if (path === "/api/scenario") return reply(200, simulate(data));
        res.setHeader("ETag", save(db, data, req.headers["if-match"] ?? '"0"'));
        return reply(200, { ok: true });
      }
      reply(404, "Unknown resource");
    } catch (e) {
      if (e instanceof Conflict)
        return reply(409, "Workspace changed. Reload before saving.");
      console.error("Request failed", e instanceof Error ? e.name : "error");
      reply(400, "Request could not be processed");
    }
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.env.OPENTRACE_HOME || join(homedir(), ".opentrace");
  mkdirSync(root, { recursive: true, mode: 448 });
  const db = new DatabaseSync(join(root, "workspace.sqlite"));
  init(db);
  const portArg = process.argv.indexOf("--port");
  const port = Number(
    portArg >= 0 ? process.argv[portArg + 1] : process.env.PORT || 4180
  );
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw Error("Select a valid port from 1 to 65535.");
  const html = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "index.html"),
    "utf8"
  );
  const previewIndex = process.argv.indexOf("--preview-port");
  const previewPort = previewIndex >= 0 ? Number(process.argv[previewIndex + 1]) : port;
  if (!Number.isInteger(previewPort) || previewPort < 1 || previewPort > 65535)
    throw Error("Invalid preview port.");
  backend(db, html, port, previewPort).listen(
    port,
    "127.0.0.1",
    () => console.log("OpenTrace is available at http://127.0.0.1:" + port)
  );
}
export {
  backend,
  init,
  load,
  revision,
  save
};
