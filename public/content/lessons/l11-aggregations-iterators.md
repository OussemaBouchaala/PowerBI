:::hook
Velo Tunis wants Total Cost. Sales has Quantity and UnitCost, but no cost column. You could add a calculated column and SUM it. Or you could ask DAX to walk through the rows itself, multiply, and add up, without storing anything. That is what the **X functions** do.
:::

## Aggregators

Aggregators take **one column** and reduce the visible rows to one number:

| Function | Returns |
|---|---|
| SUM(col) | total |
| AVERAGE(col) | arithmetic mean |
| MIN(col), MAX(col) | smallest, largest |
| COUNT(col) | number of non-blank numbers or dates |
| DISTINCTCOUNT(col) | number of distinct values |
| COUNTROWS(table) | number of rows of a table |

:::dax by=Customer[Segment]
Order Lines = COUNTROWS(Sales)
Orders = DISTINCTCOUNT(Sales[OrderID])
Customers = DISTINCTCOUNT(Sales[CustomerKey])
Biggest Line Qty = MAX(Sales[Quantity])
:::

## Iterators: the X functions

An iterator takes a **table** and an **expression**. It evaluates the expression **once per row** of the table (a row context, like a calculated column) and then aggregates the results:

:::dax by=Product[Category]
Total Cost = SUMX(Sales, Sales[Quantity] * Sales[UnitCost])
:::

SUMX, AVERAGEX, MINX, MAXX, COUNTX and CONCATENATEX all work this way. In fact `SUM(Sales[Amount])` is just a short form of `SUMX(Sales, Sales[Amount])`.

:::key
An iterator creates a row context over the table you give it, **inside** the filter context of the cell. In the Bikes cell, SUMX(Sales, ...) walks only through the Sales rows of bikes.
:::

:::check
? You need total cost. Which is better: a column Sales[Cost] = Sales[Quantity] * Sales[UnitCost] plus SUM(Sales[Cost]), or SUMX(Sales, Sales[Quantity] * Sales[UnitCost])?
- The column, iterators are always slow
* Usually SUMX: same result, nothing stored; use the column only if you also slice by it
- They give different results
> Both give the same total. The column costs memory for every row; SUMX computes on demand. For simple row-level arithmetic on one table, SUMX is fast.
:::

## AVERAGE vs AVERAGEX: which average?

:::dax by=Product[Category]
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Avg Line Amount = AVERAGE(Sales[Amount])
Avg Order Value = AVERAGEX(VALUES(Sales[OrderID]), CALCULATE(SUM(Sales[Amount])))
:::

:::predict Why is "Avg Order Value" larger than "Avg Line Amount"?
---
An order can have several lines. AVERAGE averages **lines**; the AVERAGEX version iterates over the distinct **orders** (VALUES(Sales[OrderID])) and averages each order's total. Always ask "average of what?". (The CALCULATE inside is needed to compute each order's own total; lesson 13 explains why.) A simpler equivalent: DIVIDE(SUM(Sales[Amount]), DISTINCTCOUNT(Sales[OrderID])).
:::

## RELATED: reach the one side

Inside a row context on Sales you can read a column from a related dimension with **RELATED**, following the many-to-one relationship:

:::dax by=Customer[Segment]
List Price Sales = SUMX(Sales, Sales[Quantity] * RELATED(Product[ListPrice]))
:::

Its mirror, **RELATEDTABLE**, goes the other way: from a dimension row to its fact rows, e.g. a column Product[Lines] = COUNTROWS(RELATEDTABLE(Sales)).

:::mistake
Using RELATED in a measure without an iterator. RELATED needs a current row on the many side; a measure on its own has none.
:::

## Lock it in

:::cards
Aggregator vs iterator? :: An aggregator reduces one column (SUM). An iterator evaluates an expression per row of a table, then aggregates (SUMX).
What is SUM(col) really? :: SUMX(table, col).
COUNTROWS vs DISTINCTCOUNT? :: COUNTROWS counts rows of a table; DISTINCTCOUNT counts distinct values in a column.
What does RELATED do? :: In a row context on the many side, returns a column value from the related one-side row.
What does RELATEDTABLE do? :: From a one-side row, returns the related rows of the many-side table.
First question for any average? :: Average of what: lines, orders, customers, days?
:::

:::explain Explain, for the Bikes cell of a matrix, step by step what SUMX(Sales, Sales[Quantity] * Sales[UnitCost]) does.
---
The cell's filter context keeps only Sales rows whose product is a bike. SUMX then walks through those rows one by one; for each row it multiplies that row's Quantity by its UnitCost. Finally it adds all those products into one number, which is the cost of bikes.
:::
