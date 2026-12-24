? You must combine 24 monthly CSV files with the same layout, and new files will keep arriving. What should you do?
- Import each file and append them manually
* Get data from Folder and use Combine & Transform
- Merge the files on a key
- Copy them into one Excel file each month
> A Folder query combines every file it finds, so next month's file is included on refresh.

? Column profiling shows 100% valid values, yet the refresh reports errors. What is the most likely reason?
* Profiling is based on the top 1,000 rows by default
- Errors only appear in DAX
- The gateway is offline
- The column is hidden
> Switch profiling to the entire data set to see errors beyond the first 1,000 rows.

? You need sales lines whose ProductID does not exist in the Products query. Which merge join kind returns them?
- Inner
- Left outer
* Left anti
- Full outer
> Left anti keeps rows of the first table with no match in the second.

? A budget sheet has one column per month (Jan..Dec) and one row per department. What transformation prepares it for a line chart by month?
- Pivot column
* Unpivot other columns, keeping Department
- Group by Department
- Transpose then promote headers
> Unpivot turns month columns into Month/Value rows; 'other columns' also catches new months.

? After a merge, the Sales query has more rows than before. What should you check first?
* Duplicate keys in the lookup query
- The data type of the date column
- Whether query folding is on
- The number of applied steps
> Each match returns a row, so duplicate keys multiply rows.

? Which statement about Remove Duplicates in Power Query is true?
- It ignores case
* It is case-sensitive and keeps the first occurrence
- It keeps the last occurrence
- It only works on numeric columns
> Table.Distinct compares exactly; normalise casing first.
