:::hook
Your first instinct may be to build one giant table with every column: order, product name, category, customer, city, date, month. It works for a week. Then the file is slow, totals double-count, and a simple "sales by month for business customers" needs three workarounds. The fix has a name you will hear in every Power BI job interview: the **star schema**.
:::

## Facts and dimensions

A star schema splits data into two kinds of tables:

- **Fact tables** record **events** with numbers you add up: sales lines, visits, repairs, payments. They are long (many rows) and narrow (mostly keys and numbers).
- **Dimension tables** describe the **things** involved in those events: products, customers, dates, stores. They are short and wide (many descriptive columns), with one row per thing and a **unique key**.

The fact table sits in the middle; each dimension connects to it. Draw it and you get a star.

:::analogy
A fact table is a till receipt roll: every sale, one line each, with codes. Dimensions are the reference binders next to the till: the product catalogue, the customer file, the calendar. The receipt stores only codes; the binders explain them.
:::

:::check
? Which of these is a fact table?
- Product (ProductKey, Name, Category, Color)
* Repairs (RepairID, Date, ProductKey, Hours, Cost)
- Customer (CustomerKey, Name, City)
> Repairs records events (one per repair) with numbers to aggregate (Hours, Cost) and keys pointing to dimensions (Date, ProductKey).
:::

## Why the star wins

- **Simple filters**: slicers and axes come from dimensions; filters flow from each dimension into the fact table along one path.
- **Smaller model**: the text "Mountain Bike M1" is stored once in Product, not 50,000 times in Sales. The VertiPaq engine compresses repeated keys very well.
- **Correct numbers**: each fact row is counted once, whatever dimension you slice by.
- **Easy DAX**: most measures become one line, as you will see in the DAX track.

:::key
**Dimensions filter, facts get summarised.** If a column is used to slice, group or filter, it belongs in a dimension. If it is added up, it belongs in a fact.
:::

## From one flat file to a star

Real files often arrive as one wide table. Split it in Power Query:

1. Clean the flat query and untick **Enable load** on it.
2. **Reference** it, keep only the product columns, and remove duplicates: that is your Product dimension.
3. If there is no reliable product code, add one: **Add Column → Index Column** gives each product a number, called a **surrogate key**.
4. Reference the flat query again for Sales, **merge** with Product to bring in the key, then remove the descriptive columns.

:::check
? After step 2, Product has 15 rows for 14 products. What is the most likely cause?
- The index column created an extra row
* One product is written in two ways, so it was not seen as a duplicate
- A dimension always has one extra row for the total
> "Helmet" and "Helmet " survive Remove Duplicates as two products. Trim and fix the casing before you remove duplicates.
:::

## Keys

Each dimension has a **key** column with unique values (ProductKey). The fact table stores that key for each row (Sales[ProductKey]), many times. The relationship between them is **one-to-many**: one product, many sales lines. In databases these are called a primary key and a foreign key; Power BI just calls it a relationship.

:::predict Velo Tunis also wants monthly sales **targets** per city. Targets are per city and month, while sales are per order line and day. Should targets go into the Sales table?
---
**No.** Targets are a second fact table with a different **grain** (city × month instead of order line). Load a Targets table and connect it to the same dimensions (Customer city or a City dimension, and Date). Two fact tables sharing dimensions is normal, and it lets a matrix show Sales and Target side by side.
:::

:::mistake
A "snowflake": Product → Subcategory → Category as three chained tables. Power BI handles it, but filters travel further and the field list gets confusing. Flatten small chains into one Product dimension in Power Query (with a merge) unless you have a strong reason not to.
:::

## Lock it in

:::cards
What does a fact table contain? :: Events, with keys to dimensions and numeric columns to aggregate. Long and narrow.
What does a dimension table contain? :: Descriptions of things (product, customer, date), one row per thing with a unique key. Short and wide.
Rule of thumb for a column's home? :: Slice/filter/group by it → dimension. Add it up → fact.
What is the grain of a fact table? :: What one row represents, e.g. one order line per day.
What is a snowflake? :: A dimension split into chained tables (Product → Category). Usually flatten it.
:::

:::explain Explain to the Velo Tunis owner, without jargon, why their single "everything" Excel table should be split into Sales, Product, Customer and Date.
---
The big table repeats the same product and customer details on every line, which makes the file heavy and easy to get wrong when a name changes. Keeping sales lines in one table with short codes, and the details of products, customers and dates in their own lists, means each detail is stored once, every chart filters the same way, and totals are counted once.
:::
