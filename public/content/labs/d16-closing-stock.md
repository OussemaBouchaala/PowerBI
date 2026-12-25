Stock is counted at the end of each month. Do not add the counts together.

## Real example
The stock on the first count of each period, for one category:

:::dax by=Date[Quarter] filter=Date[Year]:2026
First Count = CALCULATE(SUM(Stock[Units]), 'Date'[Date] = MIN(Stock[Date]))
:::

## Your mission
`[Units]` adds up the counted units. Use it to write **Closing Stock**, the units on the last day of the period, and **Average Stock**, the average of the month-end counts.

## Steps
1. Closing Stock: keep only the last visible date.
2. Average Stock: go through the months, take the units of each one, and average them.

## Done when
Both are right by year, by quarter and by category.

## Hints
- LASTDATE('Date'[Date]) is a filter you can give to CALCULATE.
- Iterate over VALUES('Date'[YearMonth]) with AVERAGEX.
