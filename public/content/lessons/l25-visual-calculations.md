:::hook
"Add a running total and the change from the month before." With measures, that means two time-intelligence formulas and thinking about filter context. With a **visual calculation** you write it next to the visual, and it works on the numbers you already see.
:::

## A formula that lives in the visual

Select a visual, then **Home → New visual calculation**. A small matrix with the data of the visual opens, and you write a formula that refers to its columns:

```dax
Running total = RUNNINGSUM ( [Total Sales] )
```

| Month | Total Sales | Running total |
|---|---|---|
| Jan | 4,441.5 | 4,441.5 |
| Feb | 18,734.5 | 23,176 |
| Mar | 10,883 | 34,059 |

:::analogy
A measure asks the warehouse for every cell. A visual calculation works on the printed page: it can only use the numbers on it, but adding them up is easy.
:::

:::key
A measure is computed from the **model**, for each filter context. A visual calculation is computed from the **results in the visual**, after they are aggregated. It is stored on that visual only.
:::

## The functions to know

| Function | Does |
|---|---|
| RUNNINGSUM([Total Sales]) | adds up from the first row to this one |
| MOVINGAVERAGE([Total Sales], 3) | average of this row and the two before |
| PREVIOUS([Total Sales]) | value of the row before |
| FIRST([Total Sales]), LAST([Total Sales]) | value of the first or last row |
| COLLAPSE([Total Sales], ROWS) | value of the level above, for a share of the parent |

So the change from the month before is:

```dax
Change = [Total Sales] - PREVIOUS ( [Total Sales] )
```

Most of these take an **axis** (ROWS or COLUMNS) that says in which direction to move, and a **reset** that starts again at each year or category. The **fx** menu offers ready templates for the common ones.

:::check
? A matrix has months in rows and years in columns. Which formula gives the change from the month before?
* [Total Sales] - PREVIOUS([Total Sales], ROWS)
- [Total Sales] - PREVIOUS([Total Sales], COLUMNS)
- [Total Sales] - FIRST([Total Sales])
> ROWS moves down the months. COLUMNS would compare with the previous year, and FIRST with the first month.
:::

## The same result with a measure

The measure version needs the date table and a changed filter context. Run it and compare it with the table above:

:::dax by=Date[Month] filter=Date[Year]:2026
Total Sales = SUM(Sales[Amount])
Running total = CALCULATE([Total Sales], DATESYTD('Date'[Date]))
Change = [Total Sales] - CALCULATE([Total Sales], DATEADD('Date'[Date], -1, MONTH))
:::

:::predict The January row shows a "Change" here, although a visual calculation would compare it with nothing. Why?
---
The measure goes back to the **model** and finds December 2025, which the visual does not show. PREVIOUS only sees the rows of the visual: January is the first one, so there is no row before it and the change is the full value of January. If you need numbers from outside the visual, write a measure.
:::

## Which one should you use?

| You need | Use |
|---|---|
| a number for one visual: running total, rank, share, difference from the row before | visual calculation |
| the same number in several visuals or reports | measure |
| data the visual does not show (last year, all categories) | measure |
| a value to slice or group by | calculated or Power Query column |

You can **hide** a column that only feeds the calculation, with the eye icon in the visual calculation window.

:::mistake
Rebuilding the same visual calculation in ten visuals. When the definition changes, you must find all ten. As soon as a number appears twice, make it a measure.
:::

## Lock it in

:::cards
What does a visual calculation work on? :: The aggregated results already in its visual, not the model.
Where is a visual calculation stored? :: On the visual. Other visuals cannot use it.
Running total as a visual calculation? :: RUNNINGSUM([Total Sales]).
Change from the row before? :: [Total Sales] - PREVIOUS([Total Sales]).
What does the axis argument ROWS or COLUMNS do? :: It sets the direction in which the calculation moves through the visual.
When must you use a measure instead? :: When several visuals need the number, or it needs data that the visual does not show.
:::

:::explain Your manager wants a 3-month moving average on one line chart, and "sales last year" on every page. Which one is a visual calculation, which one is a measure, and why?
---
The moving average is needed on one chart and uses only the months shown there, so a visual calculation with MOVINGAVERAGE is the simplest choice. Sales last year is used on every page and needs dates the visuals do not show, so it must be a measure with SAMEPERIODLASTYEAR, defined once in the model.
:::
