:::hook
"How many customers spent more than 20,000 TND?" sounds easy. You write COUNTROWS(FILTER(Customer, SUM(Sales[Amount]) > 20000)) and get either every customer or none. Replace SUM(...) with the measure [Total Sales] and it works. The difference has a name: **context transition**. Once you get it, DAX stops being magic.
:::

## Two contexts, again

- **Filter context**: which rows are visible (from visuals, slicers, CALCULATE).
- **Row context**: "the current row" while iterating (calculated columns, SUMX, FILTER...).

A row context does **not** filter anything by itself. Inside FILTER(Customer, ...), while DAX is on Amira's row, `SUM(Sales[Amount])` still sums all Sales rows visible in the cell. It does not know you mean "Amira's sales".

:::dax by=Customer[Segment]
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
Wrong Big Customers = COUNTROWS(FILTER(Customer, SUM(Sales[Amount]) > 20000))
Right Big Customers = COUNTROWS(FILTER(Customer, [Total Sales] > 20000))
:::

## Context transition

**CALCULATE turns the current row context into an equivalent filter context.** Inside FILTER(Customer, CALCULATE(SUM(Sales[Amount])) > 20000), on Amira's row, CALCULATE adds the filter "Customer = Amira", which flows through the relationship to Sales. Now the SUM is Amira's sales.

And every **measure reference** is wrapped in an invisible CALCULATE. That is why `[Total Sales]` works where `SUM(Sales[Amount])` does not.

:::dax by=Customer[Segment]
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
With CALCULATE = COUNTROWS(FILTER(Customer, CALCULATE(SUM(Sales[Amount])) > 20000))
:::

:::key
`[Measure]` = `CALCULATE(<measure formula>)`. Inside an iterator, a measure is evaluated **for the current row**; a raw aggregation is evaluated for the whole filter context.
:::

:::check
? In a calculated column on Customer, you write Customer[Spend] = SUM(Sales[Amount]). What value do you get on each row?
- Each customer's own sales
* The grand total of all sales, the same on every row
- An error
> A calculated column has a row context but an empty filter context, so SUM sees every Sales row. Use [Total Sales] or CALCULATE(SUM(Sales[Amount])) to get each customer's spend.
:::

## Iterating dimension values

The same idea powers per-entity calculations. "Average monthly sales" = the average, over months, of each month's sales:

:::dax by=Date[Year]
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
Avg Monthly Sales = AVERAGEX(VALUES('Date'[YearMonth]), [Total Sales])
Best Month = MAXX(VALUES('Date'[YearMonth]), [Total Sales])
:::

:::predict In "Avg Monthly Sales", what would happen if you wrote SUM(Sales[Amount]) instead of [Total Sales]?
---
On each month row of the iteration, SUM would ignore the current month (no context transition) and return the whole year's sales. The average of twelve identical yearly totals is the yearly total, so the measure would show the year's sales instead of the monthly average.
:::

:::mistake
Context transition inside an iterator over a big **fact** table: SUMX(Sales, [Total Sales]). For each of millions of rows, CALCULATE filters on all of that row's columns. It is slow, and if two rows are identical they filter each other in. Iterate dimensions or distinct values, not fact rows, when you call measures.
:::

:::reveal Why can identical rows double count?
Context transition filters on **every column** of the current row. If Sales had two identical rows, the filter "all columns equal to this row" would match both, and each iteration would return the sum of both rows. With a unique key column (OrderID + line) this cannot happen, which is another reason to keep keys in fact tables.
:::

## Lock it in

:::cards
Does a row context filter data? :: No. It only gives a current row. Aggregations still see the whole filter context.
What is context transition? :: CALCULATE converting the current row context into an equivalent filter context.
What does a measure reference do inside an iterator? :: It is wrapped in an implicit CALCULATE, so it is evaluated for the current row.
Customer[Spend] = SUM(Sales[Amount]) gives? :: The grand total on every row. Use CALCULATE or a measure.
Pattern for "average per month"? :: AVERAGEX(VALUES('Date'[YearMonth]), [Measure]).
Why avoid calling measures inside SUMX(fact table, ...)? :: Context transition on every fact row is slow and can double count identical rows.
:::

:::explain Explain to a teammate why FILTER(Customer, SUM(Sales[Amount]) > 20000) returns all customers or none, and how to fix it.
---
FILTER gives a row context on Customer, but SUM(Sales[Amount]) ignores row context: on every customer row it returns the same total of the current filter context. So the condition is either true for everyone or false for everyone. Using [Total Sales] (or CALCULATE(SUM(Sales[Amount]))) triggers context transition: the current customer becomes a filter, so each row compares that customer's own sales with 20,000.
:::
