:::hook
"Show me bike sales next to total sales, in every city." The cities come from the matrix, but "bikes" must be forced inside the measure, whatever the user clicks. **CALCULATE** is the function that changes the filter context, and it is the most important function in DAX.
:::

## CALCULATE(expression, filters...)

CALCULATE evaluates an expression in a **modified** filter context:

1. Take the current filter context (the cell's filters).
2. Apply the filter arguments: each one **replaces** any existing filter on the same column, or adds a new one.
3. Evaluate the expression in that new context.

:::dax by=Customer[City]
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
Bike Sales = CALCULATE([Total Sales], Product[Category] = "Bikes")
:::

Each city row keeps its city filter (CALCULATE did not touch City) and adds Category = Bikes.

:::predict Now group the same measures by Product[Category]. What will "Bike Sales" show on the Clothing row?
---
**The same as on the Bikes row.** The Clothing row puts a filter on Product[Category], and CALCULATE's filter on the **same column** replaces it with "Bikes". Every category row shows bike sales.
:::

:::dax by=Product[Category]
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
Bike Sales = CALCULATE([Total Sales], Product[Category] = "Bikes")
Bike Sales Kept = CALCULATE([Total Sales], KEEPFILTERS(Product[Category] = "Bikes"))
:::

:::key
A filter argument on a column **overwrites** existing filters on that column. Wrap it in **KEEPFILTERS** to intersect with them instead.
:::

## Removing filters: ALL and REMOVEFILTERS

ALL(table) or ALL(column) as a CALCULATE argument **removes** filters. REMOVEFILTERS does the same with a clearer name. The classic use is a percentage of a total:

:::dax by=Product[Category]
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
All Products Sales = CALCULATE([Total Sales], ALL(Product))
Share % = DIVIDE([Total Sales], [All Products Sales])
:::

:::check
? A slicer sets Customer[City] = Sfax. What does All Products Sales show on the Bikes row?
- All sales of all cities
* All products' sales in Sfax only
- Bike sales in Sfax
> ALL(Product) removes filters on the Product table only. The City filter comes from Customer, so it stays.
:::

:::dax by=Product[Category] filter=Customer[City]:Sfax
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
All Products Sales = CALCULATE([Total Sales], ALL(Product))
Share % = DIVIDE([Total Sales], [All Products Sales])
:::

## Filter arguments that are tables: FILTER

A boolean filter like `Product[Category] = "Bikes"` may use **one column**. For a condition on several columns, or on a measure, pass a **table** built with FILTER:

:::dax by=Customer[City]
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
Red Bike Sales = CALCULATE([Total Sales], FILTER(Product, Product[Category] = "Bikes" && Product[Color] = "Red"))
Bulk Lines = CALCULATE([Total Sales], Sales[Quantity] >= 3)
:::

:::mistake
`FILTER(Sales, ...)` over a whole fact table when a column filter would do. `CALCULATE([Total Sales], Sales[Quantity] >= 3)` filters one column; `FILTER(Sales, Sales[Quantity] >= 3)` iterates millions of rows and filters the whole expanded table. Filter **columns**, not tables, when you can.
:::

:::reveal What does Product[Category] = "Bikes" become internally?
DAX rewrites a boolean filter argument as `FILTER(ALL(Product[Category]), Product[Category] = "Bikes")`: a one-column table of the allowed values, computed over **all** values of the column. That ALL is why it overwrites the existing filter on Category.
:::

## Lock it in

:::cards
What does CALCULATE do? :: Evaluates an expression in a filter context modified by its filter arguments.
Filter argument on a column that is already filtered? :: It replaces the existing filter on that column (unless wrapped in KEEPFILTERS).
What does ALL(Product) do inside CALCULATE? :: Removes all filters on the Product table.
% of total pattern? :: DIVIDE([Measure], CALCULATE([Measure], ALL(Dimension))).
When do you need FILTER inside CALCULATE? :: For conditions on several columns or on a measure.
Why prefer column filters over FILTER(fact table)? :: FILTER on a fact table iterates every row and filters the whole table: slower and broader.
:::

:::explain Explain why "Bike Sales" shows the same value on every row of a matrix grouped by Product[Category], and how you would make it show blank on non-bike rows.
---
The boolean filter Product[Category] = "Bikes" replaces whatever filter the row put on Product[Category], so every row ends up with the same filter: Bikes. Wrapping the condition in KEEPFILTERS makes CALCULATE intersect it with the row's filter instead, so the Clothing row becomes "Clothing and Bikes", which is empty, and shows blank.
:::
