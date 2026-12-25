Read the same orders by the date they left the warehouse.

## Real example
The number of orders per shipping month, next to the number of orders placed:

:::dax by=Date[Month] filter=Date[Year]:2026
Placed = [Orders]
Shipped = CALCULATE([Orders], USERELATIONSHIP(Sales[ShipDate], 'Date'[Date]))
:::

## Your mission
Write **Shipped Sales**: sales by shipping date. Then write **Not Shipped**: the number of orders that have no shipping date yet.

## Steps
1. Shipped Sales: use the inactive relationship for this measure only.
2. Not Shipped: count the orders whose ShipDate is empty.

## Done when
Both are right for each month of 2026 and for each year.

## Hints
- USERELATIONSHIP names the two columns of the inactive relationship.
- An empty date is blank: ISBLANK(Sales[ShipDate]) works as a filter inside CALCULATE.
- Not Shipped follows the order date, so it needs no USERELATIONSHIP.
