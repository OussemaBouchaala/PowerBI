:::hook
Velo Tunis sells bikes, helmets and jerseys in five cities. Every Monday the owner gets three Excel files by email, copies them into one sheet, fixes the city names by hand, and builds the same pivot table again. It takes two hours, and nobody trusts the numbers. **Power BI** turns those two hours into a report that refreshes itself. This course teaches you to build it, step by step, on the data of Velo Tunis, a made-up shop chain.
:::

## The four jobs Power BI does

Every Power BI report goes through the same four stages. Learn their names now: the rest of the course (and the PL-300 exam) is organised around them.

1. **Get and prepare data** with **Power Query**: connect to Excel, CSV, databases or web APIs, then clean and shape the data. Every click is recorded as a step, so next week's refresh repeats it for you.
2. **Model** the data: load tables, connect them with **relationships**, and add **measures** written in **DAX** (Data Analysis Expressions).
3. **Visualize and analyze**: drag fields onto **visuals** (charts, tables, cards), add slicers and filters, and look for the story.
4. **Share and secure**: publish to the **Power BI service** (app.powerbi.com), schedule refresh, share through workspaces and apps, and control who sees which rows.

:::analogy
Think of a restaurant. Power Query is the kitchen prep (washing, cutting, portioning). The model is the recipe book that says how ingredients combine. The report is the plated dish. The service is the dining room where guests are seated, some at private tables.
:::

:::check
? The city names in a file are spelled "tunis", "Tunis " and "TUNIS". Where should you fix that?
- In each chart, by renaming the labels
* In Power Query, once, as a recorded step
- In DAX, with a measure
> Clean data as early as possible. A Power Query step runs again on every refresh, so the fix is never lost.
:::

## The tools you will meet

| Tool | What it is |
|---|---|
| **Power BI Desktop** | Free Windows app where you build: Power Query, model, DAX and report pages. |
| **Power BI service** | The website where reports are published, shared, refreshed and secured. |
| **Power BI Mobile** | Apps that show published reports on a phone. |
| **On-premises data gateway** | A small service that lets the cloud refresh data that lives on your own network. |

Desktop has five views on its left edge. You will live in the first three: **Report** (pages and visuals), **Table** (the loaded data) and **Model** (tables and relationships). The other two are for checking and scripting: **DAX query view** runs DAX queries, and **TMDL view** shows the model as text. Power Query opens in its own window from **Home → Transform data**.

:::key
Desktop is where you **build**; the service is where people **consume**. A report built in Desktop is a `.pbix` file (or a folder in the newer project format) until you publish it.
:::

## Meet the Velo Tunis model

You will use the same small model all through the course. Two tables hold what happened, and three describe it:

- **Sales**: one row per order line: OrderID, OrderDate, ShipDate, CustomerKey, ProductKey, Quantity, UnitPrice, UnitCost.
- **Stock**: units in stock per product on the last day of each month: Date, ProductKey, Units.
- **Product**: ProductKey, Product, Category (Bikes, Accessories, Clothing, Components), Color, ListPrice, StandardCost.
- **Customer**: CustomerKey, Customer, City (Tunis, Sfax, Sousse, Bizerte, Nabeul), Segment (Retail, Business).
- **Date**: one row per day of 2025 and 2026, with Year, Quarter, Month, MonthNum and YearMonth.

This platform runs real DAX on that model, in your browser. The block below creates a calculated column and a measure, then shows the measure by product category, the way a matrix visual would. Change something, press **Run**, and click a number to see where it comes from.

:::dax by=Product[Category]
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
:::

:::predict The matrix above has a Total row at the bottom. Is it calculated by adding the four category rows, or separately?
---
**Separately.** Power BI evaluates the measure once more with no category filter. For SUM the result is the same as adding the rows, but for averages, ratios and distinct counts it is not. You will see why in the DAX track, and it is one of the most important ideas in Power BI.
:::

## How this course works

Follow the roadmap from top to bottom. Each lesson is split into short parts: read one, answer the question, press **Continue**. After a lesson come its **labs**, where you practise in a small Power Query editor, a model designer, a DAX editor or a visual builder, and a checker tells you what is wrong. The flashcards of a finished lesson join your **Review** deck and come back just before you would forget them. Each track ends with an exam in the style of PL-300, and a full mock exam closes the course.

:::mistake
Jumping straight to DAX formulas. Most "DAX problems" are really data-preparation or modeling problems. Follow the order of the tracks, even if you are tempted to skip ahead.
:::

## Lock it in

:::cards
What are the four stages of a Power BI solution? :: Get and prepare data (Power Query), model (relationships + DAX), visualize and analyze, share and secure (service).
Where do you clean data in Power BI? :: In Power Query (Home → Transform data). Each change is a recorded, repeatable step.
What is DAX? :: Data Analysis Expressions, the formula language for measures, calculated columns and calculated tables.
Desktop vs service? :: Desktop (free, Windows) is for building. The service (app.powerbi.com) is for publishing, sharing, refreshing and securing.
What does the on-premises data gateway do? :: It lets the Power BI service refresh data stored on your own network (files, SQL Server, etc.).
:::

:::explain In your own words, explain to the Velo Tunis owner why a Power BI report saves more time than the weekly Excel copy-paste, naming at least two of the four stages.
---
Today the owner repeats the same cleaning and pivoting by hand every week. In Power BI, the cleaning is recorded once as Power Query steps and replayed on every refresh; the model and measures define the numbers once, so everyone gets the same answer; and the published report refreshes on a schedule, so Monday's numbers are ready without anyone touching Excel.
:::
