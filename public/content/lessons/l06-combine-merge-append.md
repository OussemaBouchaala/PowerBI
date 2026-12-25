:::hook
Tunis and Sfax each export their own sales file, with the same columns. Neither file has the product category. To report sales by category across both stores, you need two different ways of combining tables: **append** (stack rows) and **merge** (look up columns).
:::

## Append: stack rows

**Home → Append Queries** puts the rows of one query under the rows of another. Columns are matched **by name**; a column that exists in only one query is filled with null in the other's rows.

```m
#"Appended Query" = Table.Combine({TunisSales, SfaxSales})
```

Use **Append Queries as New** to keep the originals untouched and create a third query.

:::key
Append = same columns, more rows (like SQL UNION ALL). Merge = same rows, more columns (like SQL JOIN or Excel XLOOKUP).
:::

:::reveal Combining a whole folder of files
When every month arrives as a new file with the same layout, use **Get data → Folder**, then **Combine & Transform**. Power Query builds a helper function from a sample file, applies it to every file, and appends them. Drop next month's file in the folder and refresh.
:::

## Merge: look up columns

**Home → Merge Queries**: choose the other query, click the matching column in each table (Product in both), and choose a **join kind**. Power Query adds a column containing a small table for each row; click the expand button on its header to pick the columns to bring in (Category).

```m
#"Merged Queries" = Table.NestedJoin(#"Appended Query", {"Product"}, Products, {"Product"}, "Products", JoinKind.LeftOuter),
#"Expanded Products" = Table.ExpandTableColumn(#"Merged Queries", "Products", {"Category"}, {"Category"})
```

| Join kind | Keeps |
|---|---|
| Left outer | all rows of the first table, matches from the second (null if none) |
| Inner | only rows that match in both |
| Left anti | only rows of the first table with **no** match (great for finding missing products) |
| Full outer | all rows of both |

The other two, right outer and right anti, are the same ideas seen from the second table. When keys were typed by hand, tick **fuzzy matching** in the merge window to match close spellings, and check the result.

:::check
? You merge Sales (1,000 rows) with a Products list using Left outer. The result has 1,040 rows. What happened?
- Power Query added blank rows for missing products
* Some products appear more than once in Products, so their sales rows were duplicated
- Left outer always adds rows
> A merge returns one row per match. If the lookup table has duplicate keys, sales rows multiply. Remove duplicates on the key in the lookup query first.
:::

## Merge in Power Query, or a relationship in the model?

Often you do **not** need to merge at all. If Products is loaded as its own table, a **relationship** Sales[Product] → Products[Product] lets every visual use Category without copying it into Sales. Merge when the lookup table should not exist in the model (a small mapping list), or when you need the column to filter rows inside Power Query.

:::predict The Sfax file names its column "Qty" while the Tunis file uses "Quantity". You append them. What does the result look like?
---
Two columns: **Quantity** (filled for Tunis rows, null for Sfax rows) and **Qty** (the reverse). Append matches by column name, so rename "Qty" to "Quantity" in the Sfax query **before** appending.
:::

:::mistake
Using Merge to flatten every dimension into one huge table. It makes the model bigger and slower and repeats text millions of times. Keep dimensions as separate tables joined by relationships: that is the star schema of the next track.
:::

## Reference, duplicate and "Enable load"

You often need two tables from one source, for example Sales lines and a list of products taken from the same file. Right-click the query:

- **Reference** creates a query that **starts from the result** of the first one. Clean once, and every reference gets the fix.
- **Duplicate** copies all the steps. The two queries then live their own lives, so a later fix must be made twice.

Queries that only feed others, such as TunisSales and SfaxSales after an append, should not appear in the model: right-click and untick **Enable load**. They still run on refresh.

:::check
? You clean a customer file, then need a second table with only its list of cities. Which is best?
- Duplicate the customer query and remove columns
* Reference the customer query, keep the City column and remove duplicates
- Import the file a second time
> A reference builds on the cleaned result, so the cleaning steps exist only once.
:::

## Lock it in

:::cards
Append vs Merge? :: Append stacks rows (same columns). Merge adds columns by matching keys (a join).
How does Append match columns? :: By column name. Different names produce separate, half-null columns.
Which join kind finds rows with no match? :: Left anti.
Why can a merge increase the row count? :: The lookup table has duplicate keys, so each match returns a row.
How do you combine monthly files automatically? :: Get data → Folder → Combine & Transform.
Reference vs Duplicate? :: A reference starts from the result of another query. A duplicate copies its steps and then lives separately.
What does unticking Enable load do? :: The query still runs and can feed others, but it does not become a table of the model.
Merge or relationship? :: Prefer a relationship to a dimension table; merge for small mappings or when you must filter inside Power Query.
:::

:::explain Explain how you would find which products in the Sales file are missing from the Products list, using only Power Query.
---
Merge Sales with Products on the product column using a Left anti join. The result keeps only sales rows whose product has no match in Products. Remove duplicates on the product column to get the list of missing products, and fix the Products list (or the spelling in Sales) before building the model.
:::
