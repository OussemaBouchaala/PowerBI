:::hook
"Show me bike sales next to total sales, in every city." The cities come from the matrix, but "bikes" must be forced inside the measure, whatever the user clicks. **CALCULATE** is the function that changes the filter context, and it is the most important function in DAX.
:::

## CALCULATE(expression, filters...)

CALCULATE evaluates an expression in a **modified** filter context:

1. Take the current filter context (the cell's filters).
2. Apply the filter arguments: each one **replaces** any existing filter on the same column, or adds a new one.
3. Evaluate the expression in that new context.

:::dax by=Customer[City]
Total Sales = SUM(Sales[Amount])
Bike Sales = CALCULATE([Total Sales], Product[Category] = "Bikes")
:::

Each city row keeps its city filter (CALCULATE did not touch City) and adds Category = Bikes.

:::predict Now group the same measures by Product[Category]. What will "Bike Sales" show on the Clothing row?
---
**The same as on the Bikes row.** The Clothing row puts a filter on Product[Category], and CALCULATE's filter on the **same column** replaces it with "Bikes". Every category row shows bike sales.
:::

:::dax by=Product[Category]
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
Total Sales = SUM(Sales[Amount])
All Products Sales = CALCULATE([Total Sales], ALL(Product))
Share % = DIVIDE([Total Sales], [All Products Sales])
:::

## Which total? ALL, ALLEXCEPT, ALLSELECTED

"Share of the total" needs one more question: the total of what?

| Function | Removes |
|---|---|
| ALL(Product) | every filter on Product, slicers included |
| ALLEXCEPT(Product, Product[Category]) | every filter on Product except the one on Category |
| ALLSELECTED(Product) | only the filters of the visual's own rows, so slicers still count |

A slicer keeps black products only. Compare the two shares:

:::dax by=Product[Category] filter=Product[Color]:Black
Total Sales = SUM(Sales[Amount])
Share of everything = DIVIDE([Total Sales], CALCULATE([Total Sales], ALL(Product)))
Share of selection = DIVIDE([Total Sales], CALCULATE([Total Sales], ALLSELECTED(Product)))
:::

:::check
? The reader selects three categories in a slicer and expects the percentages to add up to 100%. Which total should the measure divide by?
- CALCULATE([Total Sales], ALL(Product))
* CALCULATE([Total Sales], ALLSELECTED(Product))
- [Total Sales]
> ALLSELECTED keeps what the reader chose outside the visual, so the visible rows add up to 100%. With ALL, they add up to the selection's share of everything.
:::

## Several conditions, and FILTER

Several filter arguments are combined with **AND**. For OR on one column, use **IN**. One condition may also use several columns of the same table:

:::dax by=Customer[City]
Bikes in 2026 = CALCULATE([Total Sales], Product[Category] = "Bikes", 'Date'[Year] = 2026)
Bikes or Clothing = CALCULATE([Total Sales], Product[Category] IN {"Bikes", "Clothing"})
Red Bikes = CALCULATE([Total Sales], Product[Category] = "Bikes" && Product[Color] = "Red")
:::

A simple condition cannot use a **measure**, or columns of different tables joined with OR. Then pass a **table** built with FILTER. This one keeps only the products that sell for more than 40,000 TND:

:::dax by=Customer[Segment]
Total Sales = SUM(Sales[Amount])
Top Product Sales = CALCULATE([Total Sales], FILTER(ALL(Product[Product]), [Total Sales] > 40000))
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
When do you need FILTER inside CALCULATE? :: For a condition on a measure, or an OR between columns of different tables.
ALL vs ALLSELECTED for a share? :: ALL ignores slicers too. ALLSELECTED keeps them, so the visible rows add up to 100%.
How are two filter arguments of CALCULATE combined? :: With AND. For OR on one column, use IN.
Why prefer column filters over FILTER(fact table)? :: FILTER on a fact table iterates every row and filters the whole table: slower and broader.
:::

:::explain Explain why "Bike Sales" shows the same value on every row of a matrix grouped by Product[Category], and how you would make it show blank on non-bike rows.
---
The boolean filter Product[Category] = "Bikes" replaces whatever filter the row put on Product[Category], so every row ends up with the same filter: Bikes. Wrapping the condition in KEEPFILTERS makes CALCULATE intersect it with the row's filter instead, so the Clothing row becomes "Clothing and Bikes", which is empty, and shows blank.
:::
