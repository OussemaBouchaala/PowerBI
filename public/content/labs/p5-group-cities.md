**Topic:** Group By with a sum, after setting the type.

## Real example
Repairs | Mechanic | Hours. Group by Mechanic with Sum of Hours gives one row per mechanic. If Hours is still text, Group By fails: set the type first.

## Your mission
Sum the order amounts per city.

## Steps
1. Promote headers.
2. Change Amount to number.
3. Group by City, operation sum on Amount, new column **Total Amount**.

## Done when
One row per city (Tunis, Sfax, Sousse) with the total amount.

## Hints
- The order of rows follows the first appearance of each city.
- Grouping is fine here because this is a small summary; for the real model you would keep detail and use measures.
