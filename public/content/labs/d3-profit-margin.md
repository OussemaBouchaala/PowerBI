**Topic:** SUMX for row-level arithmetic, DIVIDE for a ratio of totals.

## Real example
Discount given = list price minus price paid, per line, summed:

:::dax by=Product[Category]
Discount Given = SUMX(Sales, Sales[Quantity] * (RELATED(Product[ListPrice]) - Sales[UnitPrice]))
:::

## Your mission
Write **Total Cost** (quantity × unit cost, summed), **Profit** (Total Sales − Total Cost) and **Margin %** (profit divided by sales).

## Steps
1. Total Cost with SUMX over Sales.
2. Profit from the two measures.
3. Margin % with DIVIDE, computed on totals.

## Done when
All three are right by category, year and product, and the formulas use SUMX and DIVIDE.

## Hints
- Reuse [Total Sales] and [Total Cost] inside Profit.
- Margin % = DIVIDE([Profit], [Total Sales]).
