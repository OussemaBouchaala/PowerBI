? A bar chart with Product[Category] on the axis shows the same [Total Sales] on every bar. What is the most likely cause?
- The measure uses SUM
* There is no active relationship between Product and Sales
- The visual is a bar chart
- Auto date/time is on
> Without a relationship, the category filter cannot reach Sales.

? Sales has OrderDate and ShipDate, both related to Date. Only OrderDate is active. How do you write [Sales by Ship Date]?
- Make both relationships active
* CALCULATE([Total Sales], USERELATIONSHIP(Sales[ShipDate], 'Date'[Date]))
- Use RELATED(Sales[ShipDate])
- Set the relationship to both directions
> USERELATIONSHIP activates an inactive relationship for one calculation.

? You want to reduce model size and avoid hidden date tables for every date column. What setting do you change?
* Turn off Auto date/time
- Turn on query folding
- Set relationships to both directions
- Enable incremental refresh
> Auto date/time creates a hidden calendar per date column.

? Power BI offers only many-to-many when you relate Customer[CustomerKey] to Sales[CustomerKey]. What is the likely problem?
- Sales has too many rows
* Customer[CustomerKey] has duplicate or blank values
- The columns have different names
- The date table is not marked
> The one side must be unique.

? Which table design is recommended for Power BI models?
- One wide flat table
* A star schema: facts related to dimensions
- A snowflake with many chained tables
- One table per visual
> Star schemas are smaller, faster and give correct, simple filtering.

? Which statement about marking a date table is correct?
- The date column may contain gaps
* It must contain unique, contiguous dates without blanks
- It must only contain dates that have sales
- It must be hidden
> Power BI validates the column: one row per day, no gaps, no blanks.
