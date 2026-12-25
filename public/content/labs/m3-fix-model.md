A colleague added the stock table in a hurry. Some totals are now wrong.

## Real example
A Repairs table was connected directly to Sales on ProductKey. Both tables repeat the key, so Power BI made it many-to-many, and repair hours were spread over sales lines. The fix: delete that line, and connect Repairs to Product and to Date.

## Your mission
Repair the model: two fact tables, Sales and Stock, that share their dimensions. Sales also has a second date, ShipDate, for the measures you will write later.

## Steps
1. Remove the relationship between the two fact tables.
2. Set the relationship between Sales and Product back to a single direction.
3. Connect Stock to the dimensions it belongs to.
4. Add the relationship from Sales[ShipDate] to the date table as **inactive**.
5. Mark the date table.

## Done when
Six correct relationships, one of them inactive, and the date table is marked.

## Hints
- Stock has a product and a date, but no customer.
- Between Sales and Date only one relationship can be active: the one on OrderDate.
- Each relationship in the list below the diagram has a direction and an Active box.
