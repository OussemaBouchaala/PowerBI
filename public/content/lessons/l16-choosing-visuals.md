:::hook
The same numbers can tell the owner "Tunis is twice as big as Sfax" in one second, or hide it inside a rainbow pie chart with 14 slices. Choosing a visual is not decoration: it decides whether the question gets answered.
:::

## Start from the question

Every visual answers a question. Name the question first, then pick the visual from what it **compares**:

| The question compares... | Use | Avoid |
|---|---|---|
| change **over time** | line chart (or column chart for few periods) | pie, bar |
| **categories** by size | bar chart (horizontal, sorted) | pie with many slices |
| **parts of a whole** (2-5 parts) | stacked bar, donut, 100% bar | pie with 10+ slices |
| **one number** | card / KPI visual | a table with one cell |
| exact values to look up | table or matrix | charts |
| relationship between two measures | scatter chart | two separate bar charts |
| geography | Azure Maps (only when location matters) | a map just because the data has cities |

:::key
**Bar charts for categories, line charts for time, cards for headlines, tables for lookups.** That rule covers most of a good report.
:::

:::check
? "Which product category brings the most revenue?" Best first visual?
- A pie chart with one slice per product
* A horizontal bar chart by category, sorted descending
- A line chart by category
> Lengths are easier to compare than angles, horizontal bars leave room for labels, and sorting answers "which is biggest" instantly. Lines imply a continuous axis such as time.
:::

## Bar vs column, line vs column

- **Bar** (horizontal) for categories, especially with long names or many items.
- **Column** (vertical) for a few time periods (quarters) or when the order is natural.
- **Line** for many time points: the slope shows the trend. Do not use a line between unrelated categories: the line suggests a continuity that is not there.

## Cards and KPIs

A **card** shows one number in big type: Total Sales, Orders, Margin %. A **KPI** visual adds a target and a trend. Put cards at the top left, where eyes land first.

:::predict A matrix shows 14 products × 24 months of sales. The owner asks "is our helmet business growing?". What would you add?
---
A **line chart** of [Total Sales] by 'Date'[YearMonth], filtered to Helmet (or with a product slicer). A 336-cell matrix contains the answer but hides it; the slope of a line shows growth at a glance. Keep the matrix for people who need exact numbers.
:::

:::mistake
Pie charts with many slices, 3D effects, dual axes with unrelated scales, and colours used as decoration. Use colour to **highlight** one thing (this year vs last year, the selected city) and keep the rest grey.
:::

## Tables that show the point

A matrix gives exact values but hides the pattern. **Conditional formatting** brings it back: in the Format pane, open **Cell elements** and add a background colour, data bars or icons, driven by a value or by a measure. Use one colour that gets darker, not a rainbow.

:::reveal When the answer is a paginated report
A Power BI report is made for exploring on a screen: a long table shows only what fits, and prints only that. When people need every row on paper or PDF, such as an invoice, a stock list or an account statement, build a **paginated report** in Power BI Report Builder. It lays rows out over as many pages as needed, with headers and footers.
:::

:::check
? Accounting wants a 40-page PDF of every order line each month, with a header on every page. What do you build?
- A table visual with a small font
* A paginated report
- A matrix with "expand all"
> Paginated reports are made for printing and exporting every row. A table visual prints only the rows visible on the page.
:::

## Building a visual in Desktop

Select a visual type in the **Visualizations** pane, then drag fields into its wells: **X-axis / Y-axis** (or Category / Values), **Legend**, **Tooltips**. Use the **Format** pane for titles, data labels and colours; and **Sort** (the "..." menu) to order bars by value. Measures go in values; dimension columns go on axes and legends.

## Lock it in

:::cards
Visual for change over time? :: Line chart (column chart for a few periods).
Visual for comparing categories? :: Horizontal bar chart, sorted.
Visual for a headline number? :: Card (or KPI with target and trend).
Visual for exact values? :: Table or matrix.
Visual for the relationship between two measures? :: Scatter chart.
Power BI report or paginated report? :: Power BI report to explore on screen. Paginated report to print or export every row, page by page.
When is a pie or donut acceptable? :: Parts of a whole with very few (2-5) slices.
:::

:::explain The owner wants "one page that tells me how the business is doing". Describe which four visuals you would put on it and why.
---
Cards at the top for Total Sales, Orders and Margin % (the headlines); a line chart of sales by month this year vs last year (trend); a sorted bar chart of sales by category or city (where the money comes from); and a small table of top products with sales and margin (exact values to act on). Slicers for year and city let the owner focus.
:::
