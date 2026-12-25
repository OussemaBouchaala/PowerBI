? A bar chart with Product[Category] on the axis shows the same Total Sales on every bar. What is the most likely cause?
- The measure uses SUM
* There is no active relationship between Product and Sales
- The chart is not sorted
- Auto date/time is on
> Without a relationship, the category filter cannot reach Sales.
@ l08-relationships

? Sales has OrderDate and ShipDate, both related to Date, and only OrderDate is active. How do you write Sales by Ship Date?
- Make both relationships active
* CALCULATE([Total Sales], USERELATIONSHIP(Sales[ShipDate], 'Date'[Date]))
- SUMX(Sales, RELATED(Sales[ShipDate]))
- Set the relationship to both directions
> USERELATIONSHIP uses an inactive relationship for one calculation.
@ l22-two-facts-dates

? You want a smaller model without a hidden date table for every date column. Which setting do you change?
* Turn off Auto date/time
- Turn on query folding
- Set relationships to both directions
- Enable incremental refresh
> Auto date/time creates a hidden calendar for each date column.
@ l09-date-table

? Power BI offers only many-to-many when you relate Customer[CustomerKey] to Sales[CustomerKey]. What is the likely problem?
- Sales has too many rows
* Customer[CustomerKey] has duplicate values
- The columns have different names
- The date table is not marked
> The "one" side must be unique.
@ l08-relationships

? Which table design is recommended for a Power BI model?
- One wide flat table
* A star schema: facts related to dimensions
- A snowflake with long chains of tables
- One table per visual
> Star schemas are smaller and faster, and filters take one clear path.
@ l07-star-schema

? Which statement about a marked date table is correct?
- Its date column may contain gaps
* Its dates must be unique, without gaps and without blanks
- It must only contain dates that have sales
- It must be hidden from readers
> Power BI checks the column: one row per day, no gaps, no blanks.
@ l09-date-table

? Which table is a dimension?
- One row per order line, with quantity and price
- One row per product and month end, with units in stock
* One row per store, with name, city and manager
- One row per visit, with date and store
> It describes a thing and has one row per thing. The others record events or counts.
@ l07-star-schema

? Sales and Stock both have a ProductKey. You want both measures in one matrix by category. How do you model it?
- Relate Sales to Stock on ProductKey
- Merge Stock into Sales
* Relate both tables to Product and use Product[Category] on the rows
- Create a many-to-many relationship in both directions
> Two facts share dimensions. They are never related to each other.
@ l22-two-facts-dates

? Units in Stock shows the same number for every customer city. What does it mean?
- The measure needs AVERAGE
* Stock has no relationship path from Customer, so the city does not filter it
- The matrix must be refreshed
- The stock table is empty
> A filter only reaches tables that it can travel to. Stock is not recorded per customer.
@ l22-two-facts-dates

? Why is a single cross-filter direction the default choice?
- It uses less disk space
- It is required for DirectQuery
* Filters follow one clear path, so results are predictable and queries are faster
- It lets fact tables filter dimensions
> Both directions can create several paths between tables, with surprising and slower results.
@ l08-relationships

? Months appear in the order Apr, Aug, Dec, Feb. How do you put them in calendar order?
- Rename them to 1 to 12
* Sort the Month column by the month number column
- Sort the visual by Total Sales
- Change the type of Month to Date
> Sort by column uses another column of the table to set the order.
@ l09-date-table

? A manager needs order months in rows and shipping months in columns of the same matrix. Which model supports this?
- One date table with one active and one inactive relationship
* Two date tables, one for each date
- One date table related in both directions
- No date table, only the two columns of Sales
> Each role needs its own active filter. One date table can only filter by one date at a time.
@ l22-two-facts-dates

? You split a flat sales file into Sales and Product, and no reliable product code exists. What do you use as the key?
- The product's list price
- The row number of each sales line
* An index column added to the Product dimension and merged into Sales
- The category name
> A surrogate key is a simple unique number per product. Merging it into Sales allows a many-to-one relationship.
@ l07-star-schema

? Sales[OrderDate] contains a time, such as 2026-05-03 14:32. The relationship with the date table finds almost no matches. What do you do?
- Relate the tables many-to-many
- Mark Sales as a date table
* Change the column to type Date in Power Query
- Turn on Auto date/time
> The date table holds midnight values. The time part prevents a match.
@ l09-date-table
