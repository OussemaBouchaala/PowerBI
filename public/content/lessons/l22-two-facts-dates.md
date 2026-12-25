:::hook
"We sold 130 jerseys this quarter. Did we have enough in stock?" Sales is one table, stock is another, and they have no column that fits together row by row. The answer is not to join them. It is to let them share the same dimensions.
:::

## Two facts, one set of dimensions

Velo Tunis has two fact tables with different grains:

- **Sales**: one row per order line, on any day.
- **Stock**: one row per product **per month end**.

Both have a ProductKey and a date, so both connect to **Product** and **Date**. A filter on Product[Category] then reaches both tables, and one matrix can show them side by side:

:::dax by=Product[Category] filter=Date[YearMonth]:2026-06
Units Sold = SUM(Sales[Quantity])
Units in Stock = SUM(Stock[Units])
:::

:::key
Never connect a fact table to another fact table. Connect each one to the **shared dimensions**, and put only dimension columns on axes and slicers.
:::

:::check
? You put Sales[ProductKey] on the rows of that matrix instead of a Product column. What happens to Units in Stock?
- It stays correct, because both tables have a ProductKey
* It shows the same total on every row
- It becomes an error
> A filter on a Sales column stays in Sales. Only a filter on the Product table travels to both facts.
:::

## Customers have no stock

:::dax by=Customer[City] filter=Date[YearMonth]:2026-06
Units Sold = SUM(Sales[Quantity])
Units in Stock = SUM(Stock[Units])
:::

:::predict Units Sold changes by city, but Units in Stock is the same on every row. Is the model broken?
---
No. Stock has no customer and no city, so a filter on Customer has no road to it. The repeated number is Power BI saying "this question makes no sense for this table". Leave that measure out of visuals about customers, or return blank when Customer is filtered.
:::

Before you add a fact table, write down which dimensions it has. Teams call this small table the **bus matrix**:

| | Product | Date | Customer |
|---|---|---|---|
| Sales | yes | yes | yes |
| Stock | yes | yes | no |
| Repairs | yes | yes | yes |

## Two dates in one fact

Each order line has an **OrderDate** and a **ShipDate**. Both point to the Date table, but only one relationship can be **active**. The other one is inactive: a dashed line in Model view.

There are two good solutions:

1. **One Date table.** Keep OrderDate active and write a measure for the other date with USERELATIONSHIP. You will do this in the DAX track. It works well when a few measures need the second date.
2. **Two date tables.** Load a second copy named Ship Date. Each copy has one active relationship, so readers can slice by order year and by shipping month in the same visual.

:::analogy
One Date table with two relationships is one door with two locks: you choose the key each time. Two date tables are two doors: both can be open together.
:::

:::check
? The manager wants a matrix with order months in rows and shipping months in columns. Which design allows it?
- One Date table with an inactive relationship
* Two date tables, one per role
- A relationship in both directions
> One table can only give one month per cell. Two role-playing tables can filter the same rows in two different ways.
:::

:::mistake
Making the second relationship active by deleting the first, or by creating a detour through another table. Every existing measure would silently change its meaning.
:::

## Compare actuals with targets

Targets are often set per month and category, while sales are per day and product. Relate Targets to the dimensions at the level where they exist:

- **Date**: store the first day of the month in Targets, and relate it to 'Date'[Date].
- **Category**: Product[Category] is not unique, so a small **Category** table (one row per category) must sit between. It filters Product and Targets.

Then hide the target below its own level, for example on daily rows, because nobody set a target per day.

## Lock it in

:::cards
How do you compare two fact tables? :: Relate both to shared dimensions and use dimension columns on the axes. Never relate the facts to each other.
A measure repeats the same total on every row. What does it mean? :: The column on the rows has no path to that measure's table.
What is a bus matrix? :: A small table that lists which dimensions each fact table has.
What is a role-playing dimension? :: One dimension used in several roles, such as Date for the order date and the shipping date.
Two ways to handle order date and ship date? :: One Date table with an inactive relationship and USERELATIONSHIP, or two date tables.
Targets are per category, Product has one row per product. How do you relate them? :: Through a Category table with one row per category that filters both.
:::

:::explain A colleague merged Stock into Sales on ProductKey "to have everything in one table", and Units in Stock is now far too high. Explain what happened and how to repair the model.
---
A product appears on many sales lines, so the merge copied each stock number onto every line that sold that product, and the sum counts it many times. I would keep Stock as its own fact table at its own grain (product and month end), relate it to Product and Date like Sales, and use columns of those dimensions in the visuals.
:::
