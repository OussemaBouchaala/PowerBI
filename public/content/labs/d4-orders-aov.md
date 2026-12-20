**Topic:** DISTINCTCOUNT, and averages "per what".

## Real example
Average spend per customer:

:::dax by=Customer[City]
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Buying Customers = DISTINCTCOUNT(Sales[CustomerKey])
Spend per Customer = DIVIDE(SUM(Sales[Amount]), DISTINCTCOUNT(Sales[CustomerKey]))
:::

## Your mission
Write **Orders** (number of distinct orders) and **Avg Order Value** (sales per order).

## Steps
1. An order can have several lines: count distinct OrderID values.
2. Divide Total Sales by the number of orders with DIVIDE.

## Done when
Both measures are right by city, year, segment and quarter.

## Hints
- COUNTROWS(Sales) counts lines, not orders.
