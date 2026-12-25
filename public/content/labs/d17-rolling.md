A single month is noisy. The last three together show the direction.

## Real example
Orders of the last 7 days, ending on the last visible day:

:::dax by=Date[Month] filter=Date[Year]:2026
Orders 7D = CALCULATE([Orders], DATESINPERIOD('Date'[Date], MAX('Date'[Date]), -7, DAY))
:::

## Your mission
Write **Sales 3M**: the sales of the three months that end with the period on the row.

## Steps
1. Build a window of dates that ends on the last visible day.
2. Use it as a filter for [Total Sales].

## Done when
Right for every month of both years and for each quarter of 2026.

## Hints
- DATESINPERIOD takes the date column, the end date, a number and a unit.
- To go back in time, the number is negative.
