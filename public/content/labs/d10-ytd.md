**Topic:** TOTALYTD on the marked date table.

## Real example
Month to date:

:::dax by=Date[Month] filter=Date[Year]:2026
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
Sales MTD = TOTALMTD([Total Sales], 'Date'[Date])
:::

## Your mission
Write **Sales YTD**: sales from January 1 to the end of the period on the row.

## Steps
1. TOTALYTD with [Total Sales] and the date table's date column.

## Done when
Right for every month of 2026 and for each year.

## Hints
- Use 'Date'[Date], not Sales[OrderDate].
