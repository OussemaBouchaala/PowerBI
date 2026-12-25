Three measures, three classic mistakes. Find them before a manager does.

## Real example
This measure fails, because SUM accepts one column and not a calculation:

```dax
Total Cost = SUM ( Sales[Quantity] * Sales[UnitCost] )
```

The repair uses an iterator, which computes row by row and then adds:

:::dax by=Product[Category]
Total Cost = SUMX(Sales, Sales[Quantity] * Sales[UnitCost])
:::

## Your mission
Repair the three measures in the editor:

- **Avg Price**: average price paid per unit, computed on totals.
- **Best Customer Sales**: sales of the best customer.
- **Bikes and Clothing**: sales of the two categories together.

## Steps
1. Run them and read each message or number.
2. Ask what each formula really computes. Repair one at a time.

## Done when
All three are right by city and by year.

## Hints
- Avg Price is a ratio of two totals: sales divided by units.
- Inside MAXX the current customer does not filter SUM. What turns a row into a filter?
- Two filters on the same column are combined with AND, and no product is in two categories. Use IN with a list.
