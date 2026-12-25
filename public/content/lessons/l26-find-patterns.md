:::hook
A chart shows what happened. The owner's next question is always "why?" or "what comes next?". Power BI has tools for both that need no DAX: groups, reference lines, forecasts, and visuals that search the data for you. They are quick, and quick to misread.
:::

## Groups, bins and clusters

- **Group**: select several bars with Ctrl, right-click, **Group data**. "Tunis and Nabeul" become "North" without touching the source. Good for a few categories you know.
- **Bins**: right-click a number or a date in the Data pane, **New group**, and set the bin size. Prices of 0 to 3,200 become steps of 500, and a column chart of the bins is a **histogram**.
- **Clusters**: on a scatter chart or a table, open the "..." menu and choose **Automatically find clusters**. Power BI puts similar points together, for example customers with many small orders and customers with a few big ones.

:::check
? You want to see how many orders fall between 0 and 100 TND, 100 and 200 TND, and so on. What do you create?
- A cluster
* Bins of 100 on the order amount column
- A group of cities
> Bins cut a number into equal steps. They work on columns, not on measures.
:::

:::mistake
Building important business categories as groups in a report. They exist only in that model, and nobody else sees the rule. If "North" matters to the company, add it in Power Query or in the source.
:::

## Reference lines and forecasts

Select a chart and open the **Analytics** pane (the magnifying glass). It can add:

- a **constant line**, such as the monthly target,
- **average, median, min, max or percentile** lines,
- a **trend line**,
- **error bars** that show a range around each value,
- a **forecast** on a line chart with one line and a date axis.

A forecast continues the pattern of the past. Set the **seasonality** yourself when you know it: 12 for monthly data with a yearly rhythm. The grey band is the **confidence interval**: with 95%, about 19 out of 20 values should fall inside, if the future behaves like the past.

:::predict Velo Tunis has two years of monthly sales with a peak every summer. Someone adds a forecast with no seasonality. What will it look like in July?
---
Too low. Without the 12-month rhythm the forecast draws an almost straight line and ignores the summer peak. Two years is also the bare minimum to see a yearly pattern, so the band will be wide. A forecast is a starting point for a discussion, not a promise.
:::

## Strange points and "explain the change"

- **Find anomalies** (Analytics pane, line chart with a date axis and one line) marks points outside the expected range. Click one to see possible explanations.
- **Analyze → Explain the increase**: right-click a point on a chart. Power BI tests your columns and shows which ones contributed most to the change.

An explanation is a **correlation**. "Sales of helmets explain 60% of the increase" says where the change is, not what caused it.

## Visuals that search for you

- **Key influencers** answers "what makes this value go up?". Example: what influences a customer to be in the Business segment? It ranks the factors and says how strong each one is.
- **Decomposition tree** splits a number step by step: Total Sales, by city, then by category. The bulb icon picks the split with the highest or lowest value for you.
- **Narrative visual** writes a text summary of the page that follows the filters. A version written by **Copilot** exists too.

**Copilot** can also suggest pages and write DAX. It needs a paid Fabric or Premium capacity and an administrator who switched it on. A Pro licence alone is not enough. Check its numbers against a visual you trust before you share them.

:::check
? The owner asks: "Split our margin loss. First show the worst city, then the worst category in that city." Which visual fits?
- Key influencers
* Decomposition tree
- Forecast
> The decomposition tree breaks one number down level by level, in the order you choose. Key influencers looks for factors that move a value.
:::

:::key
These tools find **where to look**. Before you act, confirm the finding with a simple chart and ask someone who knows the business.
:::

:::reveal What happened to Q&A?
Older courses teach the **Q&A visual**, where you type a question in plain language. Microsoft retires it at the end of December 2026 and points to Copilot instead, so do not build it into new reports.
:::

## Lock it in

:::cards
Group vs bin? :: A group joins categories you pick. A bin cuts a number or a date into equal steps.
What does "Automatically find clusters" do? :: It puts similar points of a scatter chart or table into groups.
Which chart can show a forecast? :: A line chart with one line and a continuous date axis.
What does a 95% confidence band mean? :: If the future behaves like the past, about 19 of 20 values fall inside it.
Key influencers vs decomposition tree? :: Key influencers ranks the factors that move a value. The tree splits a number level by level.
Does "Explain the increase" find the cause? :: No. It shows which columns contributed to the change, which is a correlation.
What does Copilot in Power BI need? :: A paid Fabric or Premium capacity and an administrator who enabled it.
:::

:::explain The forecast says sales will reach 30,000 TND in July, and the owner wants to order stock for exactly that amount. What do you tell them?
---
The forecast continues the pattern of only two years, so the honest answer is a range, not one number. I would show the band, set the seasonality to 12 months, and compare the forecast with last July. Then I would add what the data does not know, such as a new store or a promotion, and plan the order for a likely range.
:::
