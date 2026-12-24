// The sample model behind every lesson and lab: "Velo Tunis", a made-up bike shop chain in five Tunisian cities.
// Amounts are in TND. The seeds are fixed, so every learner and every test sees the same numbers.

import { MONTHS, iso, addDays, daysInMonth, parts } from "./dax/values.js";

const random = (seed) => () => { // mulberry32
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
const records = (head, rows) => rows.map((r) => Object.fromEntries(head.split(" ").map((h, i) => [h, r[i]])));

const PRODUCTS = records("ProductKey Product Category Color ListPrice StandardCost", [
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
]);
const CITIES = ["Tunis", "Sfax", "Sousse", "Bizerte", "Nabeul"];
const CUSTOMERS = ["Amira", "Youssef", "Salma", "Karim", "Ines", "Mehdi", "Rania", "Hamza", "Nour", "Skander",
  "Olfa", "Walid", "Meriem", "Fares", "Leila", "Aziz", "Cyclo Club Sfax", "Sahel Rentals", "Tunis Couriers", "Cap Bon Tours"]
  .map((Customer, i) => ({ CustomerKey: 101 + i, Customer, City: CITIES[i % 5], Segment: i >= 16 ? "Business" : "Retail" }));

function calendar(first, last) {
  const rows = [];
  for (let d = first; d <= last; d = addDays(d, 1)) {
    const [y, m] = parts(d);
    rows.push({ Date: d, Year: y, Quarter: `Q${Math.ceil(m / 3)}`, MonthNum: m, Month: MONTHS[m - 1].slice(0, 3), YearMonth: d.slice(0, 7) });
  }
  return rows;
}

const SEASON = [0.6, 0.7, 1.0, 1.2, 1.4, 1.5, 1.6, 1.4, 1.1, 0.9, 0.8, 1.1]; // busier in spring and summer
function sales(days) {
  const rnd = random(20261220), ship = random(77); // shipping has its own seed, so it never changes the sales
  const rows = [];
  let order = 5001;
  for (const { Date: day, Year, MonthNum } of days) {
    if (rnd() > 0.38 * SEASON[MonthNum - 1] * (Year === 2026 ? 1.45 : 1)) continue;
    const customer = CUSTOMERS[Math.floor(rnd() * CUSTOMERS.length)];
    const shipped = addDays(day, 1 + Math.floor(ship() * 6));
    for (let lines = 1 + Math.floor(rnd() * 2); lines > 0; lines--) {
      const p = rnd() < 0.18 ? PRODUCTS[Math.floor(rnd() * 4)] : PRODUCTS[4 + Math.floor(rnd() * 10)];
      const most = p.Category !== "Bikes" ? 4 : customer.Segment === "Business" ? 3 : 1;
      rows.push({
        OrderID: order, OrderDate: day, ShipDate: shipped > days.at(-1).Date ? null : shipped, // null: not shipped yet
        CustomerKey: customer.CustomerKey, ProductKey: p.ProductKey,
        Quantity: most === 1 ? 1 : 1 + Math.floor(rnd() * most),
        UnitPrice: Math.round(p.ListPrice * (rnd() < 0.15 ? 0.9 : 1) * 100) / 100, // sometimes 10% off the list price
        UnitCost: p.StandardCost,
      });
    }
    order++;
  }
  return rows;
}

/** Units in stock on the last day of each month: a snapshot, so it cannot be added up over time. */
function stock(days) {
  const rnd = random(31), level = { Bikes: 10, Accessories: 80, Clothing: 50, Components: 60 };
  return days.filter(({ Date: d }) => { const [y, m, day] = parts(d); return day === daysInMonth(y, m); })
    .flatMap(({ Date: d }) => PRODUCTS.map((p) => ({ Date: d, ProductKey: p.ProductKey, Units: Math.round(level[p.Category] * (0.6 + 0.8 * rnd())) })));
}

export function buildModel() {
  const days = calendar("2025-01-01", "2026-12-31");
  return {
    tables: { Sales: sales(days), Stock: stock(days), Product: PRODUCTS, Customer: CUSTOMERS, Date: days },
    // Each one goes from the many side to the one side; filters travel the other way.
    relationships: [
      { from: "Sales", fromCol: "CustomerKey", to: "Customer", toCol: "CustomerKey" },
      { from: "Sales", fromCol: "ProductKey", to: "Product", toCol: "ProductKey" },
      { from: "Sales", fromCol: "OrderDate", to: "Date", toCol: "Date" },
      { from: "Sales", fromCol: "ShipDate", to: "Date", toCol: "Date", inactive: true },
      { from: "Stock", fromCol: "ProductKey", to: "Product", toCol: "ProductKey" },
      { from: "Stock", fromCol: "Date", to: "Date", toCol: "Date" },
    ],
    dateTable: { table: "Date", col: "Date" },
    sortBy: { "Date[Month]": "MonthNum" },
  };
}

/** Definitions that already exist in the lessons and the sandbox. */
export const BASE = `Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
Total Quantity = SUM(Sales[Quantity])
Total Cost = SUMX(Sales, Sales[Quantity] * Sales[UnitCost])
Orders = DISTINCTCOUNT(Sales[OrderID])`;

let shared;
/** The one read-only model the browser uses. */
export const getModel = () => (shared ??= buildModel());
