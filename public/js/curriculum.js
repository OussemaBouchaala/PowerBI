// Curriculum map. Lesson bodies live in /content/lessons/<id>.md and lab briefs in /content/labs/<id>.md.
// The four PL-300 skill areas (prepare, model, visualize and analyze, manage and secure) are covered by tracks 2-6.

export const TRACKS = [
  {
    id: "start",
    title: "Get started",
    icon: "🚲",
    summary: "What Power BI is for, how a report works, and the Velo Tunis data you will use all along.",
    lessons: [
      { id: "l01-what-is-power-bi", title: "What Power BI is for", minutes: 15 },
      { id: "l02-reading-a-report", title: "Reading a report: visuals, filters, totals", minutes: 20 },
    ],
  },
  {
    id: "prepare",
    title: "Prepare data with Power Query",
    icon: "🧹",
    exam: "Prepare the data",
    summary: "Connect, profile, clean, shape and combine data, and read the M code Power Query writes for you.",
    lessons: [
      { id: "l03-power-query-steps", title: "Power Query and applied steps", minutes: 20 },
      { id: "l04-clean-types-text", title: "Clean: types, text and errors", minutes: 25 },
      { id: "l05-shape-unpivot-group", title: "Shape: unpivot and group by", minutes: 25 },
      { id: "l06-combine-merge-append", title: "Combine: append and merge", minutes: 25 },
    ],
  },
  {
    id: "model",
    title: "Model the data",
    icon: "⭐",
    exam: "Model the data",
    summary: "Star schemas, relationships, filter direction and a proper date table: the part that makes DAX easy.",
    lessons: [
      { id: "l07-star-schema", title: "Star schema: facts and dimensions", minutes: 20 },
      { id: "l08-relationships", title: "Relationships: cardinality and filter direction", minutes: 25 },
      { id: "l09-date-table", title: "A proper date table", minutes: 20 },
    ],
  },
  {
    id: "dax",
    title: "Calculate with DAX",
    icon: "🧮",
    exam: "Model the data",
    summary: "Measures, iterators, filter context, CALCULATE, context transition and time intelligence, run live in the sandbox.",
    lessons: [
      { id: "l10-columns-vs-measures", title: "Calculated columns vs measures", minutes: 25 },
      { id: "l11-aggregations-iterators", title: "Aggregations and iterators", minutes: 25 },
      { id: "l12-filter-context-calculate", title: "Filter context and CALCULATE", minutes: 30 },
      { id: "l13-context-transition", title: "Row context and context transition", minutes: 30 },
      { id: "l14-time-intelligence", title: "Time intelligence", minutes: 25 },
      { id: "l15-clean-dax", title: "Clean DAX: VAR, DIVIDE, SWITCH, RANKX", minutes: 25 },
    ],
  },
  {
    id: "visualize",
    title: "Visualize and analyze",
    icon: "📊",
    exam: "Visualize and analyze the data",
    summary: "Pick the right visual, wire up slicers and drill, design readable and accessible reports.",
    lessons: [
      { id: "l16-choosing-visuals", title: "Choosing the right visual", minutes: 20 },
      { id: "l17-interactions-drill", title: "Slicers, filters, drill and interactions", minutes: 25 },
      { id: "l18-design-accessibility", title: "Report design, accessibility and analysis features", minutes: 20 },
    ],
  },
  {
    id: "manage",
    title: "Deploy, share and secure",
    icon: "🔐",
    exam: "Manage and secure Power BI",
    summary: "Workspaces, apps, refresh and gateways, row-level security and governance in the Power BI service.",
    lessons: [
      { id: "l19-publish-share-refresh", title: "Publish, share and refresh", minutes: 25 },
      { id: "l20-rls-governance", title: "Row-level security and governance", minutes: 25 },
    ],
  },
];

// Practice labs. kind: dax | pq | model | visual. Each lab's brief is /content/labs/<id>.md.
// The reference solutions are only used by the checker (and the tests); learners never see them unless they ask.
export const LABS = [
  // ---------------------------------------------------------------- Power Query
  {
    id: "p1-headers-types", kind: "pq", track: "prepare", after: "l03-power-query-steps", title: "Headers and types", minutes: 15,
    queries: {
      Orders: [
        ["OrderID", "OrderDate", "City", "Quantity", "UnitPrice"],
        ["5001", "2026-01-03", "Tunis", "2", "120"],
        ["5002", "2026-01-03", "Sfax", "1", "2400"],
        ["5003", "2026-01-04", "Sousse", "4", "15"],
        ["5004", "2026-01-05", "Tunis", "1", "1300"],
        ["5005", "2026-01-06", "Bizerte", "3", "35"],
      ],
    },
    main: "Orders",
    solution: [
      { type: "promoteHeaders" },
      { type: "changeType", params: { col: "OrderID", to: "whole" } },
      { type: "changeType", params: { col: "OrderDate", to: "date" } },
      { type: "changeType", params: { col: "Quantity", to: "whole" } },
      { type: "changeType", params: { col: "UnitPrice", to: "number" } },
    ],
    checkTypes: true,
  },
  {
    id: "p2-clean-customers", kind: "pq", track: "prepare", after: "l04-clean-types-text", title: "Clean a messy customer list", minutes: 20,
    queries: {
      Customers: [
        ["Customer", "City", "Segment"],
        ["  amira ben salah", "tunis", "Retail"],
        ["YOUSSEF TRABELSI ", "Sfax", "Retail"],
        ["", "", ""],
        ["salma gharbi", "SOUSSE", "Retail"],
        ["Cyclo Club Sfax", "Sfax", "Biz"],
        ["amira ben salah", "Tunis", "Retail"],
        ["Sahel Rentals", "sousse", "Biz"],
      ],
    },
    main: "Customers",
    solution: [
      { type: "promoteHeaders" },
      { type: "removeBlankRows" },
      { type: "transformText", params: { col: "Customer", fn: "trim" } },
      { type: "transformText", params: { col: "Customer", fn: "proper" } },
      { type: "transformText", params: { col: "City", fn: "proper" } },
      { type: "replaceValues", params: { col: "Segment", find: "Biz", replace: "Business" } },
      { type: "removeDuplicates", params: { cols: ["Customer"] } },
    ],
  },
  {
    id: "p3-fix-errors", kind: "pq", track: "prepare", after: "l04-clean-types-text", title: "Find and fix conversion errors", minutes: 15,
    queries: {
      Prices: [
        ["Product", "Price"],
        ["Helmet", "120"],
        ["Bike Lock", "60"],
        ["Water Bottle", "n/a"],
        ["Lights Set", "45"],
        ["Gloves", "35"],
        ["Discontinued: Bell", "-"],
      ],
    },
    main: "Prices",
    solution: [
      { type: "promoteHeaders" },
      { type: "replaceValues", params: { col: "Price", find: "n/a", replace: "15" } },
      { type: "changeType", params: { col: "Price", to: "number" } },
      { type: "removeErrors", params: { col: "Price" } },
    ],
    checkTypes: true,
  },
  {
    id: "p4-unpivot-targets", kind: "pq", track: "prepare", after: "l05-shape-unpivot-group", title: "Unpivot monthly targets", minutes: 15,
    queries: {
      Targets: [
        ["City", "Jan", "Feb", "Mar"],
        ["Tunis", "12000", "12500", "15000"],
        ["Sfax", "8000", "8200", "9000"],
        ["Sousse", "7000", "7300", "8100"],
      ],
    },
    main: "Targets",
    solution: [
      { type: "promoteHeaders" },
      { type: "unpivot", params: { keep: ["City"], attr: "Month", value: "Target" } },
      { type: "changeType", params: { col: "Target", to: "number" } },
    ],
    checkTypes: true,
  },
  {
    id: "p5-group-cities", kind: "pq", track: "prepare", after: "l05-shape-unpivot-group", title: "Group sales by city", minutes: 15,
    queries: {
      Orders: [
        ["OrderID", "City", "Amount"],
        ["5001", "Tunis", "240"],
        ["5002", "Sfax", "2400"],
        ["5003", "Tunis", "60"],
        ["5004", "Sousse", "1300"],
        ["5005", "Sfax", "105"],
        ["5006", "Tunis", "90"],
      ],
    },
    main: "Orders",
    solution: [
      { type: "promoteHeaders" },
      { type: "changeType", params: { col: "Amount", to: "number" } },
      { type: "groupBy", params: { keys: ["City"], op: "sum", col: "Amount", name: "Total Amount" } },
    ],
  },
  {
    id: "p6-append-merge", kind: "pq", track: "prepare", after: "l06-combine-merge-append", title: "Append two stores, merge in categories", minutes: 20,
    queries: {
      TunisSales: [
        ["Product", "Quantity"],
        ["Helmet", "3"],
        ["Road Bike R1", "1"],
        ["Gloves", "2"],
      ],
      SfaxSales: [
        ["Product", "Quantity"],
        ["Jersey", "4"],
        ["Helmet", "1"],
      ],
      Products: [
        ["Product", "Category"],
        ["Helmet", "Accessories"],
        ["Road Bike R1", "Bikes"],
        ["Gloves", "Clothing"],
        ["Jersey", "Clothing"],
      ],
    },
    headers: true,
    main: "TunisSales",
    solution: [
      { type: "append", params: { query: "SfaxSales" } },
      { type: "merge", params: { query: "Products", leftKey: "Product", rightKey: "Product", cols: "Category", kind: "left outer" } },
    ],
    mustUse: ["append", "merge"],
  },

  // ---------------------------------------------------------------- Modeling
  {
    id: "m1-build-star", kind: "model", track: "model", after: "l08-relationships", title: "Wire up the Velo Tunis star schema", minutes: 15,
    expected: [
      { from: "Sales[ProductKey]", to: "Product[ProductKey]" },
      { from: "Sales[CustomerKey]", to: "Customer[CustomerKey]" },
      { from: "Sales[OrderDate]", to: "Date[Date]" },
    ],
    dateTable: "Date",
  },
  {
    id: "m2-fact-or-dimension", kind: "classify", track: "model", after: "l07-star-schema", title: "Fact or dimension?", minutes: 10,
    items: [
      { name: "Sales (OrderID, OrderDate, ProductKey, CustomerKey, Quantity, UnitPrice)", answer: "Fact" },
      { name: "Product (ProductKey, Product, Category, Color, ListPrice)", answer: "Dimension" },
      { name: "Store visits (VisitDate, StoreKey, Visitors)", answer: "Fact" },
      { name: "Customer (CustomerKey, Customer, City, Segment)", answer: "Dimension" },
      { name: "Date (Date, Year, Month, Quarter)", answer: "Dimension" },
      { name: "Repairs (RepairID, Date, ProductKey, Hours, Cost)", answer: "Fact" },
    ],
    options: ["Fact", "Dimension"],
  },

  // ---------------------------------------------------------------- DAX
  {
    id: "d1-amount-column", kind: "dax", track: "dax", after: "l10-columns-vs-measures", title: "Your first calculated column", minutes: 10,
    starter: "Sales[Amount] = ",
    expects: [{ type: "column", table: "Sales", name: "Amount", reference: "Sales[Quantity] * Sales[UnitPrice]" }],
  },
  {
    id: "d2-first-measures", kind: "dax", track: "dax", after: "l10-columns-vs-measures", title: "Total Sales and Total Quantity", minutes: 10,
    setup: ["Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]"],
    starter: "Total Sales = \nTotal Quantity = ",
    expects: [
      { type: "measure", name: "Total Sales", reference: "SUM(Sales[Amount])", by: ["Product[Category]", "Date[Year]"] },
      { type: "measure", name: "Total Quantity", reference: "SUM(Sales[Quantity])", by: ["Product[Category]", "Customer[City]"] },
    ],
  },
  {
    id: "d3-profit-margin", kind: "dax", track: "dax", after: "l11-aggregations-iterators", title: "Cost, profit and margin %", minutes: 20,
    setup: ["Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]", "Total Sales = SUM(Sales[Amount])"],
    starter: "Total Cost = \nProfit = \nMargin % = ",
    expects: [
      { type: "measure", name: "Total Cost", reference: "SUMX(Sales, Sales[Quantity] * Sales[UnitCost])", by: ["Product[Category]", "Date[Year]"] },
      { type: "measure", name: "Profit", reference: "[Total Sales] - SUMX(Sales, Sales[Quantity] * Sales[UnitCost])", by: ["Product[Category]"] },
      { type: "measure", name: "Margin %", reference: "DIVIDE([Total Sales] - SUMX(Sales, Sales[Quantity] * Sales[UnitCost]), [Total Sales])", by: ["Product[Category]", "Product[Product]"] },
    ],
    mustUse: ["SUMX", "DIVIDE"],
  },
  {
    id: "d4-orders-aov", kind: "dax", track: "dax", after: "l11-aggregations-iterators", title: "Orders and average order value", minutes: 15,
    setup: ["Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]", "Total Sales = SUM(Sales[Amount])"],
    starter: "Orders = \nAvg Order Value = ",
    expects: [
      { type: "measure", name: "Orders", reference: "DISTINCTCOUNT(Sales[OrderID])", by: ["Customer[City]", "Date[Year]"] },
      { type: "measure", name: "Avg Order Value", reference: "DIVIDE([Total Sales], DISTINCTCOUNT(Sales[OrderID]))", by: ["Customer[Segment]", "Date[Quarter]"] },
    ],
    mustUse: ["DISTINCTCOUNT", "DIVIDE"],
  },
  {
    id: "d5-related-column", kind: "dax", track: "dax", after: "l11-aggregations-iterators", title: "Bring the category into Sales with RELATED", minutes: 10,
    starter: "Sales[Category] = ",
    expects: [{ type: "column", table: "Sales", name: "Category", reference: "RELATED(Product[Category])" }],
    mustUse: ["RELATED"],
  },
  {
    id: "d6-bike-sales", kind: "dax", track: "dax", after: "l12-filter-context-calculate", title: "Bike Sales with CALCULATE", minutes: 15,
    setup: ["Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]", "Total Sales = SUM(Sales[Amount])"],
    starter: "Bike Sales = ",
    expects: [{ type: "measure", name: "Bike Sales", reference: "CALCULATE([Total Sales], Product[Category] = \"Bikes\")", by: ["Customer[City]", "Date[Year]", "Product[Category]"] }],
    mustUse: ["CALCULATE"],
  },
  {
    id: "d7-share-of-total", kind: "dax", track: "dax", after: "l12-filter-context-calculate", title: "% of all categories", minutes: 15,
    setup: ["Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]", "Total Sales = SUM(Sales[Amount])"],
    starter: "All Categories Sales = \nCategory Share % = ",
    expects: [
      { type: "measure", name: "All Categories Sales", reference: "CALCULATE([Total Sales], ALL(Product))", by: ["Product[Category]", "Date[Year]"] },
      { type: "measure", name: "Category Share %", reference: "DIVIDE([Total Sales], CALCULATE([Total Sales], ALL(Product)))", by: ["Product[Category]", "Product[Product]"], filters: [["Date[Year]", 2026]] },
    ],
    mustUse: ["CALCULATE", "DIVIDE"],
  },
  {
    id: "d8-big-lines", kind: "dax", track: "dax", after: "l12-filter-context-calculate", title: "Sales from bulk order lines", minutes: 15,
    setup: ["Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]", "Total Sales = SUM(Sales[Amount])"],
    starter: "Bulk Line Sales = ",
    expects: [{ type: "measure", name: "Bulk Line Sales", reference: "CALCULATE([Total Sales], Sales[Quantity] >= 3)", by: ["Product[Category]", "Customer[Segment]"] }],
    mustUse: ["CALCULATE"],
  },
  {
    id: "d9-big-customers", kind: "dax", track: "dax", after: "l13-context-transition", title: "How many customers spent over 20,000 TND?", minutes: 20,
    setup: ["Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]", "Total Sales = SUM(Sales[Amount])"],
    starter: "Big Customers = ",
    expects: [{ type: "measure", name: "Big Customers", reference: "COUNTROWS(FILTER(Customer, [Total Sales] > 20000))", by: ["Customer[City]", "Date[Year]"] }],
    mustUse: ["FILTER"],
  },
  {
    id: "d10-ytd", kind: "dax", track: "dax", after: "l14-time-intelligence", title: "Sales year to date", minutes: 15,
    setup: ["Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]", "Total Sales = SUM(Sales[Amount])"],
    starter: "Sales YTD = ",
    expects: [{ type: "measure", name: "Sales YTD", reference: "TOTALYTD([Total Sales], 'Date'[Date])", by: ["Date[Month]"], filters: [["Date[Year]", 2026]] },
      { type: "measure", name: "Sales YTD", reference: "TOTALYTD([Total Sales], 'Date'[Date])", by: ["Date[Year]"] }],
  },
  {
    id: "d11-yoy", kind: "dax", track: "dax", after: "l14-time-intelligence", title: "Last year and year-over-year growth", minutes: 20,
    setup: ["Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]", "Total Sales = SUM(Sales[Amount])"],
    starter: "Sales LY = \nYoY % = ",
    expects: [
      { type: "measure", name: "Sales LY", reference: "CALCULATE([Total Sales], SAMEPERIODLASTYEAR('Date'[Date]))", by: ["Date[Month]"], filters: [["Date[Year]", 2026]] },
      { type: "measure", name: "YoY %", reference: "DIVIDE([Total Sales] - CALCULATE([Total Sales], SAMEPERIODLASTYEAR('Date'[Date])), CALCULATE([Total Sales], SAMEPERIODLASTYEAR('Date'[Date])))", by: ["Date[Quarter]", "Product[Category]"], filters: [["Date[Year]", 2026]] },
    ],
    mustUse: ["DIVIDE"],
  },
  {
    id: "d12-rank-products", kind: "dax", track: "dax", after: "l15-clean-dax", title: "Rank products by sales", minutes: 15,
    setup: ["Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]", "Total Sales = SUM(Sales[Amount])"],
    starter: "Product Rank = ",
    expects: [{ type: "measure", name: "Product Rank", reference: "RANKX(ALL(Product[Product]), [Total Sales])", by: ["Product[Product]"] },
      { type: "measure", name: "Product Rank", reference: "RANKX(ALL(Product[Product]), [Total Sales])", by: ["Product[Product]"], filters: [["Customer[City]", "Tunis"]] }],
    mustUse: ["RANKX"],
    ignoreTotal: true,
  },
  {
    id: "d13-price-band", kind: "dax", track: "dax", after: "l15-clean-dax", title: "Price bands with SWITCH(TRUE())", minutes: 15,
    starter: "Product[Price Band] = ",
    expects: [{ type: "column", table: "Product", name: "Price Band", reference: "SWITCH(TRUE(), Product[ListPrice] >= 1000, \"Premium\", Product[ListPrice] >= 60, \"Mid\", \"Budget\")" }],
    mustUse: ["SWITCH"],
  },

  // ---------------------------------------------------------------- Visuals
  {
    id: "v1-trend", kind: "visual", track: "visualize", after: "l16-choosing-visuals", title: "Show the 2026 monthly trend", minutes: 10,
    question: "The owner asks: \"How did sales move month by month in 2026?\"",
    filters: [["Date[Year]", 2026]],
    expected: { visual: ["line", "column"], axis: ["Date[Month]"], measure: ["Total Sales"] },
    best: "line",
  },
  {
    id: "v2-compare-cities", kind: "visual", track: "visualize", after: "l16-choosing-visuals", title: "Compare cities", minutes: 10,
    question: "The sales manager asks: \"Which city sells the most, and by how much?\"",
    filters: [],
    expected: { visual: ["bar", "column"], axis: ["Customer[City]"], measure: ["Total Sales"] },
    best: "bar",
  },
  {
    id: "v3-kpi-card", kind: "visual", track: "visualize", after: "l16-choosing-visuals", title: "One number for the top of the page", minutes: 5,
    question: "The report opens with a headline: \"How many orders did we take in total?\"",
    filters: [],
    expected: { visual: ["card"], axis: [""], measure: ["Orders"] },
    best: "card",
  },
];

export const VISUAL_MEASURES = {
  "Total Sales": "SUM(Sales[Amount])",
  "Total Quantity": "SUM(Sales[Quantity])",
  "Orders": "DISTINCTCOUNT(Sales[OrderID])",
  "Margin %": "DIVIDE([Total Sales] - SUMX(Sales, Sales[Quantity] * Sales[UnitCost]), [Total Sales])",
};

export const VISUAL_AXES = ["", "Date[Year]", "Date[Month]", "Date[Quarter]", "Product[Category]", "Product[Product]", "Customer[City]", "Customer[Segment]"];

export const BADGES = [
  { id: "first-lesson", icon: "🎓", title: "First lesson", test: (s) => s.lessonsDone >= 1 },
  { id: "first-lab", icon: "🧪", title: "First lab passed", test: (s) => s.labsDone >= 1 },
  { id: "query-cleaner", icon: "🧹", title: "Power Query cleaner", test: (s) => s.labsByKind.pq >= 4 },
  { id: "modeler", icon: "⭐", title: "Star modeler", test: (s) => s.labsByKind.model >= 1 && s.labsByKind.classify >= 1 },
  { id: "calculate", icon: "🧮", title: "CALCULATE whisperer", test: (s) => s.labsByKind.dax >= 8 },
  { id: "time-traveller", icon: "⏳", title: "Time traveller", test: (s) => s.labIds.has("d10-ytd") && s.labIds.has("d11-yoy") },
  { id: "storyteller", icon: "📊", title: "Storyteller", test: (s) => s.labsByKind.visual >= 3 },
  { id: "streak-3", icon: "🔥", title: "3-day streak", test: (s) => s.bestStreak >= 3 },
  { id: "streak-7", icon: "🔥", title: "7-day streak", test: (s) => s.bestStreak >= 7 },
  { id: "reviewer", icon: "🃏", title: "50 flashcard reviews", test: (s) => s.reviews >= 50 },
  { id: "exam-ready", icon: "🏆", title: "Passed every track exam", test: (s) => s.examsPassed >= 6 },
];

export function allLessons() {
  return TRACKS.flatMap((t) => t.lessons.map((l) => ({ ...l, track: t.id })));
}
export function labsFor(lessonId) {
  return LABS.filter((l) => l.after === lessonId);
}
