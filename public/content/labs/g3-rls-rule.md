Write one security rule that works for every store manager.

## Real example
A fixed rule for one role, on the Customer table. It is true only for the rows the role may see:

:::dax
Customer[Sfax only] = Customer[City] = "Sfax"
:::

With five cities you would need five roles. A dynamic rule reads the city from a table instead.

## Your mission
The table **UserCity** has two columns, Email and City. Write the rule as the column **Customer[Visible]**: TRUE when the customer's city is the city of the person who is signed in.

In Power BI you would paste only the part after the first equals sign into **Modeling → Manage roles**, on the Customer table.

## Steps
1. Find the city of the signed-in person in UserCity.
2. Compare it with the customer's city.

## Done when
The rule shows Sfax to Salma and Tunis to Karim. The checker signs in as both.

## Hints
- USERPRINCIPALNAME() returns the email of the person who is signed in.
- LOOKUPVALUE(result column, search column, search value) finds one value in another table.
