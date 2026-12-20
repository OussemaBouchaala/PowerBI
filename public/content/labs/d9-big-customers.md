**Topic:** FILTER over a dimension with a measure: context transition.

## Real example
Number of products that sold more than 20 units:

:::dax by=Product[Category]
Units = SUM(Sales[Quantity])
Popular Products = COUNTROWS(FILTER(Product, [Units] > 20))
:::

## Your mission
Write **Big Customers**: how many customers bought more than 20,000 TND in the current context.

## Steps
1. Iterate the Customer table with FILTER.
2. Compare each customer's [Total Sales] with 20000.
3. Count the rows that remain.

## Done when
Right by city and by year.

## Hints
- SUM(Sales[Amount]) inside FILTER would not be per customer. Use the measure.
