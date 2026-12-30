# Social accounts

Use this guide to connect your accounts on other networks, check their state and disconnect them.

## Before you start

- **Role.** Owners and admins connect and disconnect. Editors can use **Sync now**. Viewers can look. Clients cannot open the page.
- **Server.** Nothing connects out of the box. For each network, the server operator must register an app with that network, enter its credentials and, for most, pass the network's review. Until then the card says "Not set up on this server".
- **Plan.** Free includes 2 connected accounts, Pro 10. Agency has no limit.

These connections have been tested against simulated answers, not against the live networks. Try one test account first.

Pictures in this guide show example records. No network is set up on the server in the picture.

![Social accounts page listing each network and what it needs](../system-snapshots/08-automation/accounts-desktop.jpg)

## What each network allows

"Automatic" means GrowAI can publish through a connected account. "Reminder" means it tells you when it is time, and you post by hand.

| Network | Text | Image | Video | Figures collected | Comments in the inbox |
|---|---|---|---|---|---|
| Instagram | Reminder | Automatic | Automatic, as a reel | Followers, post results | Yes |
| Facebook | Automatic | Automatic | Automatic | Followers, post results | Yes |
| Threads | Automatic | Automatic | Automatic | Followers | No |
| LinkedIn | Automatic | Reminder | Reminder | None | No |
| X | Automatic | Reminder | Reminder | Followers, post results | No |
| Reddit | Automatic | Reminder | Reminder | None | No |
| YouTube | Reminder | Reminder | Reminder | Followers, watch time | Yes |
| TikTok | Reminder | Reminder | Reminder | Followers | No |

## What each network needs first

| Network | Conditions | Server settings |
|---|---|---|
| Instagram | Professional account linked to a Facebook Page. Meta App Review for public use. An image or video at a public link for every automatic post | `META_APP_ID`, `META_APP_SECRET` |
| Facebook | A Page, not a personal profile. Meta App Review for public use | Same as Instagram |
| Threads | A Threads app from Meta, with App Review for public use | `THREADS_APP_ID`, `THREADS_APP_SECRET` |
| LinkedIn | "Share on LinkedIn" access. Posts go to your personal profile, not a company page | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` |
| X | A developer app with API access. X charges for API use | `X_CLIENT_ID`, `X_CLIENT_SECRET` |
| Reddit | A registered app. Posts go to your own profile only, not to communities | `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET` |
| YouTube | YouTube Data and Analytics APIs enabled, and Google verification for public use | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| TikTok | A TikTok app. TikTok keeps API posts private until an app passes its audit, so GrowAI only reminds you | `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` |

The operator's checklist is in [Integrations](../INTEGRATIONS.md).

## Connect an account

1. Open **Social accounts** under **Grow**.
2. Under **Add an account**, find the network and select **Connect**. The button appears only if the network is set up.
3. Sign in on the network's own page and agree to the access it lists. GrowAI never sees that password.
4. You return to GrowAI and see "Connected" with the network's name. The account is listed under **Connected**, and its first sync starts.

For Facebook and Instagram, every Page or linked account that the sign-in returns is added, up to your plan's limit. Disconnect those you do not want.

In the phone app, open **More**, **Social accounts**, **Open in browser**. Connecting finishes in the browser, where you must be signed in to GrowAI.

## Keep an account working

- GrowAI collects figures once a day, and comments about every 30 minutes on the networks that support them.
- Select **Sync now** to start a sync. You see "Sync started". New figures appear when it finishes.
- If access ends, the account shows **Expired** and owners and admins get a notification. Select **Reconnect**. On the phone, use the web page for this.
- Automatic posts that come due while access is rejected fail. They do not wait. Reconnect, then use **Try again** on each one.

## Disconnect an account

1. Select **Disconnect** next to the account, then confirm.
2. GrowAI deletes its stored access. Upcoming automatic posts become reminders. History stays.
3. To withdraw the permission fully, also remove GrowAI in the network's own settings.

## Limits

- Direct messages are not collected from any network.
- GrowAI does not follow people, scrape pages or send replies in bulk.
- LinkedIn and Reddit give no figures here. Add them by hand in Analytics.

## If something goes wrong

| Message | What to do |
|---|---|
| "The connection request expired. Please try again." | You have 10 minutes. Start again in the same browser, signed in as the same person |
| "The connection was cancelled." | Agree to the access on the network's page |
| "No professional Instagram account is linked to your Facebook Pages." | Switch the Instagram account to professional and link it to a Page |
| "... did not complete the connection. Please try again." | Try again. If it repeats, the operator should check the app's settings with that network |
| "Your plan includes 2 connected accounts. Upgrade to add more." | Disconnect one, or change plan |
| "Access has expired. Reconnect the account." | Select **Reconnect** |

## Next

- [Publishing and scheduling](14-publishing-and-scheduling.md)
- [Analytics and reports](15-analytics-and-reports.md)
