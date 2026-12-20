**Topic:** recognise facts (events with numbers) and dimensions (things you slice by).

## Real example
"Payments (PaymentID, Date, CustomerKey, Amount)" is a fact: one row per payment event, an amount to add up, keys to dimensions. "Store (StoreKey, Name, City, Manager)" is a dimension: one row per store, descriptive columns.

## Your mission
Classify six tables.

## Steps
1. Ask: does one row describe an event, or a thing?
2. Are there numbers you would add up, and keys pointing elsewhere?

## Done when
All six are classified correctly.

## Hints
- Date is always a dimension, even though it is full of numbers like Year.
