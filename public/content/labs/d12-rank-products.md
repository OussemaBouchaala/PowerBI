**Topic:** RANKX over ALL values.

## Real example
Rank of each city:

:::dax by=Customer[City]
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
City Rank = RANKX(ALL(Customer[City]), [Total Sales])
:::

## Your mission
Write **Product Rank**: 1 for the best-selling product.

## Steps
1. RANKX over ALL(Product[Product]) with [Total Sales].

## Done when
Right for every product, and still right when a city filter is applied (ranking within Tunis).

## Hints
- With VALUES instead of ALL, every product ranks 1.
