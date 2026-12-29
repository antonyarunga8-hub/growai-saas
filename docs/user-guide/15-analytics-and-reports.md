# Analytics and reports

Use this guide to see your figures, add missing ones, set targets and save reports.

## Before you start

- **Role.** Owners, admins, editors and viewers can see Analytics. Owners, admins and editors add figures, objectives and reports. Clients see saved reports only.
- **Server.** Automatic figures need a connected account: see [Social accounts](13-social-accounts.md). Everything else works without one.
- **Plan.** The **Agency** report needs the Agency plan. The rest is on every plan.

Pictures in this guide show example records. The figures were typed in for the picture and are not results.

![Analytics overview with example figures](../system-snapshots/09-analytics/overview-desktop.jpg)

## Read the overview

1. Open **Analytics** under **Grow**.
2. Choose a period: last 7, 30 or 90 days, or last year.
3. Read the four figures at the top: **Posts published**, **Page views** (your bio and campaign pages), **Leads** and **Revenue** (orders recorded as paid).
4. Below, each network has its own card. It says whether figures came from the platform, were entered by hand, or were imported.

A dash or a missing line means that nothing was measured. GrowAI does not fill gaps with estimates.

**From view to order** compares views, clicks, leads and orders. **Average engagements by posting time** appears once published posts have results. With fewer than 10 such posts, treat it as a hint.

An **Estimate** of followers appears only with at least 14 days of history, and only if the method did better on your past data than assuming no change. It is a range, not a promise.

![Analytics in a new workspace](../system-snapshots/09-analytics/empty-desktop.jpg)

## Add figures by hand

1. Select **Add numbers**.
2. Choose the **Platform** and **Date**. Copy the figures from the network's own insights page. Leave out what you do not know.
3. Select **Save numbers**. You see "1 saved".

If a connected account already supplied that day, its figures are kept and yours are not saved.

## Import a CSV file (web only)

1. Select **Add numbers**, then **Import a CSV file instead**.
2. Choose a file whose first row has these exact column names, in any order: `date`, `platform`, `followers`, `reach`, `impressions`, `engagements`, `profileVisits`, `watchMinutes`. Only `date` and at least one figure are needed.
3. Write dates as `2026-12-28` and numbers without separators. Without a `platform` column, the platform chosen in the form is used.

One file can hold up to 1,000 rows. Other columns are ignored.

## Add results to a post

Open a published post in the calendar, fill in what you know under **Results** and select **Save results**. If the network supplies results, they appear there instead.

## Set an objective (web)

1. Open the **Objectives** tab and add an objective.
2. Choose what it is **Measured by**: posts published, followers gained, engagements, leads, orders or revenue.
3. Set the **Target**, **Starts** and **Ends**, then save.

Progress is counted from your records. The phone app shows objectives inside the 90-day plan, not in Analytics.

## Create and share a report

1. Open **Reports**.
2. Choose the **Report** and **Period**. "Usual for this report" means 7 days for weekly and 30 days for the others. A campaign report also needs a campaign.
3. Select **Create report**. It opens and is saved with the figures as they stand now.
4. Use **Download CSV** or **Print or save as PDF** to share it.

![Reports page](../system-snapshots/09-analytics/reports-desktop.jpg)

To get one every Monday, turn on the ready-made automation "Weekly performance report". It is saved under Reports, not emailed.

In the phone app, open **More**, **Reports** and select a type. Campaign and agency reports, the period, CSV and printing are on the web.

## Limits

- Figures from other networks are limited to what each one shares. LinkedIn and Reddit share none here.
- Automatic post results are refreshed for 30 days after publishing.
- A saved report does not update. Deleting it cannot be undone.
- Reports have no public link.

## If something goes wrong

| Message | What to do |
|---|---|
| "The file needs a header row with a 'date' column" | Correct the first row |
| "2027-01-05 is in the future" | Use today's date or earlier |
| "1 kept from the platform" | That day already has figures from the connected account |
| "Agency reports are part of the Agency plan" | Choose another report |
| "No forecast: it needs 14 days of history with a trend that beats guessing." | Nothing is wrong. Keep adding figures |

## Next

- [90-day plan](05-90-day-plan.md)
- [Campaigns](08-campaigns.md)
- [Automations and webhooks](12-automation.md)
