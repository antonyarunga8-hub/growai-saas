# Account and security

This guide covers signing in, passwords, two-step sign-in, your team and your data.

## Before you start

- Anyone can change their own profile, password, notifications and two-step sign-in.
- Workspace settings, invitations and the activity log need the Owner or Admin role. Only the owner can delete a workspace.
- Password reset needs email to be set up on the server.
- The Free plan includes 1 person per workspace, Pro 2, and Agency 5. The Client role needs the Agency plan and does not use a seat. The owner's plan is the one that counts.

## Sign in or reset your password

1. Enter your **Email** and **Password** and choose **Sign in**.
2. If two-step sign-in is on, type the code from your authenticator app, or a recovery code.

If you forgot your password:

1. Choose **Forgot password**, enter your email and choose **Send link**.
2. Open the link within one hour. It works once.
3. Type a new password and choose **Save password**.

Result: every device is signed out. Sign in again with the new password.

To change a password you know, open **Settings > Profile** on the web and use **Change password**. This also signs you out everywhere.

## Turn on two-step sign-in

1. Open **Settings > Security**. On the phone: **Settings > Security > Two-step sign-in**.
2. Enter your password and choose **Set up**.
3. On the web, scan the QR code with an authenticator app, or type the key. The phone shows only the key, with **Copy the key**.
4. Type the code from the authenticator app and choose **Turn on**.
5. Save the 10 recovery codes somewhere safe. They are shown once, and each works once.

Result: signing in with a password also asks for a code. To turn it off you need your password and a code. To get new recovery codes, turn it off and on again.

If you sign in only with Google, use Google's own two-step sign-in.

The pictures show example records.

![Two-step sign-in settings](../system-snapshots/11-admin-security/two-step-desktop.jpg)

## Invite people (web)

1. Open **Settings > Team**.
2. Enter an **Email**, pick a **Role** and choose **Invite**.
3. If the server cannot send email, copy the link and share it yourself. It works for 7 days and only for that address.

Result: the person appears under **Waiting to join** until they choose **Accept invitation**.

| Role | What they can do |
| --- | --- |
| Owner | Everything |
| Admin | Everything except deleting the workspace |
| Editor | Create and edit, without approving or changing settings |
| Viewer | See everything, change nothing |
| Client | See and approve work waiting for review |

The phone shows the team but cannot change it.

To leave a workspace that someone else owns, open **Settings > Team** and choose **Leave**. Clients find **Leave this workspace** on their own Settings page.

## Change workspace settings

Open **Settings > Workspace** on the web. You can change the name, niche, audience, goals, brand voice, platforms, posts per week, time zone and currency. Turn on **Approve posts before they are scheduled** if Editors' posts should wait for an owner, admin or client.

On the phone, use **Settings > Brand and goals**. It does not include the time zone or currency.

## Choose notifications

Open **Settings > Notifications** and choose what arrives in the app and by email. Security messages are always sent.

On the phone, **Remind me on this phone** adds reminders for posts you publish by hand and for tasks that are due. They are updated when you open the app, and do not show the content of the post.

## See what happened

Owners and admins can open **Settings > Activity log** to see when something changed, what it was and who did it.

![Activity log](../system-snapshots/11-admin-security/activity-desktop.jpg)

## Download or delete your data

Open **Settings > Your data** on the web.

- **Download** gives you a JSON file with your account and the workspaces you own.
- **Delete my account** needs your email typed exactly and, if you have a password, your password. It cancels your subscription and deletes the workspaces you own. It cannot be undone.

The phone can also delete the account. Its download link opens the web.

## Limits

- The owner cannot be changed or removed.
- You cannot change your email address in Settings.
- You can delete a workspace only if you own more than one.

## If something goes wrong

- "That email and password do not match, or there were too many attempts." After 10 tries from one place, wait 15 minutes.
- "That code is not correct. Check that your phone's clock is right." Set the phone's clock to automatic.
- "Password reset email is not configured on this server yet." Ask the server operator.
- "This link has expired. Request a new one."
- "Your plan includes 1 seat per workspace. Upgrade to invite more people."
- "This invitation was sent to …" Sign in with the address in the message.

## Next

- [Getting started](01-getting-started.md)
- [Dashboard](03-dashboard.md)
- [Notifications and preferences](16-notifications-and-preferences.md)
