Rank each product against all the others.

## Real example
Rank of each city:

:::dax by=Customer[City]
Total Sales = SUM(Sales[Amount])
City Rank = RANKX(ALL(Customer[City]), [Total Sales])
:::

## Your mission
Write **Product Rank**: 1 for the best-selling product.

## Steps
1. Rank over every product, not only the one on the row.
2. Order them by [Total Sales], highest first (the default).

## Done when
Right for every product, and still right when a city filter is applied (ranking within Tunis).

## Hints
- If every product ranks 1, the function only sees the product of the current row. ALL(Product[Product]) brings the others back.
