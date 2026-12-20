:::hook
You drag Product[Category] onto a chart and [Total Sales] next to it, and every bar shows the same number: the grand total. Nothing is "wrong" with the measure. The model is missing a **relationship**, so the category filter has no road to travel to the Sales table.
:::

## A relationship is a road for filters

In the **Model view**, drag Product[ProductKey] onto Sales[ProductKey]. Power BI creates a relationship with three properties:

- **Cardinality**: here **many-to-one** (many Sales rows, one Product row). It is the same thing as one-to-many seen from the other side.
- **Cross-filter direction**: **Single** means filters flow from Product to Sales. The arrow on the line shows the direction.
- **Active**: only one active path may exist between two tables. Extra relationships are inactive (dashed) and used only on demand with USERELATIONSHIP in DAX.

:::dax by=Product[Category]
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
Products Sold = DISTINCTCOUNT(Sales[ProductKey])
Products in Catalogue = COUNTROWS(Product)
:::

:::predict In the matrix above, the filter is on Product[Category]. Look at "Products in Catalogue". Now imagine grouping by Customer[City] instead. What would "Products in Catalogue" show on every city row?
---
The same number on every row: **14**, the whole catalogue. The filter on Customer flows Customer → Sales, but not Sales → Product, because filters go from the one side to the many side only (single direction). "Products Sold" does change by city, because it counts keys inside Sales.
:::

:::dax by=Customer[City]
Products Sold = DISTINCTCOUNT(Sales[ProductKey])
Products in Catalogue = COUNTROWS(Product)
:::

## Cardinality types

| Cardinality | When | Note |
|---|---|---|
| Many-to-one (*:1) | fact → dimension | The normal case. |
| One-to-one (1:1) | two tables with the same unique key | Often a sign they should be merged. |
| Many-to-many (*:*) | neither side unique | Use with care: totals can surprise. Usually a bridge table is clearer. |

:::check
? Power BI refuses to create a one-to-many relationship from Product[ProductKey] to Sales[ProductKey]. The most likely reason?
- Sales has too many rows
* Product[ProductKey] contains a duplicate value, so it is not unique
- The columns have the same name
> The "one" side must have unique values. A duplicate key (often a blank or a product listed twice) makes Power BI offer many-to-many instead. Fix the duplicate in Power Query.
:::

## Single or both directions?

**Both** (bidirectional) lets filters flow in both directions. It is sometimes needed (for example a bridge table in a many-to-many design) but it has costs: ambiguous paths, slower queries and surprising results. And it interacts with row-level security.

:::key
Default to **many-to-one, single direction, dimension → fact**. Reach for bidirectional filtering only for a specific, understood need, and prefer a DAX solution (CROSSFILTER inside one measure) when only one measure needs it.
:::

:::mistake
Leaving **Autodetect** relationships unchecked. Power BI guesses relationships from column names on load. Always open the Model view and verify each one: cardinality, direction, and that the right columns are joined.
:::

:::reveal Role-playing dimensions: order date and ship date
If Sales had OrderDate and ShipDate, both could relate to 'Date'[Date], but only one relationship can be active. Keep OrderDate active and use `CALCULATE([Total Sales], USERELATIONSHIP(Sales[ShipDate], 'Date'[Date]))` for ship-date measures, or load a second copy of the date table named "Ship Date".
:::

## Lock it in

:::cards
What does a relationship do? :: It lets filters flow from one table to another (from the one side to the many side with single direction).
Normal relationship in a star schema? :: Many-to-one from fact to dimension, single cross-filter direction.
Why would Power BI refuse a one-to-many relationship? :: The key on the "one" side is not unique (duplicates or blanks).
What is an inactive relationship? :: A dashed relationship used only when a measure calls USERELATIONSHIP.
Risks of bidirectional filtering? :: Ambiguity, slower queries, unexpected results; interactions with RLS.
Every bar shows the same total. Likely cause? :: No relationship (or an inactive one) between the axis table and the fact table.
:::

:::explain A colleague set every relationship to "Both" "so the slicers work". Explain the risk and what to do instead.
---
With every relationship bidirectional, filters can reach a table through several paths, which makes results ambiguous and queries slower, and can leak filters in ways nobody intended (including with row-level security). I would set relationships back to single direction from dimensions to facts, put slicers on dimension columns, and solve any special case inside one measure with CROSSFILTER or a dedicated bridge table.
:::
