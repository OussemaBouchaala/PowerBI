:::hook
"Sales year to date" and "same month last year" are the most requested numbers in any business. They need one thing your Sales table cannot give you: a **complete calendar**, with every day present, even days without sales.
:::

## Why Sales[OrderDate] is not enough

Sales[OrderDate] only holds days when something was sold. Time intelligence needs to step back exactly one year, or run from January 1 to today, which requires every day to exist. It also needs attributes like Year, Quarter, Month and a month **number** to sort by.

So you build a **Date dimension**: one row per day, no gaps, covering full years of your data.

## Building it

In DAX (Modeling → New table):

```dax
Date =
ADDCOLUMNS (
    CALENDAR ( DATE ( 2025, 1, 1 ), DATE ( 2026, 12, 31 ) ),
    "Year", YEAR ( [Date] ),
    "Quarter", "Q" & QUARTER ( [Date] ),
    "MonthNum", MONTH ( [Date] ),
    "Month", FORMAT ( [Date], "MMM" ),
    "YearMonth", FORMAT ( [Date], "YYYY-MM" )
)
```

`CALENDARAUTO()` can scan the model for the date range instead. You can also build the table in Power Query, or load one from a data warehouse.

:::check
? Your sales start on 2025-03-14 and end on 2026-11-02. Which date range should the date table cover?
- 2025-03-14 to 2026-11-02, exactly the data
* 2025-01-01 to 2026-12-31, full calendar years
- Only the days that have sales
> Time intelligence functions expect complete years. Start on January 1 and end on December 31 (or your fiscal year boundaries).
:::

## Mark as date table

Select the table, then **Table tools → Mark as date table**, and choose the Date column. Power BI checks it: one row per day, no blanks, no gaps. Marking tells DAX "this is the calendar", which makes time intelligence functions behave correctly.

Then create a relationship Sales[OrderDate] → 'Date'[Date] (many-to-one, single).

:::key
One marked date table, related to the date columns of your facts, and **turn off Auto date/time** (File → Options → Current file → Data load). Auto date/time creates a hidden date table for every date column, which bloats the model and gives you inconsistent hierarchies.
:::

## Sort Month by MonthNum

Text months sort alphabetically: Apr, Aug, Dec... Select 'Date'[Month], then **Column tools → Sort by column → MonthNum**. Now every visual shows Jan → Dec. The sandbox already does this for you:

:::dax by=Date[Month] filter=Date[Year]:2026
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
Days = COUNTROWS('Date')
:::

:::predict In the matrix above, "Days" shows the number of days per month. If you used Sales[OrderDate] as the axis instead of 'Date'[Month], how would "Days" behave?
---
Sales[OrderDate] lives in the fact table, and filters on Sales do **not** flow to 'Date' (the relationship goes Date → Sales). Every row would show the same number: all 365 days of 2026. Always put attributes from the **dimension** on axes and slicers.
:::

:::mistake
Using a date column with a time part (2026-05-03 14:32). It will not match the date table's midnight dates, and the relationship silently drops rows. Change the type to **Date** (not Date/Time) in Power Query.
:::

## Lock it in

:::cards
Why do you need a date table? :: Time intelligence needs a complete calendar (every day, full years) plus attributes like Year and Month.
Two DAX functions that generate dates? :: CALENDAR(start, end) and CALENDARAUTO().
What does "Mark as date table" do? :: Tells DAX which table and column form the calendar, after validating it (unique, no gaps, no blanks).
Why turn off Auto date/time? :: It creates a hidden date table per date column, bloating the model and fragmenting hierarchies.
How do you make months sort Jan → Dec? :: Sort the Month column by MonthNum (Column tools → Sort by column).
Common cause of missing rows after relating dates? :: The fact column holds date/time values; convert it to Date.
:::

:::explain Explain why slicing by 'Date'[Year] and slicing by YEAR(Sales[OrderDate]) can give different results for a "days" or "customers" measure.
---
'Date'[Year] is in the dimension, so its filter flows through the relationship to Sales and also filters the Date table itself. A year computed from Sales[OrderDate] only filters Sales; it cannot filter the Date table or other facts, so measures that count days or use time intelligence ignore it. Slicers and axes should come from the dimension.
:::
