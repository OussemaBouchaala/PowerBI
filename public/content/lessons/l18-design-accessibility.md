:::hook
A report that is correct but cluttered gets opened once. A report that is clear gets opened every Monday. Good design in Power BI is mostly about removing things, and making sure everyone (including people using a screen reader or a keyboard) can read what is left.
:::

## Layout

- **Most important at the top left**: headline cards, then the main trend, then detail.
- **One question per page.** Name pages by the question: "Sales trend", "Where sales come from", "Customer detail".
- **Align and size consistently**: use View → Gridlines and Snap to grid.
- Use a **theme** (View → Themes) so colours and fonts are consistent; import a JSON theme to match the company brand.

## Clarity

- Titles that state the point: "Sales grew 8% in 2026" beats "Sales by Year". A measure can write the title, so it stays true after a refresh (Format → Title → **fx**).
- Remove what does not inform: gridlines, borders, axis titles that repeat the title, decimals on large numbers.
- Format numbers: thousands separators, "K" units, percentages with 1 decimal.
- **Consistent colour meaning**: if "Bikes" is blue on one page, it is blue everywhere.

:::check
? Which change makes a bar chart easier to read?
- Give each bar a different colour
* Sort bars by value and use one colour, highlighting only the bar that matters
- Add a 3D effect
> Sorted bars answer "which is biggest" instantly; one colour avoids implying categories mean something. Use a contrasting colour only to draw attention.
:::

## Accessibility

Power BI reports can be used with a keyboard and screen readers when you design for it:

- **Alt text** on every visual (Format → General → Alt text), describing its message.
- **Tab order** (View → Selection pane → Tab order) so keyboard users move in a logical order; hide decorative shapes from tab order.
- **Contrast**: text and data colours at least 4.5:1 against the background; do not rely on colour alone (add labels or markers).
- **Readable sizes**: titles and labels large enough (around 12 pt minimum for labels).
- Test with **Show as table** (right-click a visual) and the keyboard: Ctrl+F6 moves to the report canvas, Tab between visuals.

:::key
Every visual needs a title, alt text and a logical tab position. If colour is the only way to tell two series apart, the visual is not accessible.
:::

## Before you publish

- **Mobile layout** (View → Mobile layout): arrange the visuals a phone user needs in one column. The desktop page stays as it is.
- **Export**: in the report settings, choose whether readers may export summarized data, underlying data or nothing.
- **Personalize visuals**: when you allow it, readers can change a chart type or a field for themselves without editing the report.
- **Page refresh**: a page on DirectQuery data can refresh itself every few seconds or minutes. Imported data only changes when the model refreshes.

:::check
? Drivers open the delivery report on their phones and must zoom into a wide page. What do you do?
- Publish a second report with tiny pages
* Create a mobile layout of the page
- Ask them to turn the phone sideways
> The mobile layout is a second arrangement of the same page, with the same visuals and data. Phones open it automatically.
:::

:::predict The owner says "the colours are pretty but I can't tell this year from last year when printed in black and white". What do you change?
---
Do not rely on colour alone: use a solid line for this year and a dashed line for last year (or markers), add data labels or a clear legend, and check contrast. It fixes printing and helps colour-blind readers at the same time.
:::

:::mistake
Using the report canvas as a spreadsheet: a 20-column table filling the page. Show the insight in a chart and offer the detail on a drillthrough page or with "Show as table".
:::

## Lock it in

:::cards
Where do the most important visuals go? :: Top left: headline cards first, then the main trend.
What makes a good visual title? :: It states the point ("Sales grew 8%"), not just the fields.
Where do you set alt text? :: Format pane → General → Alt text.
How do you set keyboard tab order? :: View → Selection pane → Tab order.
Minimum contrast for text? :: 4.5:1 against the background.
Name three no-DAX analysis features. :: Analytics pane (trend, forecast), anomaly detection, Key influencers, Decomposition tree, groups and clusters.
How do you adapt a page to phones? :: View → Mobile layout: a one-column arrangement of the same visuals.
:::

:::explain Review this page in your head: 6 slicers, 3 pie charts with 10 slices each, no titles, rainbow colours. List the first four changes you would make.
---
Replace the pies with sorted bar charts; give each visual a title that states its point and add alt text; reduce colour to one base colour plus one highlight with consistent meaning; and move most slicers to the Filters pane, keeping two or three key ones (year, city) on the page.
:::
