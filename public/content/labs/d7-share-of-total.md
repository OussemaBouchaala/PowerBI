**Topic:** remove a filter with ALL to build a percentage of total.

## Real example
Share of each city in all cities:

:::dax by=Customer[City]
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
City Share % = DIVIDE([Total Sales], CALCULATE([Total Sales], ALL(Customer)))
:::

## Your mission
Write **All Categories Sales** (Total Sales ignoring any product filter) and **Category Share %**.

## Steps
1. CALCULATE([Total Sales], ALL(Product)).
2. DIVIDE the current sales by it.

## Done when
Right by category and year; Category Share % right by category and product within 2026.

## Hints
- ALL(Product) removes filters on any Product column, so it also works when the rows are products.
