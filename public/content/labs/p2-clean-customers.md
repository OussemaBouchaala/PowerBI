**Topic:** trim, fix casing, replace values, remove blank rows and duplicates, in the right order.

## Real example
A product list has "  helmet", "HELMET " and "Helmet". The fix: Trim, then Capitalize Each Word, **then** Remove Duplicates. In the other order, the duplicates survive because Remove Duplicates is case-sensitive.

## Your mission
Clean the customer list typed by hand in the stores: extra spaces, random casing, an empty line, "Biz" instead of "Business", and a customer entered twice.

## Steps
1. Promote headers.
2. Remove blank rows.
3. Trim and Capitalize Each Word (proper) on Customer; Capitalize Each Word on City.
4. Replace "Biz" with "Business" in Segment.
5. Remove duplicates based on Customer.

## Done when
Five unique customers remain, all names and cities in proper case, segments Retail or Business.

## Hints
- If Amira still appears twice, check the order: casing must be fixed before removing duplicates.
- "proper" is the Capitalize Each Word option of Format text.
