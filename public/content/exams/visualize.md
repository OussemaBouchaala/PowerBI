? A manager wants to see the monthly trend of sales over two years. Which visual is best?
- Pie chart
* Line chart
- Card
- Table
> Lines show change over time.
@ l16-choosing-visuals

? A card must always show the overall total, even when readers click bars in another chart. What do you configure?
- Sync slicers
* Edit interactions: set None from the chart to the card
- A bookmark
- Drillthrough
> Edit interactions controls how one visual affects another.
@ l17-interactions-drill

? Readers should right-click a product in any visual and open a detail page for that product. What do you set up?
- A tooltip page
* A drillthrough page with Product in the drillthrough well
- A bookmark
- A slicer
> Drillthrough passes the clicked value to a target page.
@ l17-interactions-drill

? Which change helps readers who use a screen reader?
- More colours
* Alt text on visuals and a logical tab order
- 3D charts
- Smaller fonts
> Alt text and tab order make visuals understandable and reachable with the keyboard.
@ l18-design-accessibility

? One Year slicer must filter all five pages of a report. What do you use?
- Edit interactions
* Sync slicers
- Drill down
- A page filter on each page
> Sync slicers applies one slicer to several pages.
@ l17-interactions-drill

? You want to check whether expensive products have a lower margin, with one point per product. Which visual do you choose?
- Stacked column chart
- Donut chart
* Scatter chart
- Gauge
> A scatter chart puts one measure on each axis, so a relationship between them becomes visible.
@ l16-choosing-visuals

? Customers must receive a printed statement with every transaction, over as many pages as needed. What do you build?
- A table visual with a small font
* A paginated report
- A dashboard
- A matrix with a bookmark
> Paginated reports print all rows, with headers and footers on each page.
@ l16-choosing-visuals

? In a matrix with exact numbers, low margins should stand out at once. What do you add?
- A second matrix
* Conditional formatting based on the margin
- A page background
- A drillthrough page
> Background colours, data bars or icons driven by a value show the pattern in a table of numbers.
@ l16-choosing-visuals

? A button must return the page to its first state: no slicer selection and the chart visible instead of the table. What does the button use?
* A bookmark
- A theme
- A sync group
- A data alert
> A bookmark stores the state of filters, slicers and visible visuals. A button can apply it.
@ l17-interactions-drill

? One line chart needs a running total of the months it shows. No other visual needs it. What is the simplest solution?
- A calculated column in Sales
- A calculated table
* A visual calculation with RUNNINGSUM
- A new query in Power Query
> A visual calculation works on the numbers in the visual and stays on that visual.
@ l25-visual-calculations

? A visual calculation on page 1 is now needed on page 4 and in another report. What do you do?
- Copy the visual calculation into each visual
* Write it as a measure in the model
- Hide the visual on page 1
- Export page 1 to PDF
> Visual calculations belong to one visual. A measure can be used everywhere.
@ l25-visual-calculations

? What can a visual calculation refer to?
- Any column of the model
- Only calculated tables
* The fields and measures that are in its visual
- The data source, with SQL
> It runs on the aggregated results of the visual, not on the model.
@ l25-visual-calculations

? You want a column chart of the number of orders per 100 TND step of order value. What do you create first?
* Bins on the order value column
- A cluster of customers
- A constant line
- A hierarchy of dates
> Bins cut a numeric column into equal steps, which gives a histogram.
@ l26-find-patterns

? Monthly sales have a peak every summer. Which forecast setting matters most?
- A larger font for the labels
* A seasonality of 12 points
- A constant line at the average
- A lower number of decimals
> With monthly data, 12 points are one yearly cycle. Without it, the forecast misses the summer peak.
@ l26-find-patterns

? The owner wants to split total sales by city, then by category, then by product, and choose the order while exploring. Which visual fits?
- Key influencers
- Funnel
* Decomposition tree
- Gauge
> The decomposition tree breaks a number down level by level, in any order.
@ l26-find-patterns

? "Explain the increase" says that helmets explain most of the growth in June. What may you conclude?
- Helmets caused the growth
* Helmets contributed most to the difference, and the cause still has to be found
- Sales of all other products fell
- The model has an error
> The feature finds contributions and correlations, not causes.
@ l26-find-patterns

? Drivers read the report on their phones and must zoom in on a wide page. What do you prepare?
- A second semantic model
- A larger page size
* The mobile layout of the page
- A PDF export
> The mobile layout arranges the same visuals in one column for phones.
@ l18-design-accessibility

? Two lines, this year and last year, differ only by red and green. What is the best improvement?
- Use lighter red and green
* Add a dashed style and a label on each line
- Remove the legend
- Change the chart to a pie
> Never rely on colour alone. Line style and direct labels work for colour-blind readers and on paper.
@ l18-design-accessibility
