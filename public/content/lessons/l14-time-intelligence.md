:::hook
Every Monday meeting asks the same three questions: how much have we sold **this year so far**, how does it compare to **last year**, and are we **growing**? With a marked date table, each answer is one line of DAX.
:::

## The prerequisites

Time intelligence functions only behave correctly when:

1. a **date table** has every day of full years,
2. it is **marked as a date table**,
3. it is **related** to the fact table's date column,
4. visuals use columns **from the date table** (Year, Month), not from the fact.

You set all of this up in the modeling track. The functions below take the date column `'Date'[Date]` as their argument.

## Year to date

:::dax by=Date[Month] filter=Date[Year]:2026
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
Sales YTD = TOTALYTD([Total Sales], 'Date'[Date])
:::

TOTALYTD(expr, dates) is a shortcut for `CALCULATE(expr, DATESYTD('Date'[Date]))`. DATESYTD returns a table of dates from January 1 to the last date visible in the current filter context. For the March row that is Jan 1 to Mar 31. Similar pairs exist for months (TOTALMTD/DATESMTD) and quarters (TOTALQTD/DATESQTD).

:::check
? On the Total row of the matrix above (Year = 2026, no month filter), what does Sales YTD show?
* The full 2026 sales, because the last visible date is Dec 31
- Blank, because there is no month
- The 2025 sales
> With no month filter, the visible dates are all of 2026, so DATESYTD runs from Jan 1 to Dec 31.
:::

:::reveal Fiscal years
If the financial year ends on June 30, pass the year-end date: TOTALYTD([Total Sales], 'Date'[Date], "06-30").
:::

## Same period last year

SAMEPERIODLASTYEAR shifts the visible dates back one year:

:::dax by=Date[Month] filter=Date[Year]:2026
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
Sales LY = CALCULATE([Total Sales], SAMEPERIODLASTYEAR('Date'[Date]))
YoY % = DIVIDE([Total Sales] - [Sales LY], [Sales LY])
:::

`DATEADD('Date'[Date], -1, YEAR)` gives the same result, and also shifts by MONTH, QUARTER or DAY: `DATEADD('Date'[Date], -1, MONTH)` is "previous month" for each row.

:::key
Time intelligence = CALCULATE + a function that **returns a set of dates**. The date set replaces the date filter of the cell, and the relationship carries it to the fact table.
:::

:::predict On the Jan 2026 row, what does Sales LY show if the date table started on 2026-01-01 instead of 2025-01-01?
---
**Blank.** SAMEPERIODLASTYEAR keeps only shifted dates that exist in the date table. With no 2025 dates there is nothing to filter Sales on, and YoY % becomes blank too (DIVIDE by blank). The date table must cover every year you compare with.
:::

:::dax by=Date[Quarter] filter=Date[Year]:2026
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
Prev Month Sales = CALCULATE([Total Sales], PREVIOUSMONTH('Date'[Date]))
Sales LY = CALCULATE([Total Sales], DATEADD('Date'[Date], -1, YEAR))
:::

:::mistake
Using Sales[OrderDate] in time intelligence. The fact column has gaps (days without sales), is not marked, and filtering it does not move the date table's filter. Always pass 'Date'[Date].
:::

## Lock it in

:::cards
Four prerequisites of time intelligence? :: Complete date table, marked as date table, related to the fact, visuals use date-table columns.
TOTALYTD(expr, dates) equals? :: CALCULATE(expr, DATESYTD(dates)).
Sales last year? :: CALCULATE([Total Sales], SAMEPERIODLASTYEAR('Date'[Date])).
YoY %? :: DIVIDE([Total Sales] - [Sales LY], [Sales LY]).
DATEADD units? :: DAY, MONTH, QUARTER, YEAR (negative numbers go back).
YTD with a June 30 fiscal year? :: TOTALYTD([Total Sales], 'Date'[Date], "06-30").
:::

:::explain Explain what happens, step by step, when the March 2026 cell evaluates TOTALYTD([Total Sales], 'Date'[Date]).
---
The cell's filter context shows March 2026 dates. DATESYTD looks at the last visible date (March 31, 2026) and returns all dates from January 1 to March 31, 2026. CALCULATE replaces the date filter with that set; the relationship from 'Date' to Sales filters Sales to those dates, and [Total Sales] sums them, giving sales from January through March.
:::
