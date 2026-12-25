Make the visible rows add up to 100%.

## Real example
The share of each city in the cities the reader kept in a slicer:

:::dax by=Customer[City] filter=Customer[Segment]:Business
Total Sales = SUM(Sales[Amount])
City Share % = DIVIDE([Total Sales], CALCULATE([Total Sales], ALLSELECTED(Customer)))
:::

## Your mission
Write **Selection Share %**: the sales of the row, divided by the sales of all products that the reader's filters still allow.

## Steps
1. Get the total of the selected products with CALCULATE.
2. Divide the sales of the row by it.

## Done when
Right for the black products by category, and for the bikes of 2026 by product. In both cases the rows add up to 100%.

## Hints
- ALL(Product) would also remove the colour or category chosen by the reader.
- ALLSELECTED removes only the filters that come from the rows of the visual.
