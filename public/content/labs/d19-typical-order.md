One bike among a hundred helmets changes the average. See how much.

## Real example
The average and the median line amount:

:::dax by=Product[Category]
Average Line = AVERAGE(Sales[Amount])
Median Line = MEDIAN(Sales[Amount])
:::

## Your mission
An order can have several lines. Write **Average Order** and **Median Order**: the average and the median of the **order totals**.

## Steps
1. Go through the distinct orders, not the lines.
2. Take the total of each order, then the average and the median.

## Done when
Both are right by segment and by year.

## Hints
- VALUES(Sales[OrderID]) is the list of orders.
- MEDIANX works like AVERAGEX.
