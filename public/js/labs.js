// The practice labs. A brief lives in /content/labs/<id>.md; `after` is the lesson a lab belongs to.
//   dax       solution: the DAX to match; by: the rows it is checked on ("Column | Filter:value"); uses: functions to practise
//   pq        queries: raw tables, the first one is edited; solution: the applied steps
//   model     tables, the relationships expected, and optionally the ones to start from
//   classify  items to sort into options; nudge: shown on a wrong answer
//   visual    a business question; expected: accepted choices, best one first

const SALES = "Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]\nTotal Sales = SUM(Sales[Amount])";

const POWER_QUERY = [
  {
    id: "p1-headers-types", after: "l03-power-query-steps", title: "Headers and types", minutes: 15, checkTypes: true,
    queries: { Orders: [
      ["OrderID", "OrderDate", "City", "Quantity", "UnitPrice"],
      ["5001", "2026-01-03", "Tunis", "2", "120"],
      ["5002", "2026-01-03", "Sfax", "1", "2400"],
      ["5003", "2026-01-04", "Sousse", "4", "15"],
      ["5004", "2026-01-05", "Tunis", "1", "1300"],
      ["5005", "2026-01-06", "Bizerte", "3", "35"],
    ] },
    solution: [
      { type: "promoteHeaders" },
      { type: "changeType", params: { types: { OrderID: "whole", OrderDate: "date", Quantity: "whole", UnitPrice: "number" } } },
    ],
  },
  {
    id: "p2-clean-customers", after: "l04-clean-types-text", title: "Clean a messy customer list", minutes: 20,
    queries: { Customers: [
      ["Customer", "City", "Segment"],
      ["  amira ben salah", "tunis", "Retail"],
      ["YOUSSEF TRABELSI ", "Sfax", "Retail"],
      ["", "", ""],
      ["salma gharbi", "SOUSSE", "Retail"],
      ["Cyclo Club Sfax", "Sfax", "Biz"],
      ["amira ben salah", "Tunis", "Retail"],
      ["Sahel Rentals", "sousse", "Biz"],
    ] },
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
    id: "p3-fix-errors", after: "l04-clean-types-text", title: "Find and fix conversion errors", minutes: 15, checkTypes: true,
    queries: { Prices: [["Product", "Price"], ["Helmet", "120"], ["Bike Lock", "60"], ["Water Bottle", "n/a"], ["Lights Set", "45"], ["Gloves", "35"], ["Discontinued: Bell", "-"]] },
    solution: [
      { type: "promoteHeaders" },
      { type: "replaceValues", params: { col: "Price", find: "n/a", replace: "15" } },
      { type: "changeType", params: { col: "Price", to: "number" } },
      { type: "removeErrors", params: { col: "Price" } },
    ],
  },
  {
    id: "p7-report-export", after: "l04-clean-types-text", title: "Repair a printed report", minutes: 20, checkTypes: true, uses: ["fillDown"],
    queries: { Report: [
      ["Sales by category, 2026"],
      ["Exported on 15/12/2026"],
      ["Category", "Product", "Quantity", "Amount"],
      ["Bikes", "City Bike C1", "3", "3900"],
      [null, "Road Bike R1", "1", "2400"],
      [null, "Subtotal", "4", "6300"],
      ["Accessories", "Helmet", "5", "600"],
      [null, "Bike Lock", "2", "120"],
      [null, "Subtotal", "7", "720"],
      ["Clothing", "Gloves", "4", "140"],
      [null, "Subtotal", "4", "140"],
      ["Grand total", null, "15", "7160"],
    ] },
    solution: [
      { type: "removeTopRows", params: { n: "2" } },
      { type: "promoteHeaders" },
      { type: "removeBottomRows", params: { n: "1" } },
      { type: "fillDown", params: { col: "Category" } },
      { type: "filterRows", params: { col: "Product", op: "does not equal", value: "Subtotal" } },
      { type: "changeType", params: { types: { Quantity: "whole", Amount: "number" } } },
    ],
  },
  {
    id: "p4-unpivot-targets", after: "l05-shape-unpivot-group", title: "Unpivot monthly targets", minutes: 15, checkTypes: true,
    queries: { Targets: [["City", "Jan", "Feb", "Mar"], ["Tunis", "12000", "12500", "15000"], ["Sfax", "8000", "8200", "9000"], ["Sousse", "7000", "7300", "8100"]] },
    solution: [
      { type: "promoteHeaders" },
      { type: "unpivot", params: { keep: ["City"], attr: "Month", value: "Target" } },
      { type: "changeType", params: { col: "Target", to: "number" } },
    ],
  },
  {
    id: "p5-group-cities", after: "l05-shape-unpivot-group", title: "Group sales by city", minutes: 15,
    queries: { Orders: [["OrderID", "City", "Amount"], ["5001", "Tunis", "240"], ["5002", "Sfax", "2400"], ["5003", "Tunis", "60"], ["5004", "Sousse", "1300"], ["5005", "Sfax", "105"], ["5006", "Tunis", "90"]] },
    solution: [
      { type: "promoteHeaders" },
      { type: "changeType", params: { col: "Amount", to: "number" } },
      { type: "groupBy", params: { keys: ["City"], op: "sum", col: "Amount", name: "Total Amount" } },
    ],
  },
  {
    id: "p8-split-band", after: "l05-shape-unpivot-group", title: "Split a column and add price bands", minutes: 15, uses: ["splitColumn", "addColumn"],
    queries: { PriceList: [["Item", "Price"], ["City Bike C1 / M", "1300"], ["Road Bike R1 / L", "2400"], ["Helmet / S", "120"], ["Jersey / L", "90"], ["Gloves / M", "35"]] },
    solution: [
      { type: "promoteHeaders" },
      { type: "splitColumn", params: { col: "Item", delimiter: " / ", names: "Product, Size" } },
      { type: "changeType", params: { col: "Price", to: "number" } },
      { type: "addColumn", params: { name: "Band", expr: 'if [Price] >= 1000 then "Premium" else if [Price] >= 60 then "Mid" else "Budget"' } },
    ],
  },
  {
    id: "p6-append-merge", after: "l06-combine-merge-append", title: "Append two stores, merge in categories", minutes: 20, headers: true, uses: ["append", "merge"],
    queries: {
      TunisSales: [["Product", "Quantity"], ["Helmet", "3"], ["Road Bike R1", "1"], ["Gloves", "2"]],
      SfaxSales: [["Product", "Quantity"], ["Jersey", "4"], ["Helmet", "1"]],
      Products: [["Product", "Category"], ["Helmet", "Accessories"], ["Road Bike R1", "Bikes"], ["Gloves", "Clothing"], ["Jersey", "Clothing"]],
    },
    solution: [
      { type: "append", params: { query: "SfaxSales" } },
      { type: "merge", params: { query: "Products", leftKey: "Product", rightKey: "Product", cols: ["Category"], kind: "left outer" } },
    ],
  },
];

const PRODUCT = { from: "Sales[ProductKey]", to: "Product[ProductKey]" }, CUSTOMER = { from: "Sales[CustomerKey]", to: "Customer[CustomerKey]" }, ORDERED = { from: "Sales[OrderDate]", to: "Date[Date]" };
const link = (r) => ({ card: "many-to-one", dir: "single", ...r });
const MODELING = [
  {
    id: "m1-build-star", after: "l08-relationships", title: "Wire up the Velo Tunis star schema", minutes: 15,
    tables: ["Sales", "Product", "Customer", "Date"], expected: [PRODUCT, CUSTOMER, ORDERED], dateTable: "Date",
  },
  {
    id: "m3-fix-model", after: "l22-two-facts-dates", title: "Repair a model with two fact tables", minutes: 20,
    tables: ["Sales", "Stock", "Product", "Customer", "Date"], dateTable: "Date",
    start: { dateTable: "", rels: [link({ ...PRODUCT, dir: "both" }), link(CUSTOMER), link(ORDERED), { from: "Stock[ProductKey]", to: "Sales[ProductKey]", card: "many-to-many", dir: "both" }] },
    expected: [PRODUCT, CUSTOMER, ORDERED, { from: "Sales[ShipDate]", to: "Date[Date]", inactive: true }, { from: "Stock[ProductKey]", to: "Product[ProductKey]" }, { from: "Stock[Date]", to: "Date[Date]" }],
  },
];

const DAX = [
  {
    id: "d1-amount-column", after: "l10-columns-vs-measures", title: "Your first calculated column", minutes: 10,
    starter: "Sales[Amount] = ", solution: "Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]",
  },
  {
    id: "d2-first-measures", after: "l10-columns-vs-measures", title: "Total Sales and Total Quantity", minutes: 10,
    setup: "Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]",
    starter: "Total Sales = \nTotal Quantity = ",
    solution: "Total Sales = SUM(Sales[Amount])\nTotal Quantity = SUM(Sales[Quantity])",
    by: ["Product[Category]", "Date[Year]", "Customer[City]"],
  },
  {
    id: "d3-profit-margin", after: "l11-aggregations-iterators", title: "Cost, profit and margin %", minutes: 20, setup: SALES,
    starter: "Total Cost = \nProfit = \nMargin % = ",
    solution: "Total Cost = SUMX(Sales, Sales[Quantity] * Sales[UnitCost])\nProfit = [Total Sales] - [Total Cost]\nMargin % = DIVIDE([Profit], [Total Sales])",
    by: ["Product[Category]", "Product[Product]", "Date[Year]"], uses: ["SUMX", "DIVIDE"],
  },
  {
    id: "d4-orders-aov", after: "l11-aggregations-iterators", title: "Orders and average order value", minutes: 15, setup: SALES,
    starter: "Orders = \nAvg Order Value = ",
    solution: "Orders = DISTINCTCOUNT(Sales[OrderID])\nAvg Order Value = DIVIDE([Total Sales], [Orders])",
    by: ["Customer[City]", "Date[Year]", "Customer[Segment]", "Date[Quarter]"], uses: ["DISTINCTCOUNT", "DIVIDE"],
  },
  {
    id: "d5-related-column", after: "l11-aggregations-iterators", title: "Bring the category into Sales with RELATED", minutes: 10,
    starter: "Sales[Category] = ", solution: "Sales[Category] = RELATED(Product[Category])", uses: ["RELATED"],
  },
  {
    id: "d6-bike-sales", after: "l12-filter-context-calculate", title: "Bike Sales with CALCULATE", minutes: 15, setup: SALES,
    starter: "Bike Sales = ", solution: 'Bike Sales = CALCULATE([Total Sales], Product[Category] = "Bikes")',
    by: ["Customer[City]", "Date[Year]", "Product[Category]"], uses: ["CALCULATE"],
  },
  {
    id: "d7-share-of-total", after: "l12-filter-context-calculate", title: "% of all categories", minutes: 15, setup: SALES,
    starter: "All Categories Sales = \nCategory Share % = ",
    solution: "All Categories Sales = CALCULATE([Total Sales], ALL(Product))\nCategory Share % = DIVIDE([Total Sales], [All Categories Sales])",
    by: ["Product[Category] | Date[Year]:2026", "Product[Product] | Date[Year]:2026", "Date[Year]"], uses: ["CALCULATE", "DIVIDE"],
  },
  {
    id: "d8-big-lines", after: "l12-filter-context-calculate", title: "Sales from bulk order lines", minutes: 15, setup: SALES,
    starter: "Bulk Line Sales = ", solution: "Bulk Line Sales = CALCULATE([Total Sales], Sales[Quantity] >= 3)",
    by: ["Product[Category]", "Customer[Segment]"], uses: ["CALCULATE"],
  },
  {
    id: "d14-allselected", after: "l12-filter-context-calculate", title: "Share of what the reader selected", minutes: 15, setup: SALES,
    starter: "Selection Share % = ", solution: "Selection Share % = DIVIDE([Total Sales], CALCULATE([Total Sales], ALLSELECTED(Product)))",
    by: ["Product[Category] | Product[Color]:Black", "Product[Product] | Product[Category]:Bikes;Date[Year]:2026"], uses: ["ALLSELECTED", "DIVIDE"],
  },
  {
    id: "d9-big-customers", after: "l13-context-transition", title: "How many customers spent over 20,000 TND?", minutes: 20, setup: SALES,
    starter: "Big Customers = ", solution: "Big Customers = COUNTROWS(FILTER(Customer, [Total Sales] > 20000))",
    by: ["Customer[City]", "Date[Year]"], uses: ["FILTER"],
  },
  {
    id: "d18-debug-measures", after: "l13-context-transition", title: "Debug three broken measures", minutes: 20, setup: SALES,
    starter: 'Avg Price = SUM(Sales[Amount] / Sales[Quantity])\nBest Customer Sales = MAXX(Customer, SUM(Sales[Amount]))\nBikes and Clothing = CALCULATE([Total Sales], Product[Category] = "Bikes", Product[Category] = "Clothing")',
    solution: 'Avg Price = DIVIDE([Total Sales], SUM(Sales[Quantity]))\nBest Customer Sales = MAXX(Customer, [Total Sales])\nBikes and Clothing = CALCULATE([Total Sales], Product[Category] IN {"Bikes", "Clothing"})',
    by: ["Customer[City]", "Date[Year]"],
  },
  {
    id: "d10-ytd", after: "l14-time-intelligence", title: "Sales year to date", minutes: 15, setup: SALES,
    starter: "Sales YTD = ", solution: "Sales YTD = TOTALYTD([Total Sales], 'Date'[Date])",
    by: ["Date[Month] | Date[Year]:2026", "Date[Year]"],
  },
  {
    id: "d11-yoy", after: "l14-time-intelligence", title: "Last year and year-over-year growth", minutes: 20, setup: SALES,
    starter: "Sales LY = \nYoY % = ",
    solution: "Sales LY = CALCULATE([Total Sales], SAMEPERIODLASTYEAR('Date'[Date]))\nYoY % = DIVIDE([Total Sales] - [Sales LY], [Sales LY])",
    by: ["Date[Month] | Date[Year]:2026", "Date[Quarter] | Date[Year]:2026", "Product[Category] | Date[Year]:2026"], uses: ["DIVIDE"],
  },
  {
    id: "d17-rolling", after: "l14-time-intelligence", title: "Smooth the trend with the last 3 months", minutes: 15, setup: SALES,
    starter: "Sales 3M = ", solution: "Sales 3M = CALCULATE([Total Sales], DATESINPERIOD('Date'[Date], MAX('Date'[Date]), -3, MONTH))",
    by: ["Date[YearMonth]", "Date[Quarter] | Date[Year]:2026"], uses: ["DATESINPERIOD"],
  },
  {
    id: "d12-rank-products", after: "l15-clean-dax", title: "Rank products by sales", minutes: 15, setup: SALES, total: false,
    starter: "Product Rank = ", solution: "Product Rank = RANKX(ALL(Product[Product]), [Total Sales])",
    by: ["Product[Product]", "Product[Product] | Customer[City]:Tunis"], uses: ["RANKX"],
  },
  {
    id: "d13-price-band", after: "l15-clean-dax", title: "Price bands with SWITCH(TRUE())", minutes: 15,
    starter: "Product[Price Band] = ", uses: ["SWITCH"],
    solution: 'Product[Price Band] = SWITCH(TRUE(),\n    Product[ListPrice] >= 1000, "Premium",\n    Product[ListPrice] >= 60, "Mid",\n    "Budget"\n)',
  },
  {
    id: "d15-ship-date", after: "l23-special-measures", title: "Sales by shipping date", minutes: 15, setup: `${SALES}\nOrders = DISTINCTCOUNT(Sales[OrderID])`,
    starter: "Shipped Sales = \nNot Shipped = ",
    solution: "Shipped Sales = CALCULATE([Total Sales], USERELATIONSHIP(Sales[ShipDate], 'Date'[Date]))\nNot Shipped = CALCULATE([Orders], ISBLANK(Sales[ShipDate]))",
    by: ["Date[Month] | Date[Year]:2026", "Date[Year]"], uses: ["USERELATIONSHIP"],
  },
  {
    id: "d16-closing-stock", after: "l23-special-measures", title: "Closing and average stock", minutes: 20, setup: "Units = SUM(Stock[Units])",
    starter: "Closing Stock = \nAverage Stock = ",
    solution: "Closing Stock = CALCULATE([Units], LASTDATE('Date'[Date]))\nAverage Stock = AVERAGEX(VALUES('Date'[YearMonth]), [Units])",
    by: ["Date[Year]", "Date[Quarter] | Date[Year]:2026", "Product[Category] | Date[Year]:2026"],
  },
  {
    id: "d19-typical-order", after: "l23-special-measures", title: "The typical order: average or median?", minutes: 15, setup: SALES,
    starter: "Average Order = \nMedian Order = ",
    solution: "Average Order = AVERAGEX(VALUES(Sales[OrderID]), [Total Sales])\nMedian Order = MEDIANX(VALUES(Sales[OrderID]), [Total Sales])",
    by: ["Customer[Segment]", "Date[Year]"], uses: ["MEDIANX"],
  },
  {
    id: "g3-rls-rule", after: "l20-rls-governance", title: "Write a dynamic security rule", minutes: 15,
    tables: { UserCity: [{ Email: "salma@velotunis.tn", City: "Sfax" }, { Email: "karim@velotunis.tn", City: "Tunis" }, { Email: "ines@velotunis.tn", City: "Sousse" }] },
    users: ["salma@velotunis.tn", "karim@velotunis.tn"],
    starter: "Customer[Visible] = ", solution: "Customer[Visible] = Customer[City] = LOOKUPVALUE(UserCity[City], UserCity[Email], USERPRINCIPALNAME())",
    uses: ["USERPRINCIPALNAME"],
  },
];

const CLASSIFY = [
  {
    id: "m2-fact-or-dimension", after: "l07-star-schema", title: "Fact or dimension?", minutes: 10, options: ["Fact", "Dimension"],
    nudge: "Look at what one row describes: an event with numbers to add up, or a thing you filter and group by?",
    items: [
      { name: "Sales (OrderID, OrderDate, ProductKey, CustomerKey, Quantity, UnitPrice)", answer: "Fact", why: "One row per order line, with numbers to add up." },
      { name: "Product (ProductKey, Product, Category, Color, ListPrice)", answer: "Dimension", why: "One row per product, with columns to group by." },
      { name: "Store visits (VisitDate, StoreKey, Visitors)", answer: "Fact", why: "Each row counts visitors on a day." },
      { name: "Customer (CustomerKey, Customer, City, Segment)", answer: "Dimension", why: "One row per customer." },
      { name: "Date (Date, Year, Month, Quarter)", answer: "Dimension", why: "One row per day, used to slice every fact." },
      { name: "Repairs (RepairID, Date, ProductKey, Hours, Cost)", answer: "Fact", why: "Each row is a repair with hours and cost." },
    ],
  },
  {
    id: "v4-match-visuals", after: "l16-choosing-visuals", title: "Match the visual to the question", minutes: 10, options: ["Line chart", "Bar chart", "Card", "Scatter chart", "Matrix", "Map"],
    nudge: "Ask what is compared: time, categories, two numbers, places, or nothing at all?",
    items: [
      { name: "How did orders move week by week this year?", answer: "Line chart", why: "A continuous time axis." },
      { name: "Which of our 14 products bring in the most money?", answer: "Bar chart", why: "Categories compared by length, with room for long names." },
      { name: "What is our margin % right now?", answer: "Card", why: "One number, no comparison." },
      { name: "Do products with a higher price have a lower margin?", answer: "Scatter chart", why: "Two numbers per product: one on each axis." },
      { name: "Accounting wants exact sales per category and month, with subtotals.", answer: "Matrix", why: "Exact values in rows and columns." },
      { name: "In which governorates are our business customers?", answer: "Map", why: "The answer is a place." },
    ],
  },
  {
    id: "g1-workspace-roles", after: "l19-publish-share-refresh", title: "Give each person the right role", minutes: 10, options: ["Viewer", "Contributor", "Member", "Admin"],
    nudge: "Give the lowest role that still allows the task.",
    items: [
      { name: "Sami opens finished reports in the workspace and changes nothing.", answer: "Viewer", why: "Read-only access." },
      { name: "Ines publishes and edits reports, but does not manage people.", answer: "Contributor", why: "Creates and edits content, cannot give access." },
      { name: "Karim publishes the app and adds colleagues as Contributors.", answer: "Member", why: "Members publish the app and add people up to their own level." },
      { name: "Leila deletes old workspaces and removes another Admin.", answer: "Admin", why: "Only Admins manage Admins and delete the workspace." },
      { name: "Nour works in the workspace and must only see the rows allowed by row-level security.", answer: "Viewer", why: "Row-level security does not restrict Contributors, Members or Admins." },
    ],
  },
  {
    id: "g2-share-methods", after: "l27-dashboards-access", title: "Choose how to share", minutes: 10, options: ["App", "Workspace role", "Share the report", "Build permission", "Publish to web"],
    nudge: "Think about how many people, whether they edit, and whether the data may be public.",
    items: [
      { name: "120 store employees need the same five reports, read-only.", answer: "App", why: "One package for a large audience." },
      { name: "Two analysts edit the same reports before they go live.", answer: "Workspace role", why: "Workspaces are where a team builds together." },
      { name: "One colleague needs one report today.", answer: "Share the report", why: "A link or direct access is enough for one item." },
      { name: "An analyst wants to build new reports on your semantic model.", answer: "Build permission", why: "Build lets them reuse the model without editing it." },
      { name: "The public price list must appear on the company website, visible to anyone.", answer: "Publish to web", why: "It makes the report public: never use it for internal data." },
    ],
  },
];

const VISUAL = [
  {
    id: "v1-trend", after: "l16-choosing-visuals", title: "Show the 2026 monthly trend", minutes: 10, filter: "Date[Year]:2026",
    question: "The owner asks: “How did sales move month by month in 2026?”",
    expected: { visual: ["line", "column"], axis: ["Date[Month]", "Date[YearMonth]"], measure: ["Total Sales"] },
  },
  {
    id: "v2-compare-cities", after: "l16-choosing-visuals", title: "Compare cities", minutes: 10,
    question: "The sales manager asks: “Which city sells the most, and by how much?”",
    expected: { visual: ["bar", "column"], axis: ["Customer[City]"], measure: ["Total Sales"] },
  },
  {
    id: "v3-kpi-card", after: "l16-choosing-visuals", title: "One number for the top of the page", minutes: 5,
    question: "The report opens with a headline: “How many orders did we take in total?”",
    expected: { visual: ["card"], axis: [""], measure: ["Orders"] },
  },
];

const kind = (k, labs) => labs.map((lab) => ({ kind: k, ...lab }));
export const LABS = [...kind("pq", POWER_QUERY), ...kind("model", MODELING), ...kind("dax", DAX), ...kind("classify", CLASSIFY), ...kind("visual", VISUAL)];
