:::hook
The Sfax store exports its orders as a CSV where the first row is a title, numbers come in as text, and the city is typed by hand. You could fix it in Excel every week. Or you could fix it **once** in Power Query and let every refresh replay your fixes. That replay is the whole point of Power Query.
:::

## Get data, then transform

In Power BI Desktop, **Home → Get data** lists hundreds of connectors: Excel workbook, Text/CSV, Folder, SQL Server, SharePoint, Web, Dataverse and more. After you pick a file, the **Navigator** shows a preview. You then choose:

- **Load**: load the data as it is into the model, or
- **Transform data**: open the **Power Query Editor** first. Almost always choose this.

:::key
Every source file has surprises. Open Power Query first, look at the data, and only load it when it is clean.
:::

## Applied steps

Each action you take in the editor (promote headers, change a type, remove a column) adds an entry to the **Applied Steps** list on the right. The steps run top to bottom, each one working on the result of the previous one. Click any step to see the table **as it was at that point**.

:::analogy
Applied steps are a recipe card, not a cooked meal. Power BI keeps the recipe and the raw ingredients (the source). On every refresh it cooks the meal again from fresh ingredients, following the card.
:::

Behind the steps, Power Query writes code in the **M language**. You can see it in **Home → Advanced Editor**. For the Sfax file, a few clicks produce:

```m
let
    Source = Csv.Document(File.Contents("C:\VeloTunis\sfax.csv"), [Delimiter=",", Encoding=65001]),
    #"Promoted Headers" = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    #"Changed Type" = Table.TransformColumnTypes(#"Promoted Headers", {{"Quantity", Int64.Type}, {"UnitPrice", type number}})
in
    #"Changed Type"
```

Each line is one step. Each step's name is a variable, and each step's function takes the previous step as its first argument. You never have to write M to use Power Query, but reading it helps you understand and debug.

:::check
? You delete a step in the middle of the Applied Steps list. What can happen to the steps after it?
- Nothing, steps are independent
* They may break, because each step works on the output of the step before it
- Power Query re-records them automatically
> Steps are a chain. If a later step refers to a column that the deleted step created or renamed, it fails with "The column ... wasn't found".
:::

## Look at your data: profiling

Before cleaning, look. On the **View** tab, turn on:

- **Column quality**: % valid, % error, % empty for each column.
- **Column distribution**: count of distinct and unique values, with a mini histogram.
- **Column profile**: full statistics for the selected column.

:::mistake
By default, profiling uses only the **top 1,000 rows**. A column can look 100% valid while row 50,000 holds an error. Click "Column profiling based on top 1000 rows" in the status bar and switch to **entire data set** when it matters.
:::

## First two steps on almost every file

1. **Use first row as headers** (Home → Use First Row as Headers) when column names arrived as the first data row.
2. **Change type** for each column: whole number, decimal number, date, text. Power Query often adds a "Changed Type" step automatically; check it, because a guess made on the first rows can be wrong.

:::predict A column holds "120", "60" and "n/a". You change its type to Decimal Number. What happens to "n/a"?
---
It becomes an **Error** cell (DataFormat.Error), not a blank. You will learn to replace or remove errors in the next lesson. The row still loads, but the cell arrives **blank** in the model and Power BI only reports how many errors it met, so it is easy to miss.
:::

:::reveal What is query folding?
When the source is a database, Power Query tries to translate your steps into one SQL query so the database does the work. This is **query folding**. Right-click a step: if **View Native Query** is available, the step folds. Steps like filtering and removing columns usually fold; some custom steps break folding, and every step after them runs in Power BI instead. With files (Excel, CSV) there is nothing to fold to, so it does not apply.
:::

## Lock it in

:::cards
Load vs Transform data? :: Load sends the data to the model as it is. Transform data opens the Power Query Editor first: almost always choose this.
What are Applied Steps? :: The recorded list of transformations. They run in order on every refresh, each on the previous step's result.
What language does Power Query write? :: M. See it in Home → Advanced Editor.
What do column quality, distribution and profile show? :: % valid/error/empty; distinct and unique counts; full statistics for one column.
Default profiling sample? :: Top 1,000 rows. Switch to the entire data set in the status bar.
What is query folding? :: Translating Power Query steps into a native source query (e.g. SQL) so the source does the work.
:::

:::explain Explain to a colleague why "fix the file in Excel before loading it" is worse than fixing it in Power Query.
---
A manual fix in Excel has to be repeated on every new file and can be forgotten or done differently each time. A Power Query step is recorded once and replayed on every refresh, in the same order, and anyone can see exactly what was done in the Applied Steps list or the M code.
:::
