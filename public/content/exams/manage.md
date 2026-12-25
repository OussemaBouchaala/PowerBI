? A report's source is an Excel file on a colleague's laptop. What is the cleanest way to make scheduled refresh work?
- Install a gateway on the laptop
* Move the file to SharePoint Online or OneDrive for work and connect there
- Use DirectQuery
- Refresh manually every day
> Cloud sources refresh without a gateway, and without a laptop that must stay on.
@ l19-publish-share-refresh

? Store managers must see only the rows of their city in a shared report. What do you implement?
- One report copy per city
* Row-level security, with a static or a dynamic rule
- Hidden pages
- Page-level filters
> RLS restricts the rows per user inside one semantic model.
@ l20-rls-governance

? Where do you add people to an RLS role?
- Desktop, Manage roles
* Service, semantic model, Security
- Workspace settings
- The report's Filters pane
> Roles are defined in Desktop. Their members are managed in the service.
@ l20-rls-governance

? Which workspace role lets someone publish and edit content, but not manage who has access?
- Admin
- Member
* Contributor
- Viewer
> Contributor is the lowest role that can create content.
@ l19-publish-share-refresh

? A Member of the workspace is also in an RLS role. What data does this person see?
- Only the rows of the role
* All rows
- Nothing
- An error
> RLS does not restrict Admins, Members and Contributors of the workspace.
@ l20-rls-governance

? Readers need a stable, read-only package of reports while authors keep working. What do you publish?
- A dashboard
* An app
- A .pbix file by email
- A dataflow
> An app separates distribution from the workspace where authors build.
@ l19-publish-share-refresh

? Which DAX function returns the email-like name of the signed-in user for dynamic RLS?
- SELECTEDVALUE()
* USERPRINCIPALNAME()
- LOOKUPVALUE()
- ISFILTERED()
> USERPRINCIPALNAME() returns the user principal name, usually the email address.
@ l20-rls-governance

? A sales table has 300 million rows, and only the last week changes. How do you shorten the refresh?
- Refresh every hour
- Split the report into more pages
* Configure incremental refresh with RangeStart and RangeEnd
- Give the owner the Admin role
> Only the recent partitions are reloaded. The older ones stay as they are.
@ l19-publish-share-refresh

? The owner wants one screen with tiles from three reports that use three semantic models. What do you create?
- A report with three pages
* A dashboard
- An app with three audiences
- A paginated report
> Only a dashboard can show tiles pinned from several reports and models on one page.
@ l27-dashboards-access

? On which dashboard tiles can you set a data alert?
- Any tile
- Maps and tables
* Cards, gauges and KPIs
- Line charts only
> An alert compares one number with a limit, so it needs a tile that shows one number.
@ l27-dashboards-access

? An analyst must create new reports on your semantic model, but must not change the model or open the rest of the workspace. What do you grant?
- The Contributor role
- The Member role
* Build permission on the semantic model
- Write permission on the semantic model
> Build allows new content on the model. Workspace roles would open everything in the workspace.
@ l27-dashboards-access

? A subscription sends a page that is protected by row-level security. Whose data does the picture in the email show?
- Each reader's own data
* The data of the person who created the subscription
- No data at all
- The data of the workspace Admin
> The picture is made once, with the creator's access, so check who receives it.
@ l27-dashboards-access

? Nobody except the finance team may see the UnitCost column, not even its name. What do you use?
- A hidden column
- Row-level security
* Object-level security
- A sensitivity label
> OLS removes a table or a column for a role. Hiding a column only cleans up the field list.
@ l20-rls-governance

? You want people to find and reuse a model whose quality was checked by the reviewers named by the administrator. Which endorsement does it get?
- Promoted
* Certified
- Shared
- Confidential
> Anyone who can edit an item may promote it. Certification is reserved for authorised reviewers.
@ l20-rls-governance

? A report contains salaries. Which label tells people how to handle it and can follow the data into exported files?
- An endorsement
- A bookmark
* A sensitivity label
- A display folder
> Sensitivity labels from Microsoft Purview classify and can protect content, also after export to Office files and PDF.
@ l20-rls-governance

? How often can an imported semantic model refresh on a schedule in a workspace with Pro licences only?
- Once a day
* Up to 8 times a day
- Up to 48 times a day
- Every minute
> 8 a day with Pro. Premium Per User and capacities allow 48.
@ l19-publish-share-refresh
