**Topic:** see where conversion errors come from and fix them deliberately.

## Real example
A Weight column has "12", "8.5" and "unknown". Changing its type to number makes "unknown" an Error. Better: Replace "unknown" with the right value (or null) **before** the type change. Remove Errors is for values you have decided you don't want.

## Your mission
The price list has "n/a" for the Water Bottle (its real price is 15) and "-" for a discontinued product that should not be in the list.

## Steps
1. Promote headers.
2. Replace "n/a" with 15 in Price.
3. Change Price to number. One error remains: the discontinued product.
4. Remove errors on Price.

## Done when
Five products with numeric prices, no error cells, Price typed as number.

## Hints
- Try changing the type first and look at which cells become Error.
- Replacing on a text column must happen before the type change.
