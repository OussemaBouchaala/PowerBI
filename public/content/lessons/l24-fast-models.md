:::hook
The report was quick with one year of data. With five years and forty measures it takes nine seconds to open, and people go back to Excel. Speed is not luck: Power BI shows you exactly where the time goes, and the fix is usually removing something.
:::

## Find the slow part first

In Report view open **Optimize → Performance analyzer**, press **Start recording**, then **Refresh visuals**. For each visual you see:

- **DAX query**: time the model took to answer. If this is high, look at the measure or the model.
- **Visual display**: time to draw. If this is high, show fewer points or use a simpler visual.
- **Other**: mostly waiting for the other visuals. If this is high everywhere, the page has too many visuals.

:::check
? A visual shows DAX query 60 ms, Visual display 80 ms, Other 2,400 ms. What is the best first step?
- Rewrite its measure
* Reduce the number of visuals on the page
- Change the visual to a table
> "Other" is mostly time spent waiting in line behind other visuals. The measure and the drawing are already fast.
:::

You can copy the query of a slow visual, or open it in **DAX query view**, and test a better version of the measure there.

## Make the model smaller

Imported data is stored **column by column**, compressed. The size of a column depends mostly on how many **different values** it has. So:

1. **Remove columns nobody uses.** Long texts and unique codes cost the most.
2. **Remove rows nobody looks at**, such as years before the first comparison you need.
3. **Split date and time** into two columns. 365 days and 86,400 seconds compress well. Their combination does not.
4. **Reduce precision**: do you need the price with 6 decimals?
5. **Turn off Auto date/time**, which hides a calendar behind every date column.

:::predict Sales has 10 million rows. Which column takes the most space: City (5 values), OrderDate (730 values), or a unique OrderLineID (10 million values)?
---
**OrderLineID**, by far. City needs a dictionary of five words, and long runs of the same value compress to almost nothing. A unique column has nothing to compress. If no measure or relationship uses it, remove it.
:::

## Reduce the detail

If nobody looks below the month, load the sales **grouped by month, product and customer** (Group By in Power Query). Ten million rows may become a few hundred thousand.

:::mistake
Grouping too early. Once the detail is gone, "distinct customers per day" and "which orders?" can no longer be answered. Ask the readers first, or keep a detail table for drillthrough.
:::

## Write measures that do less

- Use **variables**, so the same number is computed once.
- Filter **columns**, not whole fact tables, inside CALCULATE.
- Iterate **dimensions or distinct values** when a measure is called inside an iterator.
- Prefer many-to-one, single-direction relationships.

:::dax by=Customer[City]
Slow way = CALCULATE([Total Sales], FILTER(Sales, Sales[Quantity] >= 3))
Fast way = CALCULATE([Total Sales], Sales[Quantity] >= 3)
:::

Both columns show the same numbers here. On 10 million rows, the first one reads the whole table for every cell.

## Calculation groups: one pattern, all measures

You have Sales, Cost, Profit and Orders, and each needs "year to date", "last year" and "growth". That is twelve extra measures. A **calculation group** (Model view → Calculation group) writes each pattern once:

```dax
YTD      = CALCULATE ( SELECTEDMEASURE (), DATESYTD ( 'Date'[Date] ) )
Last year = CALCULATE ( SELECTEDMEASURE (), SAMEPERIODLASTYEAR ( 'Date'[Date] ) )
```

**SELECTEDMEASURE()** stands for whatever measure the visual shows. Put the group on the columns of a matrix, or in a slicer, and every measure can be shown as current, YTD or last year.

:::check
? What must be true of the numbers in your visuals before calculation items apply to them?
- They must be calculated columns
* They must be explicit measures
- They must come from the same table
> Calculation items change measures. A column dropped on a visual (an implicit measure) is not affected, and Desktop stops you from creating new ones once the model has a calculation group.
:::

## Lock it in

:::cards
Which tool shows why a page is slow? :: Performance analyzer (Optimize tab): DAX query, visual display and other, per visual.
"Other" is high for every visual. What does it mean? :: The visuals wait for each other: too many on the page.
What makes a column expensive in an import model? :: Many different values (high cardinality), such as unique IDs, timestamps and long texts.
First thing to do with a model that is too big? :: Remove unused columns, then unneeded rows, then detail nobody uses.
Why split a date/time column in two? :: A date and a time have few different values each and compress well. Together they are almost unique.
What does a calculation group do? :: Applies a pattern such as YTD or last year to any measure, with SELECTEDMEASURE().
:::

:::explain A colleague says: "The report is slow, I will buy a bigger capacity." Which checks would you do first, and in which order?
---
I would record the page with Performance analyzer to see whether the time goes to queries, drawing or waiting. If it is waiting, I would remove visuals or split the page. If it is queries, I would look at the slowest measures for filters on whole fact tables and repeated calculations. Then I would reduce the model: unused columns, old rows, unique IDs and Auto date/time. Only if it is still slow would I pay for more capacity.
:::
