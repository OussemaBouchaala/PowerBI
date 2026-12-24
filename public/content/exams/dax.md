? Which measure returns each category's share of all categories, ignoring the category filter?
- DIVIDE([Total Sales], SUM(Sales[Amount]))
* DIVIDE([Total Sales], CALCULATE([Total Sales], ALL(Product)))
- DIVIDE([Total Sales], CALCULATE([Total Sales], Product[Category]))
- [Total Sales] / COUNTROWS(Product)
> ALL(Product) removes the category filter for the denominator.

? Customer[Spend] = SUM(Sales[Amount]) as a calculated column shows the same value on every row. How do you fix it?
- Use SUMX(Sales, Sales[Amount])
* Use CALCULATE(SUM(Sales[Amount]))
- Use RELATED(Sales[Amount])
- Use VALUES(Sales[Amount])
> CALCULATE performs context transition, so each customer row becomes a filter.

? You need sales for the same period last year. Which expression is correct?
* CALCULATE([Total Sales], SAMEPERIODLASTYEAR('Date'[Date]))
- CALCULATE([Total Sales], SAMEPERIODLASTYEAR(Sales[OrderDate]))
- [Total Sales] - 365
- TOTALYTD([Total Sales], 'Date'[Year] - 1)
> Time intelligence takes the marked date table's date column.

? Which function returns blank instead of an error when dividing by zero?
- /
* DIVIDE
- IFERROR only
- QUOTIENT
> DIVIDE handles zero and blank denominators.

? Product Rank = RANKX(VALUES(Product[Product]), [Total Sales]) shows 1 on every row of a product matrix. Why?
- RANKX needs ASC
* On each row VALUES returns only the current product
- The measure needs DIVIDE
- Ranks are always 1 in matrices
> Use ALL(Product[Product]) so every product is compared.

? Inside a measure, VAR x = [Total Sales] RETURN CALCULATE(x, ALL(Product)). What does it return on the Bikes row?
- Sales of all products
* Bike sales
- Blank
- An error
> Variables are evaluated once where defined; CALCULATE can't change them.

? Which filter argument is the most efficient way to keep order lines with Quantity >= 3?
- FILTER(Sales, Sales[Quantity] >= 3)
* Sales[Quantity] >= 3
- FILTER(ALL(Sales), Sales[Quantity] >= 3)
- VALUES(Sales[Quantity])
> A boolean column filter only touches one column instead of iterating the whole table.
