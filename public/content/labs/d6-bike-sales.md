**Topic:** CALCULATE with a boolean filter.

## Real example
:::dax by=Product[Category]
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
Business Sales = CALCULATE([Total Sales], Customer[Segment] = "Business")
:::

## Your mission
Write **Bike Sales**: Total Sales for the Bikes category only, whatever the category on the row.

## Steps
1. Start from [Total Sales].
2. Add a filter argument on Product[Category].

## Done when
Right by city, by year and by category (on every category row it equals bike sales).

## Hints
- Text values go in double quotes: "Bikes".
