? You must combine 24 monthly CSV files with the same layout, and new files will keep arriving. What should you do?
- Import each file and append them manually
* Get data from Folder and use Combine & Transform
- Merge the files on a key
- Copy them into one Excel file each month
> A Folder query combines every file it finds, so next month's file is included on refresh.
@ l06-combine-merge-append

? Column quality shows 100% valid values, yet the load reports 40 errors. What is the most likely reason?
* Profiling looked at the top 1,000 rows only
- Errors only appear in DAX
- The gateway is offline
- The column is hidden
> Switch profiling to the entire data set in the status bar to see errors beyond the first 1,000 rows.
@ l03-power-query-steps

? You need the sales lines whose ProductID does not exist in the Products query. Which join kind returns them?
- Inner
- Left outer
* Left anti
- Full outer
> Left anti keeps the rows of the first table that have no match in the second.
@ l06-combine-merge-append

? A budget sheet has one column per month (Jan to Dec) and one row per department. What prepares it for a line chart by month?
- Pivot column
* Unpivot other columns, keeping Department
- Group by Department
- Transpose, then promote headers
> Unpivot turns month columns into rows, and "other columns" also catches months added later.
@ l05-shape-unpivot-group

? After a merge, the Sales query has more rows than before. What should you check first?
* Duplicate keys in the lookup query
- The data type of the date column
- Whether query folding is on
- The number of applied steps
> Each match returns a row, so duplicate keys multiply rows.
@ l06-combine-merge-append

? Which statement about Remove Duplicates in Power Query is true?
- It ignores upper and lower case
* It treats "Helmet" and "HELMET" as different values
- It always keeps the last occurrence
- It only works on numeric columns
> The comparison is exact, so fix the casing first.
@ l04-clean-types-text

? A category is written only on the first row of each block, and Fill Down changes nothing. What is the most likely reason?
* The empty cells hold empty text, not null
- The column is of type Text
- Fill Down only works on numbers
- The table has no header row
> Fill Down copies into null cells only. Replace the empty text with null first.
@ l04-clean-types-text

? A Price column contains "n/a" in two rows. You change its type to Decimal Number and load it. What happens to those two cells?
- The load stops and nothing is imported
- They become 0
* They become errors in Power Query and load as blank
- The two rows are removed
> A cell error does not stop the load. The value arrives blank, and Power BI reports how many errors it met.
@ l03-power-query-steps

? A column named Discount disappears from the source file, and the refresh now fails with "The column 'Discount' of the table wasn't found". What do you do?
- Remove errors on the whole table
* Correct or remove the step that uses Discount
- Change the data type of the table
- Turn off column profiling
> This is an error of a step, not of a cell. The query cannot load until the step that names the column is repaired.
@ l03-power-query-steps

? You need a Customers table and a separate Cities table, both from one cleaned customer file. Later corrections must reach both. What do you create for Cities?
- A duplicate of the Customers query
* A reference to the Customers query
- A second import of the file
- A copy of the table in Excel
> A reference starts from the cleaned result, so corrections are made once.
@ l06-combine-merge-append

? Two staging queries only feed an append. How do you keep them out of the model?
- Delete them after the append
- Hide their columns
* Turn off Enable load for both
- Turn off scheduled refresh
> They still run when the append needs them, but they do not become tables of the model.
@ l06-combine-merge-append

? You append two store files. The result has a Qty column and a Quantity column, each half empty. What went wrong?
- The files have different numbers of rows
* The same column has two names, and Append matches by name
- Append only works with two columns
- The join kind was wrong
> Rename the column in one of the queries before you append them.
@ l06-combine-merge-append

? A model must show data that is at most one minute old, from a fast SQL database with 900 million rows. Which storage mode fits best?
- Import with 8 refreshes a day
* DirectQuery
- Import with incremental refresh
- A CSV export every hour
> DirectQuery asks the source each time. Even 48 refreshes a day would leave gaps of 30 minutes.
@ l21-storage-modes

? In a composite model, the Date table is used with an imported Targets table and a DirectQuery Sales table. Which storage mode suits Date?
- Import
- DirectQuery
* Dual
- Live connection
> A Dual table acts as imported or as DirectQuery, depending on the table it is queried with.
@ l21-storage-modes

? Twelve queries read from a test server. After approval they must all read from the production server. What makes this a single change?
- A calculated column with the server name
* A parameter used as the server name in every query
- A slicer with two server names
- A bookmark for each server
> The parameter holds the name once. You can also change it in the semantic model's settings after publishing.
@ l21-storage-modes

? Your company already has a certified semantic model with the measures you need. How do you build your report without copying the data?
- Import the source tables again
- Export the model to Excel first
* Connect to the semantic model and create the report on the live connection
- Ask for the .pbix file and add pages to it
> A live connection uses the tables and measures of the published model. You need Build permission on it.
@ l21-storage-modes

? Which data type should an order number such as "00417" have?
- Whole number
- Decimal number
* Text
- Date
> As a number it would lose its leading zeros. It is a code, and nobody adds it up.
@ l04-clean-types-text

? You load 5 million order lines, and reports never go below product and month. What reduces the model most, without losing what the reports show?
- Sort the table by date
* Group by product and month before loading
- Rename the columns to shorter names
- Change text columns to type Any
> Group By reduces the number of rows. Do it only when nobody needs the detail.
@ l05-shape-unpivot-group
