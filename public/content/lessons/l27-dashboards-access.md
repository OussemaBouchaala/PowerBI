:::hook
The report is published. The owner now wants three numbers on one screen for all reports, an email when stock is low, and an analyst wants to reuse your model for a new report. None of this needs a new report. It needs the right feature of the Power BI service, and the right permission.
:::

## Report or dashboard?

In daily speech they mean the same. In Power BI they do not:

| | Report | Dashboard |
|---|---|---|
| Built in | Desktop or the service | the service only |
| Pages | many | one |
| Data | one semantic model | tiles from many reports |
| Slicers and filters | yes | no: a click opens the report behind the tile |
| Data alerts | only through Fabric Activator | on card, gauge and KPI tiles |

To build one, open a report in the service and choose **Pin visual**. Pinning a **live page** pins the whole page, and later changes to the report show up there.

:::check
? The owner wants one screen with sales from the sales report, visitors from the web report and stock from the stock report. What do you build?
* A dashboard with tiles pinned from the three reports
- A report with a slicer for the source
- An app with three audiences
> A dashboard is the only item that shows tiles from several reports and models on one page.
:::

## Alerts and subscriptions

- A **data alert** watches one number: "tell me when stock is below 500". You set it on a card, gauge or KPI tile, and only you see it. It is checked when the data **refreshes**, so it is not a live alarm.
- A **subscription** emails a picture of a report page or a dashboard on a schedule, to you or to colleagues, with a link to the real one.

:::mistake
Subscribing the whole company to a page protected by row-level security. The picture in the email is made with the data **you** can see, not with each reader's own rows. Send such a page through an app instead.
:::

## Access to a single item

A workspace role opens **everything** in the workspace. When someone needs one item, give access to that item:

- **Share** a report: a link, or direct access for named people. You can also allow them to share it further or to build on its data.
- **Manage permissions** on a semantic model:

| Permission | Lets the person |
|---|---|
| Read | open reports that use the model |
| Build | also create new reports on it, and use Analyze in Excel |
| Reshare | give others access |
| Write | change the model |

:::predict Karim receives a link to your report and can read it. Then Karim tries to build a new report on the same model and cannot. What is missing, and should you make Karim a Member of the workspace?
---
**Build** permission on the semantic model is missing. No, do not make Karim a Member: that role could edit and share everything in the workspace. Give Build on this one model. Row-level security still applies to a person who has Read or Build.
:::

:::key
Give the smallest access that does the job: an item before a workspace, Viewer before Contributor, and a **security group** instead of twenty names.
:::

## How to distribute: a short guide

| Situation | Use |
|---|---|
| Many readers, several reports | **App**, with audiences |
| A small team that builds together | **Workspace roles** |
| One person, one report | **Share** |
| People who build their own reports | **Build** permission, on an endorsed model |
| Exact pages every Monday | **Subscription**, or a paginated report |
| Anyone on the internet, data that is not secret | **Publish to web** |

:::check
? Someone suggests "Publish to web" to send the salary report to the management team, because "nobody knows the link". What do you answer?
- Fine, if the link is long enough
- Fine, if the page is hidden
* Never: anyone with the link can see the data, without signing in
> Publish to web makes a public page that search engines can find. For management, use an app or share the report with named people.
:::

## Lock it in

:::cards
Report vs dashboard? :: A report has pages, filters and one model. A dashboard is one page of tiles pinned from several reports, only in the service.
Which tiles can have a data alert? :: Card, gauge and KPI tiles of a dashboard.
When is a data alert checked? :: When the data refreshes.
Whose data does a subscription email show? :: The data of the person who created the subscription.
What does Build permission allow? :: Creating new reports on a semantic model, and Analyze in Excel, without editing the model.
What is dangerous about Publish to web? :: Anyone with the link sees the data without signing in.
:::

:::explain The stock manager wants a warning when stock is low, 40 store employees must read the stock report, and an analyst wants to combine it with sales. What do you set up for each?
---
For the manager, I pin the stock card to a dashboard and set a data alert with the limit, and explain that it is checked at each refresh. For the 40 employees, I publish the workspace app with an audience for the stores. For the analyst, I give Build permission on the semantic model, not a workspace role, so they can create reports without changing the model.
:::
