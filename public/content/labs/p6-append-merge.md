**Topic:** stack two queries with Append, then look up a column with Merge.

## Real example
January and February files have the same columns: Append stacks them. A Stores list maps StoreCode to Region: Merge on StoreCode (left outer) and expand Region to add it to every row.

## Your mission
TunisSales and SfaxSales have the same columns. Products maps each product to a category. Build one table of all sales lines with their category.

## Steps
1. Start from TunisSales and **Append** SfaxSales.
2. **Merge** with Products: this query's Product matches Products' Product, bring in Category, join kind left outer.

## Done when
Five rows (3 Tunis + 2 Sfax) with Product, Quantity and Category.

## Hints
- Append first, so the merge runs once on all rows.
- Left outer keeps every sales line even if a product were missing from the list.
