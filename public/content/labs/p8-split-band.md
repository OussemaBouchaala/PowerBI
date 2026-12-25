Two facts in one cell, and a label that depends on the price.

## Real example
A Location column holds "Tunis - Lac 1". **Split Column → By delimiter** with " - " gives City and District. A **conditional column** then adds a label from a rule:

```m
#"Split Column" = Table.SplitColumn(Source, "Location", Splitter.SplitTextByDelimiter(" - "), {"City", "District"}),
#"Added Zone" = Table.AddColumn(#"Split Column", "Zone", each if [City] = "Tunis" then "Capital" else "Region")
```

## Your mission
The price list writes the product and its size in one column, such as "Helmet / S". Split it, then add a **Band** column: "Premium" from 1,000 TND, "Mid" from 60 TND, otherwise "Budget".

## Steps
1. Promote headers.
2. Split Item into Product and Size.
3. Change Price to a number.
4. Add the Band column with an if ... then ... else formula.

## Done when
Five rows with Product, Size, Price and Band, and every band is right.

## Hints
- The delimiter has a space on both sides of the slash.
- Compare numbers with numbers: change the type of Price before you test it.
- if [Price] >= 1000 then "Premium" else if ... then ... else ...
