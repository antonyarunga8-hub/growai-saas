# Notifications and preferences

Use this guide to read notifications and choose what reaches you, and how.

## Before you start

- **Role.** Everyone has their own notifications and preferences. What arrives depends on your role.
- **Server.** Email needs an email service set up by the server operator. Time-based notices, such as due posts, need the background worker.
- **Plan.** No limits.

There are four channels:

| Channel | Where | How it starts |
|---|---|---|
| In the app | The bell, on the web and phone | On for everything |
| Email | Your account address | On for publishing, billing and security |
| Browser alert | This browser, also when GrowAI is closed | Off until you turn it on |
| Reminders on this phone | The phone's own notifications | Off until you turn it on |

The server cannot alert the phone app. The phone makes its own reminders instead.

## Read your notifications

1. Select the bell at the top. The number is how many are unread. The web page checks for new ones every minute.
2. Select a notification to open what it is about. It is then marked as read.
3. Select **Mark all as read** to clear the rest.

The page shows your latest 60. Read ones are deleted after 90 days. Announcements from the people who run your server appear at the top.

## Who gets what

| About | Examples | Sent to |
|---|---|---|
| Publishing and approvals | A post is due, failed or was approved | Owners, admins, editors |
| Publishing and approvals | A post needs approval | Owners, admins, clients |
| Publishing and approvals | A social account must be reconnected | Owners, admins |
| Campaigns and planning | A campaign ends soon, a plan review is ready | Owners, admins, editors |
| Leads, orders and follow-ups | A new lead, an order request, a follow-up | Owners, admins, editors |
| Automations | A run is waiting for approval | Owners, admins |
| Automations | The "Notify the team" step of an automation | Owners, admins, editors |
| Billing | A payment failed, your plan changed | The person who pays |
| Security | Your password or two-step sign-in changed | You |
| Support and product news | Support replied to you | You |

A reminder for a task that is assigned to someone goes only to that person. Viewers receive only notices about their own account.

## Choose what you receive

1. Open **Settings**, **Notifications**.
2. Tick or clear **In the app**, **By email** and **Browser alert** for each line. Each change is saved at once.

Security is always sent, to protect your account. Your choices apply to all your workspaces.

In the phone app, open **More**, **Settings**, **Email notifications**. Only email can be changed there. The Security switch has no effect.

## Turn on alerts in your browser

1. Open **Settings**, **Notifications**.
2. Switch on **Alerts in this browser** and allow notifications when the browser asks.

Do this in every browser where you want alerts, up to ten. An alert shows only the title, because others may see your screen. Select it to open GrowAI. Signing out turns alerts off in that browser. Some browsers show alerts only while the browser itself is running. On an iPhone, Safari allows this only after you add GrowAI to the Home Screen.

## Turn on reminders on your phone

The phone can remind you about posts you publish by hand and tasks that are due.

Pictures in this guide show example records.

![Settings in the Android app](../system-snapshots/10-mobile/android-settings.jpg)

1. In the phone app, open **More**, **Settings**.
2. Under **On this phone**, switch on **Remind me on this phone**.
3. Allow notifications when the phone asks.

Reminders for tasks come at 9 in the morning, phone time, on the due date. For privacy the text never shows the post, the task or a name. Tap a reminder to open it in GrowAI.

Good to know:

- The phone plans the next 50 reminders each time you open the app. Open it now and then. Something added or moved on the web since then is not known to the phone.
- They cover the workspace that is open, and everyone's tasks in it, not only yours.
- They may come a little late, because the phone chooses the moment to save battery.
- Signing out turns them off.
- Clients do not have this switch.

## Limits

- There is no daily summary, SMS or chat message.
- You cannot mute one workspace or one campaign.

## If something goes wrong

| What you see | What to do |
|---|---|
| "This server cannot send email yet, so only in-app notifications arrive." | Ask your administrator to set up email |
| "Allow notifications for GrowAI in your phone's settings first." | Allow them in the phone's settings, then switch the reminder on again |
| Nothing arrives when posts are due | The background worker may be stopped. Tell your administrator |

## Next

- [Publishing and scheduling](14-publishing-and-scheduling.md)
- [Automations and webhooks](12-automation.md)
- [Android app](17-android-app.md) and [iOS app](18-ios-app.md)
