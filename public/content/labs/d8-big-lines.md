Filter the fact table by one of its own columns.

## Real example
Sales of lines with a unit price under 100 TND:

:::dax by=Customer[City]
Total Sales = SUM(Sales[Amount])
Small Item Sales = CALCULATE([Total Sales], Sales[UnitPrice] < 100)
:::

## Your mission
Write **Bulk Line Sales**: sales from order lines with a quantity of 3 or more.

## Steps
1. CALCULATE over [Total Sales].
2. One boolean condition on Sales[Quantity].

## Done when
Right by category and segment, using CALCULATE.

## Hints
- A column filter is enough; you don't need FILTER(Sales, ...).
