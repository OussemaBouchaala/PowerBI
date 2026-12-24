:::hook
A report is not a poster: users click. They pick a city, drill from year to month, jump from a product to its detail page. Every one of those actions changes the filter context of every visual, and you control exactly how.
:::

## Slicers

A **slicer** is a visual whose only job is to filter: list, dropdown, tile buttons, date range slider. Put slicers on **dimension** columns ('Date'[Year], Customer[City]). Options worth knowing:

- **Single select** vs multi-select (Ctrl+click).
- **Sync slicers** (View → Sync slicers) to make one slicer apply to several pages.
- Slicers filter other visuals on the page by default; Edit interactions changes that.

:::check
? A slicer on Sales[OrderDate] filters Sales but a "Days in period" measure that counts 'Date' rows ignores it. Why?
- Slicers never filter measures
* Filters on the fact table do not flow to the Date dimension; slice on 'Date'[Date] instead
- The measure needs a DIVIDE
> Filters travel from the one side to the many side. A slicer on the fact's date column only filters Sales.
:::

Try it: the page below has two slicers, and every bar and column is a filter too.

:::report
:::

## The Filters pane

Three scopes:

- **Filters on this visual**: only that visual.
- **Filters on this page**: all visuals of the page.
- **Filters on all pages**: the whole report.

Filter types include basic (pick values), advanced (contains, greater than), **Top N** (top 5 products by [Total Sales]) and relative date (last 3 months). You can lock or hide filters before publishing.

## Edit interactions

Select a visual, then **Format → Edit interactions**. Each other visual shows icons: **Filter**, **Highlight** (keeps the whole and darkens the rest) or **None**. Use None for a card that must always show the overall total.

:::key
Every click is a filter. Highlight shows the selection as a share of the whole; Filter replaces the data; None ignores the click.
:::

## Drill down and drillthrough

- **Hierarchy drill**: put Year, Quarter, Month on the axis. The arrows on the visual drill down (one level), expand all, or go back up. Each level adds a filter to the context.
- **Drillthrough**: a detail page with a field (Product[Product]) in its **Drillthrough** well. Right-click a product anywhere → Drill through → the detail page opens filtered to that product, with a back button.
- **Tooltips**: a small report page used as a rich hover tooltip.

:::predict On a drillthrough page for products, a card shows [Total Sales]. The user drilled through from a visual that was filtered to Year 2026 by a slicer. Does the card show 2026 or all years?
---
By default, drillthrough passes the **drillthrough field** (the product) and, with **Keep all filters** on (the default), the other filters from the source visual too, so 2026. Turn "Keep all filters" off if the detail page should show all years for the product.
:::

## Bookmarks and buttons

A **bookmark** saves the state of a page: filters, slicers, visible visuals, drill level. Buttons can apply a bookmark, navigate to a page, or drill through. Use them for guided stories, "reset filters" buttons, or toggling between a chart and a table.

Two more tools help here. The **Selection pane** (View → Selection) shows, hides, groups and orders the visuals of a page, which is how a bookmark can swap a chart for a table. And the **page navigator** button draws one tab per page and keeps itself up to date.

:::mistake
Twenty slicers on one page. Each one adds cognitive load and queries. Keep two or three on the page; move the rest to the Filters pane, or to a slicer panel shown with a bookmark.
:::

## Lock it in

:::cards
What does Sync slicers do? :: Applies one slicer's selection across several pages.
Three scopes of the Filters pane? :: This visual, this page, all pages.
Filter vs Highlight interaction? :: Filter shows only the selection; Highlight shows the whole with the selection emphasised.
How does a user reach a drillthrough page? :: Right-click a data point → Drill through → page name.
What does a bookmark store? :: The state of a page: filters, slicers, visibility, drill and sort.
Where should slicer fields come from? :: Dimension tables.
:::

:::explain Explain how you would let a sales manager click a city in a bar chart and see that city's customers on a separate page, with a way back.
---
Create a "City detail" page with a table of customers and their [Total Sales], and put Customer[City] in its Drillthrough well. Power BI adds a back button automatically. In the bar chart, the manager right-clicks a city and chooses Drill through → City detail, which opens the page filtered to that city.
:::
