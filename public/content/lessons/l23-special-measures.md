:::hook
The stock report says Velo Tunis had 7,934 units in stock in 2026. The warehouse holds about 700. Nobody typed a wrong number: SUM added the twelve month-end counts together. Some numbers cannot be added over time, and they need their own kind of measure.
:::

## Numbers you cannot add over time

A stock count is a **snapshot**: how much there is at one moment. You can add the units of several products, but not of several months. The same is true for bank balances and headcount. These are **semi-additive** values.

:::dax by=Date[Quarter] filter=Date[Year]:2026
Units added up = SUM(Stock[Units])
Closing Stock = CALCULATE(SUM(Stock[Units]), LASTDATE('Date'[Date]))
:::

LASTDATE returns the last visible day, so each quarter shows the stock at its end, and the total shows the stock at the end of the year.

:::predict Today is December 10 and the last stock count is from November 30. What does Closing Stock show for December?
---
**Blank**: December 31 is the last visible day and it has no count yet. LASTNONBLANKVALUE solves it by looking for the last day that has data: `LASTNONBLANKVALUE('Date'[Date], SUM(Stock[Units]))`.
:::

:::dax by=Date[Quarter] filter=Date[Year]:2026
Last known stock = LASTNONBLANKVALUE('Date'[Date], SUM(Stock[Units]))
Average month-end stock = AVERAGEX(VALUES('Date'[YearMonth]), CALCULATE(SUM(Stock[Units])))
:::

:::check
? "How much stock did we usually have during the year?" Which measure answers it?
- SUM(Stock[Units])
- Closing stock of December
* The average of the twelve month-end counts
> "Usually" asks for an average over time. The closing stock describes only the last day, and the sum counts the same units twelve times.
:::

## The second date: USERELATIONSHIP

Sales has an active relationship on OrderDate and an inactive one on ShipDate. USERELATIONSHIP turns the second one on, for one calculation only:

:::dax by=Date[Month] filter=Date[Year]:2026
Ordered = [Total Sales]
Shipped = CALCULATE([Total Sales], USERELATIONSHIP(Sales[ShipDate], 'Date'[Date]))
:::

In June more was shipped than ordered: some of May's orders left the warehouse in June.

:::key
USERELATIONSHIP only works inside CALCULATE, and it needs an existing relationship. It does not create one.
:::

Rows with an empty ShipDate are orders still waiting. Count them with `CALCULATE([Orders], ISBLANK(Sales[ShipDate]))`.

## The average lies: use the median

:::dax by=Customer[Segment]
Average Order = AVERAGEX(VALUES(Sales[OrderID]), [Total Sales])
Median Order = MEDIANX(VALUES(Sales[OrderID]), [Total Sales])
:::

:::predict The average order is almost four times the median order. What does that say about the orders?
---
Most orders are small (helmets, gloves, chains), and a few contain a bike worth thousands. Those few pull the **average** up. The **median** is the order in the middle: half of the orders are smaller. For "a typical order" the median is the honest answer. For planning revenue, use the average.
:::

Other basic statistics follow the same pattern:

| Function | Tells you |
|---|---|
| MEDIAN(col), MEDIANX(table, expr) | the value in the middle |
| PERCENTILE.INC(col, 0.9) | 90% of the values are at or below this one |
| STDEV.P(col), STDEV.S(col) | how spread out the values are (whole population, or a sample) |
| MIN, MAX | the two ends, where typing mistakes show up |

:::mistake
Averaging averages. The average of five city averages is not the average order, because a city with 10 orders weighs as much as one with 200. Iterate over the orders themselves.
:::

## Lock it in

:::cards
What is a semi-additive measure? :: A value you can add across products or places but not over time, such as stock, balances or headcount.
Closing stock pattern? :: CALCULATE(SUM(Stock[Units]), LASTDATE('Date'[Date])).
Which function finds the last date that has data? :: LASTNONBLANKVALUE.
What does USERELATIONSHIP do? :: Inside CALCULATE, it uses an inactive relationship instead of the active one for that calculation.
Average or median for a "typical" value? :: The median, when a few very large values pull the average up.
What does PERCENTILE.INC(Sales[Amount], 0.9) return? :: The amount that 90% of the lines do not exceed.
STDEV.P vs STDEV.S? :: P when you have the whole population, S when the data is a sample of it.
:::

:::explain The report shows "Units in stock 2026: 7,934" and the warehouse manager laughs. Explain the mistake and give two measures that would make sense.
---
SUM added the twelve month-end counts, so units that stayed on the shelf all year were counted twelve times. Stock is a snapshot and cannot be added over time. Two good measures are the closing stock, which keeps only the last date with CALCULATE and LASTDATE, and the average month-end stock, which uses AVERAGEX over the months.
:::
