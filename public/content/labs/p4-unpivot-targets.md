**Topic:** turn a wide month-by-column sheet into a long table.

## Real example
Store visits arrive as Store | Mon | Tue | Wed. Select Store, Unpivot Other Columns, rename Attribute to Day and Value to Visitors: now "Day" can go on an axis and next week's "Thu" column is included automatically.

## Your mission
Targets come as City | Jan | Feb | Mar. Make them City | Month | Target with numeric targets.

## Steps
1. Promote headers.
2. Unpivot other columns, keeping City; name the new columns Month and Target.
3. Change Target to number.

## Done when
Nine rows (3 cities × 3 months), columns City, Month, Target, and Target is a number.

## Hints
- In the unpivot form, the columns you choose are the ones you **keep**.
- Type the names Month and Target in the form instead of renaming afterwards.
