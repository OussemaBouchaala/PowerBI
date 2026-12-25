Add up sales since January 1.

## Real example
Month to date:

:::dax by=Date[Month] filter=Date[Year]:2026
Total Sales = SUM(Sales[Amount])
Sales MTD = TOTALMTD([Total Sales], 'Date'[Date])
:::

## Your mission
Write **Sales YTD**: sales from January 1 to the end of the period on the row.

## Steps
1. Use the year-to-date function, which works like the month-to-date one above.
2. Give it the measure to add up and the date column of the date table.

## Done when
Right for every month of 2026 and for each year.

## Hints
- Use 'Date'[Date], not Sales[OrderDate].
