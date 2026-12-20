**Topic:** many-to-one relationships, single direction, and the date table.

## Real example
A Repairs fact with ProductKey and RepairDate: relate Repairs[ProductKey] → Product[ProductKey] (many-to-one, single) and Repairs[RepairDate] → Date[Date] (many-to-one, single). Product and Date never connect to each other.

## Your mission
Connect the Velo Tunis tables so every dimension can filter Sales, and mark the date table.

## Steps
1. Add one relationship per dimension, from the Sales key to the dimension key.
2. Set cardinality many-to-one and cross-filter direction single.
3. Mark Date as the date table.

## Done when
Three correct relationships, no extra ones, and the date table is marked.

## Hints
- The "many" side is the table where the key repeats: Sales.
- Sales[OrderDate] relates to Date[Date].
