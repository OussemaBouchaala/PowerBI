**Topic:** promote headers, then give every column the right type.

## Real example
A store exports its stock list. The names arrived as the first data row and every column is text (type Any). Two steps fix it:

```m
#"Promoted Headers" = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
#"Changed Type" = Table.TransformColumnTypes(#"Promoted Headers", {{"Stock", Int64.Type}, {"Price", type number}})
```

Notice the order: headers first, otherwise there is no "Stock" column to type.

## Your mission
The Orders export has its column names in the first row and no types. Make it a clean, typed table.

## Steps
1. Add **Use first row as headers**.
2. Change type: OrderID → whole, OrderDate → date, Quantity → whole, UnitPrice → number. City stays as it is.
3. Click each step in the list to see the table change, and read the M code.

## Done when
The result matches the target table, with the right types.

## Hints
- The first step is always the headers, so the column names exist.
- "whole" is Int64.Type in M; "number" is a decimal number.
