? Where do you build a data model, write DAX measures and design report pages on a Windows computer?
- Power BI service
* Power BI Desktop
- Power BI Mobile
- The on-premises data gateway
> Desktop is the authoring tool. The service is for publishing, sharing and refresh.
@ l01-what-is-power-bi

? A matrix shows a distinct count of customers per category. The Total row is lower than the sum of the rows. Why?
- The total is wrong and must be fixed with a measure
* Some customers bought in several categories and count once in the total
- The matrix hides some of its rows
- Totals always use AVERAGE
> The total is evaluated without the category filter, so each customer counts once.
@ l02-reading-a-report

? Which component lets the cloud service refresh a SQL Server that runs in your office?
- Power Query
* An on-premises data gateway
- A Pro licence
- Power BI Mobile
> The gateway carries queries from the service to sources on a private network.
@ l01-what-is-power-bi

? City names arrive with three different spellings every week. Where should you correct them?
- In each visual, by renaming the labels
- In a measure
* In Power Query, as a recorded step
- By hand in the source file, every week
> A Power Query step runs again at each refresh, so the correction is made once.
@ l01-what-is-power-bi

? In which order do you normally build a Power BI solution?
- Visualize, model, prepare, share
* Prepare, model, visualize, share
- Model, prepare, share, visualize
- Share, prepare, model, visualize
> Clean data makes modeling simple, and a good model makes measures and visuals simple.
@ l01-what-is-power-bi

? What is DAX used for?
- Connecting to web pages
- Cleaning text columns before loading
* Defining measures, calculated columns and calculated tables
- Scheduling refresh
> Power Query cleans data with M. DAX computes on the loaded model.
@ l01-what-is-power-bi

? A page has a slicer set to 2026, and a reader clicks the Sfax bar of a city chart. Which filters does a card on that page use by default?
- Only 2026
- Only Sfax
* 2026 and Sfax
- None: a card always shows the grand total
> Slicers and clicks both add filters to the other visuals of the page.
@ l02-reading-a-report

? How does a bar chart of Total Sales by category get its numbers?
- It sorts the Sales table and reads the first rows
* It evaluates the measure once per category, each time with a different filter
- It divides the grand total by the number of categories
- It asks Excel for a pivot table
> Each bar is one evaluation of the measure in its own filter context.
@ l02-reading-a-report

? A colleague exports a matrix to Excel, adds up a column of margin percentages, and says that Power BI is wrong. What is the best answer?
- Export with more decimals
- Replace the matrix with a table
* The total of a ratio is computed from the totals, not by adding the rows
- Refresh the report and export again
> Percentages cannot be added. The total row evaluates profit divided by sales for all rows together.
@ l02-reading-a-report

? One chart must not react when a reader clicks on another chart. Where do you set this?
- In the Filters pane
* In Format, Edit interactions
- In Power Query
- In the relationship between the two tables
> Edit interactions sets filter, highlight or none for each pair of visuals.
@ l02-reading-a-report

? A filter must apply to every page of the report. Where do you put it?
- Filters on this visual
- Filters on this page
* Filters on all pages
- A card on the first page
> The Filters pane has three levels: visual, page and all pages.
@ l02-reading-a-report

? Which statement about the Power BI service is true?
- It replaces Power Query
* It is where reports are published, refreshed, shared and secured
- It only works on phones
- It can only open reports that are stored on your computer
> The service at app.powerbi.com hosts content for readers and manages refresh and access.
@ l01-what-is-power-bi
