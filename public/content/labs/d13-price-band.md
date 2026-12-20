**Topic:** SWITCH(TRUE()) for bands.

## Real example
:::dax
Sales[Size] = SWITCH(TRUE(), Sales[Quantity] >= 3, "Bulk", Sales[Quantity] = 2, "Pair", "Single")
:::

## Your mission
Add **Product[Price Band]**: "Premium" from 1,000 TND list price, "Mid" from 60 TND, otherwise "Budget".

## Steps
1. A calculated column on Product.
2. SWITCH(TRUE(), ...) with the highest band first.

## Done when
Every product has the right band, and the formula uses SWITCH.

## Hints
- ">= 1000" first, then ">= 60", then the default.
