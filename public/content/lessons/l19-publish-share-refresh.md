:::hook
The report works on your laptop. Now 20 people need it every Monday, with fresh data, without anyone emailing a .pbix file. That is the job of the **Power BI service**: workspaces to collaborate, apps to distribute, and scheduled refresh to keep data current.
:::

## Publish

In Desktop, **Home → Publish** and choose a **workspace**. The service then holds two items:

- the **semantic model** (formerly called "dataset"): the data, relationships and measures,
- the **report**: the pages and visuals, connected to that semantic model.

Several reports can connect to one semantic model, so measures are defined once ("one version of the truth").

## Workspaces and roles

A workspace is a shared container for content. Each member has a role:

| Role | Can |
|---|---|
| **Admin** | everything, including managing members and deleting the workspace |
| **Member** | publish, edit, share, add members (except admins), publish the app |
| **Contributor** | publish and edit content, but not share or manage the app |
| **Viewer** | view content only |

:::check
? An analyst must publish and update reports in a workspace, but must not share them or change who has access. Least-privilege role?
- Admin
- Member
* Contributor
> Contributors create and edit content. Members can also share and add people; Admins can do everything.
:::

## Sharing to many people: apps

**Publish an app** from the workspace: a packaged, read-only version of selected reports with its own navigation and **audiences** (different groups can see different reports). Consumers use the app; authors keep working in the workspace without disturbing them. Other options: direct sharing of one report, embedding in Teams or SharePoint, and subscriptions (scheduled email snapshots).

:::key
Workspaces are for **building together**; apps are for **distributing** to consumers.
:::

## Licences in one minute

To share and consume content in the service, users generally need a **Power BI Pro** (or Premium Per User) licence, unless the workspace runs on a capacity (Power BI Premium or a Microsoft Fabric F64 or larger) where viewers can consume content with a free licence. Licensing changes over time, so check the current Microsoft documentation before buying.

## Refresh

Imported data is a snapshot. To keep it current:

- **Scheduled refresh** on the semantic model's settings: up to 8 times a day with Pro (more on capacities).
- **Data source credentials** must be entered in the service.
- Cloud sources (SharePoint Online, Azure SQL) refresh directly. Sources on your own network (a file server, an on-premises SQL Server) need an **on-premises data gateway** installed on a machine that can reach them.
- **Incremental refresh** refreshes only recent data (for example the last 30 days) of big tables.

:::predict The report's source is an Excel file on the owner's laptop (C:\VeloTunis\sales.xlsx). Scheduled refresh fails in the service. Why, and what is the cleanest fix?
---
The service in the cloud cannot reach a file on a laptop. A gateway on that laptop would only work while it is switched on. The cleanest fix is to move the file to **SharePoint Online or OneDrive for work** and connect to it there: cloud-to-cloud refresh, no gateway.
:::

## Storage modes

- **Import**: data copied into the model; fastest visuals, needs refresh.
- **DirectQuery**: queries go to the source each time; always current, slower, some DAX limits.
- **Composite**: a mix, per table.
- **Direct Lake** (Microsoft Fabric): reads Delta tables in OneLake directly, close to Import speed without a copy.

:::mistake
Sharing a .pbix by email. Each copy is a fork: different refresh times, different fixes, and no security. Publish once and share the app or the report link.
:::

## Lock it in

:::cards
What does publishing create in the service? :: A semantic model (data + measures) and a report connected to it.
Four workspace roles? :: Admin, Member, Contributor, Viewer.
Least-privilege role for an author who must not share? :: Contributor.
Workspace vs app? :: Workspace = build together. App = packaged, read-only distribution with audiences.
When do you need an on-premises data gateway? :: To refresh sources on a private network (file shares, on-prem databases).
Import vs DirectQuery? :: Import copies data (fast, needs refresh); DirectQuery queries the source live (current, slower).
:::

:::explain Velo Tunis wants: two analysts who build reports, a manager who edits a few visuals, and 15 store staff who only read. Propose workspace roles and a sharing method.
---
Make the two analysts Members (or one Admin and one Member) so they can publish and manage the app, the manager a Contributor so they can edit content without sharing it, and publish an app with an audience for the 15 store staff instead of adding them to the workspace. Staff then see a stable, read-only version while authors keep working.
:::
