:::hook
Your YoY % measure works but nobody (including you, next month) can read it: the same CALCULATE appears three times. Professional DAX is short, readable and safe: it names intermediate results, never divides by zero, and replaces nested IFs with SWITCH.
:::

## VAR and RETURN

Variables store a value once and name it:

:::dax by=Product[Category] filter=Date[Year]:2026
Total Sales = SUM(Sales[Amount])
YoY % =
VAR Current = [Total Sales]
VAR LastYear = CALCULATE([Total Sales], SAMEPERIODLASTYEAR('Date'[Date]))
RETURN
    DIVIDE(Current - LastYear, LastYear)
:::

Variables are evaluated **once**, in the context where they are defined, then reused. That makes measures faster and easier to debug: temporarily `RETURN LastYear` to see an intermediate value.

:::check
? VAR Sales = [Total Sales] RETURN CALCULATE(Sales, ALL(Product)). On the Bikes row, what is returned?
* Bike sales: the variable was already computed in the Bikes context
- All products' sales
- An error
> A variable holds a value, not a formula. CALCULATE cannot change it after the fact. To recompute in a new context, put the measure itself inside CALCULATE.
:::

## DIVIDE, never /

`DIVIDE(a, b)` returns blank (or an alternate result you pass as a third argument) when b is zero or blank. The `/` operator returns Infinity or NaN errors that break visuals.

:::dax by=Customer[City]
Total Sales = SUM(Sales[Amount])
Bike Sales = CALCULATE([Total Sales], Product[Category] = "Bikes")
Clothing Sales = CALCULATE([Total Sales], Product[Category] = "Clothing")
Bikes per Clothing TND = DIVIDE([Bike Sales], [Clothing Sales])
:::

## SWITCH(TRUE(), ...) instead of nested IF

SWITCH compares an expression with a list of values. With TRUE() as the expression, it returns the result of the **first condition that is true**, which reads like a lookup table:

:::dax
Product[Price Band] =
SWITCH(
    TRUE(),
    Product[ListPrice] >= 1000, "Premium",
    Product[ListPrice] >= 60, "Mid",
    "Budget"
)
:::

:::mistake
Ordering conditions from smallest to largest: `ListPrice >= 60` first would catch the 3,200 TND bike as "Mid". SWITCH(TRUE()) stops at the first match, so put the most specific condition first.
:::

## RANKX

RANKX(table, expression) evaluates the expression for each row of the table and returns the position of the current value. Iterate over **ALL** values, so the rank compares with every product, not only the one in the current row:

:::dax by=Product[Product]
Total Sales = SUM(Sales[Amount])
Product Rank = RANKX(ALL(Product[Product]), [Total Sales])
:::

:::predict What would Product Rank show on every row if you wrote RANKX(VALUES(Product[Product]), [Total Sales])?
---
**1 on every row.** On each matrix row, VALUES(Product[Product]) contains only that row's product, so the product is compared with itself. ALL removes the row's filter so the ranking table holds every product.
:::

:::reveal Hide the rank on the Total row
On the Total row no product is selected, so the rank shows 1, which means nothing. Test the level first: `IF(ISINSCOPE(Product[Product]), RANKX(ALL(Product[Product]), [Total Sales]))`. ISINSCOPE is true only on rows grouped by that column.
:::

:::reveal Formatting and organising measures
Give every measure a format (Measure tools → Format: currency, percentage, decimals), a description, and a **display folder**. Many teams keep measures in an empty "_Measures" table so they are not scattered across fact tables. Comments start with `//` or `--`.
:::

## Lock it in

:::cards
Why use VAR? :: Name and reuse a value: computed once, more readable, easy to debug by returning a variable.
Can CALCULATE change a variable's value? :: No. A variable is evaluated once where it is defined.
DIVIDE vs /? :: DIVIDE returns blank (or an alternate result) on division by zero or blank; / returns an error value.
Pattern for banding? :: SWITCH(TRUE(), cond1, result1, cond2, result2, else).
Order of SWITCH(TRUE()) conditions? :: Most specific first: the first true condition wins.
Rank pattern? :: RANKX(ALL(Dim[Column]), [Measure]).
:::

:::explain Rewrite in words (or DAX) a measure that shows "Growth" when YoY % > 10%, "Flat" between -10% and 10%, and "Decline" otherwise, using VAR and SWITCH.
---
VAR Growth = [YoY %] RETURN SWITCH(TRUE(), ISBLANK(Growth), BLANK(), Growth > 0.1, "Growth", Growth >= -0.1, "Flat", "Decline"). The variable computes YoY % once; SWITCH(TRUE()) checks conditions from most specific to least and returns the first that matches, with blank kept as blank.
:::
