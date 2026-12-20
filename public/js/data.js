// Sample star-schema dataset used by the DAX sandbox, the lessons and the labs.
// It is generated from a fixed seed, so every learner (and every test) sees the same numbers.
// Fictional company: "Velo Tunis", a bike shop chain with stores in five Tunisian cities. Amounts are in TND.

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const pad = (n) => String(n).padStart(2, "0");
export const isoDate = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

function buildDates(fromYear, toYear) {
  const rows = [];
  for (let y = fromYear; y <= toYear; y++) {
    for (let m = 1; m <= 12; m++) {
      const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
      for (let d = 1; d <= days; d++) {
        rows.push({
          Date: isoDate(y, m, d),
          Year: y,
          Quarter: "Q" + Math.ceil(m / 3),
          MonthNum: m,
          Month: MONTHS[m - 1],
          YearMonth: `${y}-${pad(m)}`,
        });
      }
    }
  }
  return rows;
}

const PRODUCTS = [
  [1, "Road Bike R1", "Bikes", "Red", 2400, 1500],
  [2, "Road Bike R2", "Bikes", "Black", 3200, 2100],
  [3, "City Bike C1", "Bikes", "Blue", 1300, 800],
  [4, "Mountain Bike M1", "Bikes", "Black", 2800, 1800],
  [5, "Helmet", "Accessories", "Black", 120, 50],
  [6, "Bike Lock", "Accessories", "Silver", 60, 20],
  [7, "Water Bottle", "Accessories", "Blue", 15, 4],
  [8, "Lights Set", "Accessories", "Black", 45, 18],
  [9, "Jersey", "Clothing", "Red", 90, 35],
  [10, "Cycling Shorts", "Clothing", "Black", 75, 30],
  [11, "Gloves", "Clothing", "Blue", 35, 12],
  [12, "Chain", "Components", "Silver", 55, 25],
  [13, "Brake Pads", "Components", "Black", 30, 10],
  [14, "Tyre", "Components", "Black", 65, 28],
];

const CITIES = ["Tunis", "Sfax", "Sousse", "Bizerte", "Nabeul"];

function buildCustomers() {
  const names = [
    "Amira", "Youssef", "Salma", "Karim", "Ines", "Mehdi", "Rania", "Hamza", "Nour", "Skander",
    "Olfa", "Walid", "Meriem", "Fares", "Leila", "Aziz", "Cyclo Club Sfax", "Sahel Rentals", "Tunis Couriers", "Cap Bon Tours",
  ];
  return names.map((name, i) => ({
    CustomerKey: 101 + i,
    Customer: name,
    City: CITIES[i % CITIES.length],
    Segment: i >= 16 ? "Business" : "Retail",
  }));
}

function buildSales(dates, products, customers) {
  const rnd = mulberry32(20261220);
  const rows = [];
  let order = 5001;
  for (const day of dates) {
    // A few orders per week, more in spring/summer and in 2026 (growth).
    const season = [0.6, 0.7, 1.0, 1.2, 1.4, 1.5, 1.6, 1.4, 1.1, 0.9, 0.8, 1.1][day.MonthNum - 1];
    const growth = day.Year === 2026 ? 1.45 : 1;
    if (rnd() > 0.38 * season * growth) continue;
    const c = customers[Math.floor(rnd() * customers.length)];
    const lines = 1 + Math.floor(rnd() * 2);
    for (let l = 0; l < lines; l++) {
      const pr = rnd();
      // Accessories and clothing sell more often than bikes.
      const p = pr < 0.18 ? products[Math.floor(rnd() * 4)] : products[4 + Math.floor(rnd() * (products.length - 4))];
      const isBike = p.Category === "Bikes";
      const qty = isBike ? (c.Segment === "Business" ? 1 + Math.floor(rnd() * 3) : 1) : 1 + Math.floor(rnd() * 4);
      // Occasional discount on the list price.
      const discount = rnd() < 0.15 ? 0.9 : 1;
      rows.push({
        OrderID: order,
        OrderDate: day.Date,
        CustomerKey: c.CustomerKey,
        ProductKey: p.ProductKey,
        Quantity: qty,
        UnitPrice: Math.round(p.ListPrice * discount * 100) / 100,
        UnitCost: p.StandardCost,
      });
    }
    order++;
  }
  return rows;
}

export function buildModel() {
  const Date_ = buildDates(2025, 2026);
  const Product = PRODUCTS.map(([ProductKey, Product, Category, Color, ListPrice, StandardCost]) => ({
    ProductKey, Product, Category, Color, ListPrice, StandardCost,
  }));
  const Customer = buildCustomers();
  const Sales = buildSales(Date_, Product, Customer);
  return {
    tables: { Sales, Product, Customer, Date: Date_ },
    // many-side table/column -> one-side table/column. Filters flow from the one side to the many side.
    relationships: [
      { from: "Sales", fromCol: "CustomerKey", to: "Customer", toCol: "CustomerKey" },
      { from: "Sales", fromCol: "ProductKey", to: "Product", toCol: "ProductKey" },
      { from: "Sales", fromCol: "OrderDate", to: "Date", toCol: "Date" },
    ],
    dateTable: { table: "Date", col: "Date" },
  };
}

// One shared, read-only model for the browser.
let shared;
export function getModel() {
  if (!shared) shared = buildModel();
  return shared;
}
