Write the base measures that all later ones reuse.

## Real example
Two measures that count and compare order lines:

:::dax by=Product[Category]
Order Lines = COUNTROWS(Sales)
Highest Quantity = MAX(Sales[Quantity])
:::

## Your mission
Write two base measures that every later measure will reuse: **Total Sales** (sum of Sales[Amount], which already exists) and **Total Quantity**.

## Steps
1. One measure per line: `Name = formula`.
2. Use SUM on the right column.

## Done when
Both measures are right for every category, year and city, and for the totals.

## Hints
- A measure must aggregate: SUM(Sales[Amount]), not Sales[Amount].
