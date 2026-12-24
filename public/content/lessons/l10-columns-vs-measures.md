:::hook
There are two places to write a DAX formula, and picking the wrong one is the most common beginner mistake. A **calculated column** is computed once per row when data loads. A **measure** is computed on demand, for each cell of each visual. Same language, completely different behaviour.
:::

## Calculated columns: one value per row

Sales has Quantity and UnitPrice but no line amount. In the Table view, select Sales, then **Table tools → New column**:

:::dax
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
:::

The formula runs **once for every row**, with that row's values. This is called a **row context**: "the current row". The results are stored in the model like any imported column and recalculated only on refresh.

Use a calculated column when you need a value **per row** that you will **slice, filter or group by**, such as a price band or an age group, or as an input to other row-level formulas.

## Measures: one value per cell

**Home → New measure**:

:::dax by=Product[Category]
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
:::

A measure has **no current row**. It is evaluated in the **filter context** of each cell: here once per category plus once for the total. Measures are not stored; they are computed when a visual asks.

:::key
Columns are **nouns** you slice by; measures are **numbers** you look at. If the result should change when the user clicks a slicer, it must be a measure.
:::

:::check
? You need "Margin %" in a card that follows the slicers. Column or measure?
- A calculated column, Sales[Margin %] = (Amount − Cost) / Amount, then average it
* A measure, so the ratio is computed on the totals of the current filter
- Either, they give the same result
> A ratio must be computed from totals: (sum of amount − sum of cost) / sum of amount. Averaging per-row percentages weighs a 15 TND bottle the same as a 3,200 TND bike, which is wrong.
:::

## The classic error

Try a measure that refers to a column directly:

:::dax by=Product[Category]
Broken = Sales[Quantity]
:::

:::predict Why does Power BI say "A single value for column 'Quantity' in table 'Sales' cannot be determined"?
---
A measure is evaluated for a cell such as "Category = Bikes". Many Sales rows are behind that cell, and the formula did not say what to do with them: add them, count them, take the max? Wrap the column in an aggregation, like **SUM(Sales[Quantity])**, or use an iterator (next lesson).
:::

## Measures can use measures

Build small measures and reuse them. A measure reference is written with brackets only: `[Total Sales]`.

:::dax by=Customer[Segment]
Total Sales = SUM(Sales[Amount])
Total Quantity = SUM(Sales[Quantity])
Avg Price Paid = DIVIDE([Total Sales], [Total Quantity])
:::

:::mistake
Writing `Total Sales = SUM(Sales[Amount])` and later `SUM(Sales[Amount])` again inside ten other measures. When the definition of "sales" changes (returns, discounts), you must fix eleven formulas. Write a base measure once and refer to it.
:::

:::reveal Calculated tables and quick measures
A **calculated table** is a whole table written in DAX (Modeling → New table), like the date table of the previous track. It is stored and refreshed with the model, like a calculated column. **Quick measures** build common formulas for you (running total, difference from last year): pick a pattern, drag the fields, then read the DAX it wrote.
:::

:::reveal Implicit vs explicit measures
Dragging a numeric column into a visual makes Power BI create an **implicit** measure (Sum of Amount). It works, but you cannot reuse it in other formulas and some features (like calculation groups) require **explicit** measures. Professionals write explicit measures and hide the raw numeric columns from report view.
:::

From the next lesson on, `Sales[Amount]`, `[Total Sales]`, `[Total Quantity]`, `[Total Cost]` and `[Orders]` are already in the model, so the examples stay short.

## Lock it in

:::cards
When is a calculated column computed? :: Once per row, at refresh. The result is stored in the model.
When is a measure computed? :: On demand, for each cell of each visual, in that cell's filter context.
What is row context? :: "The current row" during a row-by-row evaluation, as in a calculated column.
Column or measure for a value you slice by? :: Calculated column (or better, a Power Query column).
Column or measure for a ratio that follows slicers? :: Measure.
How do you reference a measure in DAX? :: [Measure Name], without a table name.
Cause of "a single value for column ... cannot be determined"? :: A column used in a measure without an aggregation or iterator.
:::

:::explain Explain the difference between a calculated column and a measure to someone who knows Excel, using an Excel comparison.
---
A calculated column is like a formula filled down a column of an Excel table: one value per row, stored in the sheet. A measure is like the value cell of a pivot table: it is computed for each cell of the pivot from all the rows behind that cell, and it changes when you change the pivot's filters.
:::
