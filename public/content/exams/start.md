? Where do you build a data model, write DAX measures and design report pages?
- Power BI service
* Power BI Desktop
- Power BI Mobile
- The on-premises data gateway
> Desktop is the authoring tool; the service is for publishing, sharing and refresh.

? A matrix shows a distinct count of customers per city. The Total row is lower than the sum of the city rows. Why?
- The total is wrong and must be fixed with a measure
* Some customers bought in several cities and are counted once in the total
- The matrix hides rows
- Totals always use AVERAGE
> The total is evaluated without the city filter, so each customer counts once.

? Which component lets the cloud service refresh a SQL Server that runs in your office?
- Power Query
* An on-premises data gateway
- A Pro licence
- Power BI Mobile
> The gateway relays queries from the service to sources on a private network.
