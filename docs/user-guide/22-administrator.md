# Administrator guide

Use this guide if you run a GrowAI server and look after its users, services and health.

This is not about the **Admin** role inside a workspace. For that, see [Account and security](02-account-and-security.md).

## Before you start

- **Access.** The **Admin console** is for platform staff. Other people get "not found".

| Platform access | Can do |
|---|---|
| Support | See everything except the audit log, and answer support messages |
| Super admin | All of that, plus change users, use switches, make announcements, retry jobs and read the audit log |

- **Server.** You need command-line access to create the first super admin.
- **Web only.** The console is not in the phone apps.

This guide has no pictures of the console.

## Create the first super admin

1. Ask the person to register normally.
2. On the server, with the production settings loaded, run:

   ```bash
   npm run admin:grant -- person@example.test
   ```

3. You see "person@example.test is now a super admin." After a reload, **Admin console** appears at the bottom of their menu.

Later staff can be added in the console. Turn on two-step sign-in for every staff account. The software does not force this.

## Check health

1. Open **Admin console**, **Overview**.
2. Under **Health**, look at **Scheduler**. It should be recent. If a red note says it was last seen minutes ago or has never run, nothing is being published. Start the worker or fix the timed call.
3. Look at **Oldest waiting job** and **Failed posts**.
4. Under **Services on this server**, each service shows **Configured** or **Not set**. "Configured" means that settings are present. It does not prove that they work.

`GET /api/health` answers `{"status":"ok"}` when the server and database are ready. Use it for an outside check.

## Set up services

Each of these is off until you add its settings:

| Service | Without it |
|---|---|
| OpenAI | No AI features |
| Email (Resend) | No password resets, confirmations, invitations or notices by email. Invitations can be shared as a link |
| Stripe and its webhook | No paid plans |
| Object storage | Files stay on one machine |
| Google sign-in | Email and password only |
| YouTube public data | No automatic competitor figures |
| Each social network | No connections to it. Most need the network's review first |

See [Deployment](../../DEPLOYMENT.md), [Integrations](../INTEGRATIONS.md) and [Operations](../OPERATIONS.md). Never put keys in a support message or an announcement.

## Manage users

1. Open **Users** and search by name or email.
2. Select **Change** next to the person.
3. Set **Plan**, **Platform access** or **Suspended**.
4. Type a **Reason**. It goes in the audit log. Select **Save**.

A suspended person is signed out everywhere and cannot sign in. In the list they are shown as "Rejected". Posts already scheduled in their workspaces still go out. You cannot change your own access.

You cannot change the plan of someone with a Stripe subscription. They do that themselves under **Settings**, **Plan and billing**.

## Pause something for everyone

1. Open **Operations**.
2. Under **Switches**, turn one off. It works at once.

| Switch | When off |
|---|---|
| New registrations | Nobody can register with email and password. New people can still join with Google, if Google sign-in is set up |
| AI generation | All AI requests are refused |
| Automatic publishing | Automatic posts wait and go out after you turn it on again. Reminders continue. A post for which someone selects **Try again** is still sent |

## Announce something

In **Operations**, **Announcements**, type a title and message, choose 1, 7 or 30 days and select **Announce**. People see it on their notifications page. It sends no email and does not change the number on the bell. Select **End** to remove it early.

## Look at failures

**Operations** also shows:

- **Jobs that gave up:** background work that failed for good, with its error. **Retry** queues it again. This helps for email and syncs. It does not resend a failed post or automation run. Someone in the workspace must use **Try again** on the post, or **Retry** under **Automations**.
- **Publishing failures:** the last 30 failed posts and why.

## Answer support messages

1. Open **Support**. Open tickets are listed, newest first. People on a paid plan are marked "High".
2. Read the conversation and type a reply.
3. Select **Reply**, or **Reply and close**. The person is notified in the app. A reply from them opens the ticket again.

## Read the audit log

Super admins open **Audit log** and can filter by auth, security, admin, billing or data. It shows when, who, what and details.

Owners and admins of a workspace have their own, shorter list under **Settings**, **Activity log**.

![The activity log of one workspace, with example records](../system-snapshots/11-admin-security/activity-desktop.jpg)

## Limits

- The console cannot show a workspace's content, sign in as someone else, reset a password or turn off someone's two-step sign-in.
- It cannot delete users. They delete their own accounts.
- It has no settings screen for keys. Those stay on the server.

## If something goes wrong

| Message | What to do |
|---|---|
| "Give a reason for the audit log" | Type at least 3 characters |
| "This plan is managed by an active Stripe subscription" | Let the person change it in billing |
| "You cannot change your own access" | Ask another super admin |
| "That job is not waiting for a retry" | Someone already retried it. Reload |

## Next

- [Troubleshooting and FAQ](20-troubleshooting-and-faq.md)
- [Privacy, export and deletion](21-privacy-export-and-deletion.md)
