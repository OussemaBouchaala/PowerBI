**Topic:** a calculated column computed once per row.

## Real example
A list-price column per line, computed from the related product:

:::dax
Sales[List Amount] = Sales[Quantity] * RELATED(Product[ListPrice])
:::

## Your mission
Create **Sales[Amount]**: the quantity times the price actually paid on each line.

## Steps
1. Write `Sales[Amount] = ` followed by the formula.
2. Use the two columns of the current row: Quantity and UnitPrice.

## Done when
Every one of the Sales rows has the right amount.

## Hints
- In a calculated column, Sales[Quantity] means "this row's quantity".
