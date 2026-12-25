Remove a filter to get the total behind a percentage.

## Real example
Share of each city in all cities:

:::dax by=Customer[City]
Total Sales = SUM(Sales[Amount])
City Share % = DIVIDE([Total Sales], CALCULATE([Total Sales], ALL(Customer)))
:::

## Your mission
Write **All Categories Sales** (Total Sales ignoring any product filter) and **Category Share %**.

## Steps
1. Evaluate Total Sales again without any filter on Product.
2. Divide the sales of the row by that total.

## Done when
Right by category and year; Category Share % right by category and product within 2026.

## Hints
- Inside CALCULATE, ALL(...) removes filters. Think about which table to clear.
- ALL(Product) removes filters on any Product column, so it also works when the rows are products.
