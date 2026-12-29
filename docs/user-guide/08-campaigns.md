# Campaigns

A campaign keeps one push together: its goal, dates, budget, deliverables, posts and public page.

## Before you start

- Adding and changing campaigns needs the Owner, Admin or Editor role. Viewers can look.
- There is no plan limit on campaigns.
- Asking the AI to plan a campaign needs an OpenAI key on the server and uses your AI allowance.

## Create a campaign

1. Open **Campaigns** and choose **Add campaign**.
2. Fill in **Name** and **Status**: Planning, Active, Paused or Completed.
3. Add the **Objective** and **Brief**.
4. Add a **Budget**, a **KPI** with a **KPI target**, and the start and end dates.
5. Save.

Result: the campaign is in your list. Active campaigns also appear on Home on the web. Changing the status does not publish or start anything by itself.

The pictures show example records.

![Campaign list](../system-snapshots/05-campaigns/list-desktop.jpg)

## Link the work

- **Posts**: in the post editor, open **Link, repeat, reminder and campaign** and pick the campaign.
- **Deliverables**: open the **Deliverables** tab and add what you owe or expect, with a status and due date. On the web it is a board you can drag cards on.
- **Tasks**: use the **Tasks** tab for things to do.
- **History**: on the campaign, choose a type, write what happened and choose **Log**. On the phone, use **Add note**.

![A campaign](../system-snapshots/05-campaigns/detail-desktop.jpg)

## Record spending

1. Open the campaign and choose **Edit**.
2. Update **Spent** and save.

Result: the new figure shows in the campaign, and in **Budget and targets** of a [90-day plan](05-90-day-plan.md) whose dates overlap. GrowAI does not pay for anything or read your ad accounts, so this number is only as current as your last edit.

![Budget in a plan](../system-snapshots/05-campaigns/budget-desktop.jpg)

## Make a campaign page

A campaign page is a simple public page with a headline, text, a button and a form.

1. Open **Campaign pages** and add a landing page.
2. Fill in **Headline**, **Address** and **Body**. The page will be at `/c/` followed by the address.
3. Add a **Button label** and **Button link** if you want one.
4. Turn on **Collect leads** to show a contact form.
5. Pick the **Campaign**, turn on **Published** and save.

Result: anyone with the link can open the page. People who fill in the form become leads in your [CRM](09-crm.md). They count as newsletter subscribers only if they tick the consent box. Leads are saved even if you have reached your contact limit.

To take the page down, turn off **Published**.

## Ask the AI for a plan or review

In the [AI marketing team](04-ai-marketing-team.md), use **Plan a campaign** or **Review campaigns**. An owner or admin approves the proposal. An approved plan is saved as a campaign that is not running yet.

## Undo a change

Open the campaign, find **Earlier versions** and choose **Restore**.

## On the phone

Campaigns and Campaign pages are under **More**. You can add, edit, delete, restore and add notes. Lists replace the board.

![Campaigns on the phone](../system-snapshots/10-mobile/android-campaigns.jpg)

## Limits

- GrowAI does not run adverts, and it never spends money.
- The campaign page in GrowAI does not show progress towards the KPI target. To follow progress, set an objective with the same metric and dates in Analytics. Objectives count the whole workspace, not only this campaign.
- A campaign page has one fixed design.

## If something goes wrong

- "The end date must be after the start date"
- "Address must be 3–60 lowercase letters, numbers or dashes"
- "A record with those details already exists" for a campaign page means the address is taken. Choose another.
- "You do not have permission to do that". Ask an owner or admin about your role.

## Next

- [CRM](09-crm.md)
- [Content calendar](06-content-calendar.md)
- [CMS](10-cms.md)
- [Analytics and reports](15-analytics-and-reports.md)
