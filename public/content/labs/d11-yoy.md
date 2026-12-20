**Topic:** SAMEPERIODLASTYEAR and a growth ratio.

## Real example
Previous month:

:::dax by=Date[Month] filter=Date[Year]:2026
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
Sales PM = CALCULATE([Total Sales], DATEADD('Date'[Date], -1, MONTH))
MoM % = DIVIDE([Total Sales] - [Sales PM], [Sales PM])
:::

## Your mission
Write **Sales LY** (same period last year) and **YoY %**.

## Steps
1. Sales LY with CALCULATE and SAMEPERIODLASTYEAR.
2. YoY % = DIVIDE(current − last year, last year). Try VAR to keep it readable.

## Done when
Right by month and by quarter/category in 2026, using DIVIDE.

## Hints
- DATEADD('Date'[Date], -1, YEAR) works too.
