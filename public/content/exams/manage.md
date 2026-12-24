? A report's source is an Excel file on a user's laptop. What is the cleanest way to make scheduled refresh work?
- Install a gateway on the laptop
* Move the file to SharePoint Online or OneDrive for work and connect there
- Use DirectQuery
- Refresh manually every day
> Cloud sources refresh without a gateway or a laptop that must stay on.

? Store managers must see only their city's rows in a shared report. What do you implement?
- One report copy per city
* Row-level security with a role filter (static or dynamic)
- Hidden pages
- Page-level filters
> RLS restricts data per user inside one semantic model.

? Where do you add users to an RLS role?
- Desktop → Manage roles
* Service → semantic model → Security
- Workspace → Settings
- Report → Filters pane
> Roles are defined in Desktop; membership is managed in the service.

? Which workspace role lets someone publish and edit content but not share it or manage access?
- Admin
- Member
* Contributor
- Viewer
> Contributor is the least-privilege authoring role.

? A Member of the workspace is also in an RLS role. What data do they see?
- Only the role's rows
* All rows: RLS does not apply to workspace Admins, Members and Contributors
- Nothing
- An error
> RLS applies to viewers and consumers, not to editors of the model.

? You want consumers to get a stable, read-only package of reports while authors keep working. What do you publish?
- A dashboard
* An app
- A .pbix by email
- A dataflow
> Apps separate distribution from the workspace where authors build.

? Which DAX function returns the signed-in user's UPN for dynamic RLS?
- USERNAME()
* USERPRINCIPALNAME()
- USEROBJECTID()
- CURRENTUSER()
> USERPRINCIPALNAME() returns the UPN, usually the email, in the service and in Desktop.
