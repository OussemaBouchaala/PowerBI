:::hook
You click "Bikes" in a bar chart and every other visual on the page changes. Nothing was recalculated in Excel, no filter was typed. What just happened is the single most important mechanism in Power BI: the **filter context**. Today you learn to see it.
:::

## Visuals are questions

A visual is a question asked of the model. A bar chart with **Product[Category]** on the axis and **[Total Sales]** as the value asks: "for each category, what is Total Sales?" Power BI answers it by evaluating the measure once **per bar**, each time with a different filter: Category = Bikes, then Category = Accessories, and so on.

:::dax by=Product[Category]
Total Sales = SUM(Sales[Amount])
Total Quantity = SUM(Sales[Quantity])
:::

Change the grouping to cities: same measures, different question.

:::dax by=Customer[City]
Total Sales = SUM(Sales[Amount])
Total Quantity = SUM(Sales[Quantity])
:::

:::key
A measure is a formula without a fixed answer. Its result depends on the **filters around it**: the row of the matrix, the slicers, the page filters, and what the user clicked.
:::

## Where filters come from

The filter context of one number on a page is the combination of:

- the **row and column headers** of a matrix (or the bar of a chart),
- **slicers** on the page,
- the **Filters pane**: filters on this visual, on this page, or on all pages,
- **cross-filtering** from a click on another visual.

:::check
? A card shows [Total Sales]. The page has a slicer set to Year = 2026, and the user clicked the "Sfax" bar in a city chart. Which filters does the card's number use?
- Only Year = 2026, because cards ignore clicks
- None, a card always shows the grand total
* Year = 2026 and City = Sfax
> By default, a click on one visual cross-filters the other visuals on the page, so the card sees the slicer and the click. You can change that with Format → Edit interactions.
:::

Here is a small report page to try it on. Pick a year, then click a bar or a month, and watch which numbers move.

:::report
:::

Click **Bikes**: the cards and the months change, and the category chart keeps all its bars, because a visual is never filtered by its own selection.

## Totals are not sums

The Total row of a matrix is evaluated **with no filter on the rows' column**. It is a separate calculation, not an addition of the visible rows. For a sum that changes nothing. For a distinct count it changes a lot:

:::dax by=Product[Category]
Customers Who Bought = DISTINCTCOUNT(Sales[CustomerKey])
Lines = COUNTROWS(Sales)
:::

:::predict The four category rows add up to 80 customers. Why does the Total row say 20?
---
Velo Tunis has 20 customers, and each of them bought something in all four categories. A customer counts once **in each row**, but only once in the total, because the total answers "how many different customers bought anything?". The Lines column does add up, because an order line belongs to a single category. Never "fix" a total in Excel: find out which question it answers.
:::

:::mistake
Exporting a visual to Excel and summing the column to "check" the total. For averages, ratios, distinct counts and many business rules, the correct total is not the sum of the rows.
:::

## Lock it in

:::cards
What is the filter context? :: The set of filters active when a measure is evaluated: matrix row/column headers, slicers, Filters-pane filters and cross-filtering from other visuals.
How does a bar chart compute its bars? :: It evaluates the measure once per bar, each time filtering on that bar's value.
How is a matrix Total row computed? :: By evaluating the measure again without the row filter, not by adding the rows.
Where do you change how a click on one visual affects another? :: Format → Edit interactions (filter, highlight or none).
What are the three levels of the Filters pane? :: Filters on this visual, on this page, and on all pages.
:::

:::explain Explain why the Total of a "distinct customers" column can be smaller than the sum of the rows above it.
---
Each row counts distinct customers under its own filter, so one customer who appears under several rows is counted in each of them. The total is evaluated without that row filter, so the customer is counted once. The total answers a different question than "add the rows".
:::
