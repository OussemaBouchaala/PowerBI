**Topic:** RELATED in a calculated column on the many side.

## Real example
:::dax
Sales[Customer City] = RELATED(Customer[City])
:::

## Your mission
Add **Sales[Category]**: the category of each line's product.

## Steps
1. Write a calculated column on Sales.
2. Follow the relationship to Product with RELATED.

## Done when
Every Sales row shows its product's category, and the formula uses RELATED.

## Hints
- You rarely need this column in a real model (the relationship already lets you slice Sales by category), but it is the clearest way to see RELATED work.
