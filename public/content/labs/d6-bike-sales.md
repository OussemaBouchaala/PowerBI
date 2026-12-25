Fix one filter inside a measure with CALCULATE.

## Real example
Sales to business customers, whatever the segment on the row:

:::dax by=Product[Category]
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
