? Which measure returns each category's share of all categories, whatever category is on the row?
- DIVIDE([Total Sales], SUM(Sales[Amount]))
* DIVIDE([Total Sales], CALCULATE([Total Sales], ALL(Product)))
- DIVIDE([Total Sales], CALCULATE([Total Sales], Product[Category]))
- [Total Sales] / COUNTROWS(Product)
> ALL(Product) removes the category filter for the denominator.
@ l12-filter-context-calculate

? Customer[Spend] = SUM(Sales[Amount]) as a calculated column shows the same value on every row. How do you fix it?
- Use SUMX(Sales, Sales[Amount])
* Use CALCULATE(SUM(Sales[Amount]))
- Use RELATED(Sales[Amount])
- Use VALUES(Sales[Amount])
> CALCULATE turns the current customer row into a filter: context transition.
@ l13-context-transition

? You need sales for the same period last year. Which expression is correct?
* CALCULATE([Total Sales], SAMEPERIODLASTYEAR('Date'[Date]))
- CALCULATE([Total Sales], SAMEPERIODLASTYEAR(Sales[OrderDate]))
- [Total Sales] - 365
- TOTALYTD([Total Sales], 'Date'[Year] - 1)
> Time intelligence takes the date column of the marked date table.
@ l14-time-intelligence

? Which function returns blank instead of an error when it divides by zero?
- QUOTIENT
* DIVIDE
- ROUND
- MOD
> DIVIDE handles zero and blank denominators, and takes an alternate result as a third argument.
@ l15-clean-dax

? Product Rank = RANKX(VALUES(Product[Product]), [Total Sales]) shows 1 on every row of a product matrix. Why?
- RANKX needs the ASC argument
* On each row VALUES returns only the current product
- The measure needs DIVIDE
- Ranks are always 1 in a matrix
> Use ALL(Product[Product]) so every product is compared.
@ l15-clean-dax

? In a measure, VAR x = [Total Sales] RETURN CALCULATE(x, ALL(Product)). What does it return on the Bikes row?
- Sales of all products
* Bike sales
- Blank
- An error
> A variable is computed once, where it is defined. CALCULATE cannot change it afterwards.
@ l15-clean-dax

? Which filter argument keeps order lines with a quantity of 3 or more, at the lowest cost?
- FILTER(Sales, Sales[Quantity] >= 3)
* Sales[Quantity] >= 3
- FILTER(ALL(Sales), Sales[Quantity] >= 3)
- VALUES(Sales[Quantity])
> A simple condition filters one column. FILTER on a fact table goes through every row.
@ l12-filter-context-calculate

? You need the margin % of whatever the reader selects. What do you create?
- A calculated column with the margin of each line, shown as an average
* A measure that divides total profit by total sales
- A calculated table with one row per category
- A Power Query column with the margin of each line
> A ratio must be computed from the totals of the current filters.
@ l10-columns-vs-measures

? Readers must slice the report by price band (Budget, Mid, Premium). What do you create?
* A calculated column or a Power Query column on Product
- A measure that returns the name of the band
- A bookmark for each band
- A visual calculation
> A slicer needs a column. A measure cannot be placed in a slicer.
@ l10-columns-vs-measures

? Sales has no cost column, only Quantity and UnitCost. Which measure returns the total cost?
- SUM(Sales[Quantity] * Sales[UnitCost])
- SUM(Sales[Quantity]) * SUM(Sales[UnitCost])
* SUMX(Sales, Sales[Quantity] * Sales[UnitCost])
- AVERAGE(Sales[UnitCost]) * COUNTROWS(Sales)
> SUM accepts a single column. SUMX multiplies row by row, then adds the results.
@ l11-aggregations-iterators

? An order can have several lines. Which expression counts orders?
- COUNTROWS(Sales)
- COUNT(Sales[OrderID])
* DISTINCTCOUNT(Sales[OrderID])
- SUM(Sales[OrderID])
> COUNT and COUNTROWS count lines. DISTINCTCOUNT counts each order once.
@ l11-aggregations-iterators

? CALCULATE([Total Sales], Product[Category] = "Bikes", Product[Category] = "Clothing") returns blank. Why?
- CALCULATE accepts one filter only
* The two filters are combined with AND, and no product is in both categories
- Text values need single quotes
- Category must be a measure
> Use Product[Category] IN {"Bikes", "Clothing"} for OR.
@ l12-filter-context-calculate

? The reader chooses three categories in a slicer. The shares of the visible rows must add up to 100%. Which denominator do you use?
- CALCULATE([Total Sales], ALL(Product))
* CALCULATE([Total Sales], ALLSELECTED(Product))
- CALCULATE([Total Sales], VALUES(Product))
- [Total Sales]
> ALLSELECTED removes the filter of the row and keeps the reader's selection.
@ l12-filter-context-calculate

? Which measure returns the number of customers whose own sales are above 20,000?
- COUNTROWS(FILTER(Customer, SUM(Sales[Amount]) > 20000))
* COUNTROWS(FILTER(Customer, [Total Sales] > 20000))
- CALCULATE(COUNTROWS(Customer), SUM(Sales[Amount]) > 20000)
- IF([Total Sales] > 20000, COUNTROWS(Customer))
> A measure reference has an implicit CALCULATE, so each customer is tested with their own sales.
@ l13-context-transition

? The stock table holds units per product at each month end. Which measure gives the stock at the end of the selected period?
- SUM(Stock[Units])
- AVERAGE(Stock[Units])
* CALCULATE(SUM(Stock[Units]), LASTDATE('Date'[Date]))
- TOTALYTD(SUM(Stock[Units]), 'Date'[Date])
> Stock is semi-additive. Add it across products, but take only the last date over time.
@ l23-special-measures

? A few very large orders pull the average order value up. Which function describes a typical order better?
- MAXX
* MEDIANX
- SUMX
- COUNTX
> The median is the value in the middle, so a few extreme orders do not move it.
@ l23-special-measures

? Performance analyzer shows a long "DAX query" time for one visual, and short times for the others. What do you examine first?
- The number of visuals on the page
* The measure used by that visual
- The theme of the report
- The screen resolution
> A long query time points to the measure or the model. Too many visuals would show as "Other".
@ l24-fast-models

? Fifteen measures each need YTD and last-year versions. How do you avoid writing thirty more measures?
- Create thirty calculated columns
- Create two report pages
* Create a calculation group that uses SELECTEDMEASURE()
- Turn on Auto date/time
> Each calculation item applies one pattern to whichever measure the visual shows.
@ l24-fast-models
