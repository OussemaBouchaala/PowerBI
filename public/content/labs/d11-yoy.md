Compare each period with the same one a year earlier.

## Real example
Previous month:

:::dax by=Date[Month] filter=Date[Year]:2026
Total Sales = SUM(Sales[Amount])
Sales PM = CALCULATE([Total Sales], DATEADD('Date'[Date], -1, MONTH))
MoM % = DIVIDE([Total Sales] - [Sales PM], [Sales PM])
:::

## Your mission
Write **Sales LY** (same period last year) and **YoY %**.

## Steps
1. Sales LY: move the dates back one year inside CALCULATE.
2. YoY %: the difference divided by last year's sales. Try VAR to keep it readable.

## Done when
Right by month and by quarter/category in 2026, using DIVIDE.

## Hints
- SAMEPERIODLASTYEAR('Date'[Date]) returns the shifted dates. DATEADD('Date'[Date], -1, YEAR) works too.
- A growth of 8% is (this year − last year) / last year.
