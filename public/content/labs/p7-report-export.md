Someone exported a printed report instead of the data. Get the data back out.

## Real example
A supplier sends a list where the supplier name is written only on its first row, with "Total" lines in between and a title on top. The repair is always the same: cut the title, promote the headers, **fill down** the names, then filter out the totals.

```m
#"Filled Down" = Table.FillDown(#"Promoted Headers", {"Supplier"}),
#"Filtered Rows" = Table.SelectRows(#"Filled Down", each [Product] <> "Total")
```

## Your mission
The sales report of 2026 has two title rows, categories written once, subtotals and a grand total. Turn it into one clean row per product.

## Steps
1. Remove the two title rows, then promote the headers.
2. Remove the grand total at the bottom.
3. Give every row its category.
4. Keep only the product rows.
5. Quantity is a whole number, Amount a number.

## Done when
Five product rows remain, each with its category, and the numbers are typed.

## Hints
- Fill Down copies the category into the empty cells below it.
- Filter the Product column: "does not equal", then Subtotal.
- If you filter before you fill down, check that no category was lost with its row.
