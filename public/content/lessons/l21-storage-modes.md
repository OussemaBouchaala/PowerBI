:::hook
Velo Tunis now has a web shop. Its orders sit in a SQL database with 40 million rows, and the manager wants "live numbers". Should Power BI copy that data, or ask the database every time someone opens the report? That choice decides how fast the report is, how fresh it is, and what you can do in it.
:::

## Copy the data, or ask the source?

- **Import** copies the data into the model. Visuals are fast and every DAX function works, but the numbers are as old as the last refresh.
- **DirectQuery** leaves the data in the source. Every visual sends a query, so numbers are current, but each click waits for the database and some features are limited.

:::analogy
Import is a photo of the shelf: quick to look at, and as old as the moment you took it. DirectQuery is phoning the shop for every question: always current, and as slow as the person who answers.
:::

:::key
Start with **Import**. Choose DirectQuery only when the data is too big to copy, or must be current to the minute, **and** the source is fast.
:::

:::check
? The owner wants yesterday's sales every morning. The source is a 2-million-row SQL table. Which mode?
* Import, with a refresh every night
- DirectQuery, because the source is a database
- DirectQuery, because the data changes every day
> Two million rows fit easily in memory, and a nightly copy is fresh enough. Import gives faster visuals and all of DAX.
:::

## Dual, composite and Direct Lake

The mode is set **per table** (Model view → Advanced → Storage mode), so you can mix:

- A **composite model** has tables in different modes, for example a DirectQuery sales table and imported targets.
- **Dual** is for dimensions in such a model: the table acts as imported or as DirectQuery, whichever is better for the query. A Date table used by both kinds of facts is the usual case.
- **Direct Lake** reads tables stored in Microsoft Fabric's OneLake without copying them first. It is close to Import speed, and it needs a Fabric capacity.

:::mistake
Switching a table to Import "to try it". In Power BI Desktop, a DirectQuery table can become Import or Dual, but it cannot go back. Save a copy of the file first.
:::

## Use a shared semantic model

Someone may have built the model already. In **Home → OneLake catalog** choose a published **semantic model**: your file then holds only report pages, with a **live connection** to the tables and measures of that model. You can add your own measures, but not change its tables.

To do this you need the **Build** permission on the model. The gain: "Total Sales" is defined once for the whole company.

:::predict Five analysts each import the sales table and write their own Total Sales. What goes wrong within a few months?
---
Their numbers drift apart: one removes returns, one keeps them, one refreshes on Mondays only. Meetings are then spent on "whose number is right?". One shared, endorsed model gives everyone the same tables, measures and refresh, and each analyst keeps the freedom to design pages.
:::

## Parameters: change the source in one place

A file path or a server name appears in the first step of many queries. A **parameter** (Home → Manage parameters) stores it once:

```m
Source = Sql.Database(ServerName, DatabaseName)
```

Change `ServerName` from the test server to the real one, and every query follows. After publishing, you can edit the value in the semantic model's settings, without opening Desktop. Two special parameters, `RangeStart` and `RangeEnd`, switch on incremental refresh.

:::check
? Your report was built on `C:\VeloTunis\`, and the files now live in another folder. Six queries use the path. What is the best fix?
- Edit the first step of the six queries
* Create a Folder parameter, use it in the six queries, and change its value
- Import the six files again
> The next move is then one change instead of six. If only the same file moved, Transform data → Data source settings can also change its path.
:::

## Credentials, privacy and nested data

- **Credentials** belong to the data source, not to the query. Change them in **Transform data → Data source settings**, and enter them again in the service after publishing.
- **Privacy levels** (Private, Organizational, Public) tell Power Query which sources may be combined. Without them it could send values from one source to another inside a query.
- **Nested data**: a web API returns **JSON**, which arrives as lists and records. Use **To Table**, then the expand button, until you see plain columns.

:::reveal What a JSON answer looks like in Power Query
`{"order": 5001, "customer": {"name": "Amira", "city": "Tunis"}, "lines": [{"sku": "HEL", "qty": 2}]}` becomes one row with a number, a **Record** (customer) and a **List** (lines). Expanding the record adds columns. Expanding the list adds rows: one per order line.
:::

## Lock it in

:::cards
Import: main advantage and main limit? :: Fast visuals and full DAX, but the data is only as fresh as the last refresh.
When is DirectQuery the right choice? :: The data is too big to copy or must be current to the minute, and the source answers fast.
What is a composite model? :: A model whose tables use different storage modes, for example DirectQuery facts with imported targets.
What is Dual storage for? :: Dimensions of a composite model: they act as Import or DirectQuery depending on the query.
What does a live connection to a semantic model give you? :: The tables and measures of a published model, without copying it. You add report pages and your own measures.
Which permission lets you build reports on a shared model? :: Build.
What is a Power Query parameter good for? :: Storing a path, a server or a date once, and changing it in one place, also after publishing.
Power Query shows Record and List cells. What do you do? :: Expand them: a record adds columns, a list adds rows.
:::

:::explain The web shop has 40 million order lines in a fast SQL database. The manager wants today's orders on a wall screen, and analysts want ten years of history by product. Which storage modes would you propose, and why?
---
I would import the history, because analysts filter and compare a lot and need fast visuals, and refresh it incrementally so only recent days are reloaded. For the wall screen I would use a DirectQuery table that holds only today's orders, with automatic page refresh. The dimensions shared by both, such as Date and Product, would be Dual, so each query uses the faster path.
:::
