# Troubleshooting and FAQ

Use this guide when something does not work, or when you want a short answer.

## Before you start

- **Role.** Many problems are a missing permission. Your role is shown in **Settings**, **Team**, and next to the workspace name in the phone app's **Settings**.
- **Server.** Some features depend on services that the server operator sets up. The screens say so when one is missing.
- **Plan.** Limits belong to the workspace owner's plan. See **Settings**, **Plan and billing**.

## Signing in

| What you see | What to do |
|---|---|
| "That email and password do not match, or there were too many attempts." | Check both. After 10 attempts from one place, wait 15 minutes |
| "That code is not correct. Codes change every 30 seconds and work once." | Wait for the next code. Check that your phone's clock is right |
| You lost your authenticator | Type a recovery code instead. Each works once |
| No email arrives after **Forgot password** | Check spam. If the server cannot send email, no link can arrive. Ask your administrator |
| "This account cannot sign in. Contact support if you think that is a mistake." | The account may be suspended. Contact the people who run your server |
| "New registrations are paused for maintenance. Please try again later." | New accounts are switched off for now |

## Something is missing or locked

| What you see | What to do |
|---|---|
| "Your role in this workspace does not include this area..." | Check the open workspace, then ask an owner or admin |
| "You do not have permission to do that" | Ask someone with a higher role to do it |
| A message that starts "Your plan includes..." | You reached a limit. Remove something, or the owner can change plan |
| "Paid plans are not available on this server yet." | The operator has not set up payments. Everyone stays on Free |
| "Not set up on this server" on a social network | The operator must add that network first |

## AI

| What you see | What to do |
|---|---|
| "... is not configured on this server yet." | The operator must set up an AI provider |
| "You have used today's 15 generations. They reset at midnight UTC, or upgrade for more." | Wait, or change plan |
| "AI generation is paused until tomorrow. Please try again later." | The server's daily budget is used up |
| "The AI service is not responding right now. Nothing was counted against your plan." | Try again in a few minutes |
| "This request was declined by our content safety check. Please rephrase it." | Change the wording |

## Posts

| What you see | What to do |
|---|---|
| **Scheduled**, but its time has passed | The background worker may be stopped, or automatic publishing paused. Tell your administrator |
| **Ready to post** | It is a reminder post. Publish it yourself, then mark it as published |
| **Awaiting approval** | An owner, admin or client must approve it |
| **Failed** with "We could not confirm whether this was posted..." | Look on the network first, so that it is not posted twice |
| **Failed** with "Access was rejected..." | Reconnect the account, then select **Try again** |

More is in [Publishing and scheduling](14-publishing-and-scheduling.md).

## Common questions

**Why do I see zeros or dashes?**
A new workspace has no records. A dash means that nothing was measured. GrowAI does not make up figures.

**Does GrowAI post for me?**
Only through a connected account, on networks that allow it. Video goes out by itself only on Instagram, Facebook Pages and Threads. Otherwise it reminds you.

**Does "Published" mean that it is really online?**
It means the network confirmed it, or that a person marked it as published. GrowAI does not check posts that you mark yourself.

**Can the AI do things without asking me?**
It proposes, and people approve. You can let a role save drafts and tasks without asking. See [AI marketing team](04-ai-marketing-team.md).

**Will it get me more followers or sales?**
No tool can promise that. GrowAI helps you plan, publish and measure.

**Why is a time different on my phone?**
The web uses the workspace's time zone for posts. The phone app uses the phone's.

**Why did a reminder not appear on my phone?**
The phone plans reminders when you open the app. See [Notifications and preferences](16-notifications-and-preferences.md).

**Can I get the app from Google Play or the App Store?**
No. See [Android app](17-android-app.md) and [iOS app](18-ios-app.md).

**Can I undo a deletion?**
No, except that templates, documents, campaigns and campaign pages keep earlier versions while they exist.

**Can I use it offline?**
No. The phone app can show a screen it has already loaded, but it cannot save.

**Can GrowAI answer direct messages?**
No. It collects comments from connected Facebook Pages, Instagram and YouTube accounts only.

## Ask for help

1. Open **Support**. On the phone it is under **More**.
2. Say what you did, what you expected and what happened. Copy the exact message.
3. Select **Send**. In the phone app, select **Ask for help** and follow the two questions.

You are notified in the app when someone answers. Never include a password or card number.

If you cannot sign in, you cannot reach this page. Contact the people who run your server another way.

## Limits

- GrowAI cannot see why another network refused something beyond the message that network returns.
- There is no public status page.

## Next

- [Account and security](02-account-and-security.md)
- [Administrator guide](22-administrator.md)
