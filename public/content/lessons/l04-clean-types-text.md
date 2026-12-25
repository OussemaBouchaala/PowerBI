:::hook
"amira ben salah", "AMIRA BEN SALAH " and "Amira Ben Salah" are one customer to you and three customers to Power BI. Bad text, wrong types and conversion errors are the reason most first reports show wrong numbers. This lesson gives you the cleaning toolkit.
:::

## Data types come first

Every column has a type. The type decides what you can do with it: you cannot sum text, and a date stored as text will not work with a date table.

| Type in Power Query | M code | Use for |
|---|---|---|
| Whole number | `Int64.Type` | IDs, quantities |
| Decimal number | `type number` | prices, amounts |
| Fixed decimal number | `Currency.Type` | money, 4 decimals max |
| Date | `type date` | order dates |
| Text | `type text` | names, codes |

:::key
Set types **explicitly** in a step you control. A type of "Any" (the ABC123 icon) means Power Query does not know, and the model will treat the column as text.
:::

:::mistake
Changing type before cleaning. If "1 200,50" or "n/a" sits in a number column, the type change creates **errors**. Replace bad values first, then change the type.
:::

## Text tools

Select a column, then **Transform → Format**:

- **Trim** removes spaces at the start and end ("Tunis " becomes "Tunis").
- **Clean** removes invisible control characters (line breaks from copy-paste).
- **lowercase / UPPERCASE / Capitalize Each Word** fix casing (`Text.Lower`, `Text.Upper`, `Text.Proper`).

**Replace Values** (Transform tab, or right-click) swaps one value for another, e.g. "Biz" → "Business". On text columns it replaces matching text inside the cell; on other types it replaces whole values.

:::check
? A Customer column has "Amira Ben Salah" and "amira ben salah". You click Remove Duplicates on that column. How many rows remain for Amira?
- One, Power Query ignores case
* Two, because Remove Duplicates is case-sensitive
- Zero, both are removed
> Table.Distinct compares text exactly, so different casing means different values. Fix the casing (Capitalize Each Word) **before** removing duplicates.
:::

## Rows you don't want

- **Remove Rows → Remove Blank Rows**: drops rows where every cell is empty or null.
- **Remove Rows → Remove Top Rows**: drops title lines above the real header.
- **Filter** (the arrow on a column header): keep only rows that meet a condition, e.g. Quantity > 0. In M it is `Table.SelectRows(..., each [Quantity] > 0)`.
- **Remove Duplicates** on selected columns keeps one row of each duplicate group, normally the first. Do not rely on a sort step just before it to choose which one.

:::mistake
Leaving "Helmet" and "HELMET" in a key column. Power Query sees two different values, but the model ignores case and sees a duplicate, so the relationship is refused. Fix the casing of keys in Power Query.
:::

## Errors and nulls

An **Error** cell means a step failed for that cell, for example converting "n/a" to a number. A **null** means "no value". They are different:

- Fix the cause: **Replace Values** on the source text before the type change, or
- **Remove Errors** (right-click the column) to drop rows whose cell is an error, or
- **Replace Errors** to put a default value in place.

:::predict After "Changed Type", the Price column shows 2 errors out of 500 rows. You add "Remove Errors". Next month the supplier sends a file where 300 rows have "N/A". What happens?
---
The refresh succeeds silently and **300 rows disappear**. Remove Errors is convenient but can hide a data problem. Prefer fixing known bad values (Replace "N/A" with null) and keep an eye on the column quality, or keep the error rows in a separate check query.
:::

## Fill down

Exported reports often show a category only on its first row and leave the cells below empty. **Transform → Fill → Down** copies the last value into the **null** cells below it (`Table.FillDown`). A cell that holds an empty text is not null and stays empty: if nothing happens, first replace the empty text with null.

:::reveal Where do these steps show up in M?
```m
#"Trimmed Text" = Table.TransformColumns(#"Promoted Headers", {{"Customer", Text.Trim, type text}}),
#"Replaced Value" = Table.ReplaceValue(#"Trimmed Text", "Biz", "Business", Replacer.ReplaceText, {"Segment"}),
#"Removed Errors" = Table.RemoveRowsWithErrors(#"Changed Type", {"Price"}),
#"Filled Down" = Table.FillDown(#"Removed Errors", {"Category"})
```
:::

## Lock it in

:::cards
Trim vs Clean? :: Trim removes leading and trailing spaces; Clean removes non-printable control characters.
Why replace bad values before changing type? :: A type change turns unconvertible text into Error cells.
Is Remove Duplicates case-sensitive? :: Yes. Fix the casing first.
Error vs null? :: Error = a step failed on that cell; null = no value.
What does Fill Down do? :: Copies the last value into the null cells below it. Replace empty text with null first.
What does the ABC123 icon mean? :: Type Any: the type is not set. Set it explicitly.
:::

:::explain You inherit a query whose last step is "Removed Errors" on every column. Explain the risk and what you would do instead.
---
Remove Errors drops whole rows silently, so a new bad value in the source makes rows (and money) disappear without anyone noticing. I would find which values cause the errors, replace those known values before the type change, and let unexpected errors surface (or route them to a check query) so the data problem is visible.
:::
