:::hook
The finance team sends monthly targets as a wide sheet: one row per city, one column per month. It looks great in Excel and is useless in Power BI: you cannot put "the month" on an axis when months are column names. **Unpivot** fixes that in one click.
:::

## Wide vs long (tidy) data

Power BI wants **long** data: one row per observation, one column per attribute.

| City | Jan | Feb | Mar |
|---|---|---|---|
| Tunis | 12000 | 12500 | 15000 |

becomes

| City | Month | Target |
|---|---|---|
| Tunis | Jan | 12000 |
| Tunis | Feb | 12500 |
| Tunis | Mar | 15000 |

:::analogy
A wide table is a calendar on a wall: easy to read, one box per day. A long table is a diary: one line per event. You can always draw the calendar from the diary (a matrix visual does that), but computers can only search the diary.
:::

## Unpivot other columns

Select the columns that **identify** a row (City), then **Transform → Unpivot Columns → Unpivot Other Columns**. Every other column becomes two columns: **Attribute** (the old column name) and **Value**. Rename them to Month and Target.

```m
#"Unpivoted Other Columns" = Table.UnpivotOtherColumns(#"Promoted Headers", {"City"}, "Month", "Target")
```

:::key
Prefer **Unpivot Other Columns** over **Unpivot Columns**. When April arrives as a new column, "other columns" includes it automatically; a list of selected columns would miss it.
:::

:::check
? After unpivoting, a city had no target for March (the cell was null). What does Power Query do with that cell?
- Keeps a row with Target = null
* Drops it: unpivot skips null values
- Raises an error
> Unpivot produces no row for a null value. Usually that is what you want, but if a missing target should show as zero, replace nulls with 0 before unpivoting.
:::

## Group by

**Transform → Group By** collapses rows: one output row per combination of the grouping columns, with aggregations such as Sum, Count Rows, Average, Min, Max or Count Distinct Rows.

```m
#"Grouped Rows" = Table.Group(#"Changed Type", {"City"}, {{"Total Amount", each List.Sum([Amount]), type number}})
```

:::predict Should Velo Tunis group its Sales table by month in Power Query before loading it?
---
Usually **no**. Grouping in Power Query throws away detail: you can no longer slice by product or customer, and you cannot compute distinct customers. Load the detail and let **measures** aggregate it for each visual. Group in Power Query only when the detail is too big and nobody needs it, or for a small summary table such as targets.
:::

:::mistake
Grouping a text column with Sum. Group By with Sum on a column of type Text or Any fails. Change the column to a number type first.
:::

## Pivot (the reverse)

**Transform → Pivot Column** turns the values of one column into column headers. You need it less often, mostly to repair data that arrived too long (for example key/value pairs).

## Lock it in

:::cards
What shape of data does Power BI prefer? :: Long (tidy): one row per observation, one column per attribute.
Unpivot Columns vs Unpivot Other Columns? :: Other Columns keeps the selected ID columns and unpivots everything else, so new columns are included automatically.
What happens to null values when you unpivot? :: They produce no row.
What does Group By produce? :: One row per combination of the grouping columns, with aggregated columns.
Why not group detail data before loading? :: You lose the ability to slice by the removed columns and to compute distinct counts or other measures on detail.
:::

:::explain Explain when you would use Group By in Power Query and when you would rather write a DAX measure.
---
A measure aggregates on the fly for whatever filters a visual applies, so it keeps all the detail available. Group By in Power Query fixes one aggregation level before loading. I would group in Power Query only to shrink very large detail that nobody needs, or to build a small summary table; for normal reporting I load detail and write measures.
:::
