:::hook
The Sfax store manager should see Sfax numbers, and only Sfax numbers, in the same report the owner uses for all cities. Building five copies of the report would be a nightmare. **Row-level security (RLS)** filters the data per user, inside one semantic model.
:::

## Row-level security in two steps

1. **In Desktop: define roles.** Modeling → Manage roles → New role "Sfax manager", table Customer, DAX filter: `[City] = "Sfax"`. A role is a DAX expression that must be TRUE for a row to be visible.
2. **In the service: assign members.** On the semantic model → Security, add users or (better) security groups to each role.

Because filters flow through relationships, a filter on Customer also filters Sales. The manager's [Total Sales] is Sfax only, everywhere.

:::dax by=Product[Category] filter=Customer[City]:Sfax
Total Sales = SUM(Sales[Amount])
:::

The block above is what a member of the "Sfax manager" role would see: the role's filter is applied before any visual filter.

:::check
? Where do you assign people to RLS roles?
- In Power BI Desktop, in Manage roles
* In the Power BI service, on the semantic model's Security page
- In the workspace settings
> Roles and their DAX filters are defined in Desktop; membership is managed in the service.
:::

## Dynamic RLS

One role per city does not scale. With a table that maps users to cities (UserCity: Email, City), one role does it all:

```dax
-- Role "City managers", filter on table UserCity:
[Email] = USERPRINCIPALNAME()
```

Relate UserCity[City] to a City dimension, so the filter flows to Sales. USERPRINCIPALNAME() returns the signed-in user's email (UPN). Each user sees only the cities listed for them.

When each person has exactly one city, you can skip the extra relationship and put the rule directly on Customer:

```dax
-- Role "City managers", filter on table Customer:
[City] = LOOKUPVALUE ( UserCity[City], UserCity[Email], USERPRINCIPALNAME () )
```

:::key
Static RLS: a hard-coded value per role. Dynamic RLS: one role that compares a security table with USERPRINCIPALNAME().
:::

## Testing

- In Desktop: **Modeling → View as** → choose a role (and for dynamic RLS, "Other user" with an email).
- In the service: Security → "..." → **Test as role**.

:::predict A user is a **Member** of the workspace and also in the "Sfax manager" role. What do they see in the report?
---
**All cities.** RLS only restricts users with the **Viewer** role (or app/shared consumers). Admins, Members and Contributors of the workspace can edit the model, so RLS does not apply to them. Give consumers Viewer access or an app.
:::

:::mistake
Hiding a page or a visual and calling it security. Hidden pages, filters and visuals are presentation, not protection: users can still reach the data through other visuals, Analyze in Excel or exports. Only RLS (and object-level security for columns/tables) restricts data.
:::

## Governance in the service

- **Sensitivity labels** (Microsoft Purview Information Protection), such as "Confidential", follow the data into exports.
- **Endorsement**: mark trusted items so people reuse them instead of building their own. **Promoted**: any owner can say "ready to use". **Certified**: a reviewer named by the administrator confirms the quality. **Master data**: the official source for things like product codes.
- **Lineage view** shows which reports depend on which semantic models and sources.
- **Object-level security (OLS)** hides whole tables or columns, such as UnitCost, from a role. You set it in Desktop's TMDL view or with Tabular Editor. A visual that uses a hidden column shows an error to that role.

## Lock it in

:::cards
What is RLS? :: Row-level security: DAX filters per role, so each user sees only permitted rows of one shared model.
Where are roles defined and where are members assigned? :: Defined in Desktop (Manage roles); members assigned in the service (Security).
What does USERPRINCIPALNAME() return? :: The signed-in user's UPN (usually their email), used for dynamic RLS.
Who is not restricted by RLS in a workspace? :: Admins, Members and Contributors.
How do you test RLS in Desktop? :: Modeling → View as → role (and Other user).
Promoted vs Certified? :: Both endorse content; Certified is granted by authorised reviewers per tenant policy.
Is hiding a page security? :: No. Only RLS/OLS restrict data.
:::

:::explain Design RLS for Velo Tunis: the owner sees everything, each of five store managers sees their city, and a regional manager sees Sousse and Nabeul.
---
Create a UserCity table with one row per user and city they may see (the regional manager has two rows). Relate it to the city dimension so it filters Sales, and define one role with the filter [Email] = USERPRINCIPALNAME() on UserCity. Add the managers' security group to that role in the service. The owner gets a second role without any filter, or is a workspace Member, whom RLS does not restrict. Test each case with View as.
:::
