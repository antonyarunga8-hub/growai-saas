# Privacy, export and deletion

Use this guide to download your data, delete a workspace or delete your account.

## Before you start

- **Role.** Anyone can download or delete their own account. Only the owner can delete a workspace.
- **Server.** Nothing extra is needed. If you have a paid subscription, the payment service must answer before an account can be deleted.
- **Plan.** The same on every plan.

Pictures in this guide show example records.

![Your data page in Settings](../system-snapshots/11-admin-security/privacy-desktop.jpg)

## Download your data

1. On the web, open **Settings**, **Your data**.
2. Under **Download your data**, select **Download**.
3. Your browser saves `growai-export.json`.

In the phone app, **More**, **Settings**, **Download your data** opens this page in the browser. You may have to sign in there.

| In the file | Not in the file |
|---|---|
| Your profile, notifications, payments and support messages | Your password, two-step sign-in key and recovery codes |
| Every workspace you own: posts, contacts, deals, campaigns, content, plans, figures, reports, automations and more | Access to social accounts, and webhook secrets |
| Details of media files, such as name and alt text | The media files themselves. Download those from **Media** first |
| Names of other workspaces you belong to | What is inside workspaces that other people own |

JSON is meant for computers. For a spreadsheet, open a list in the CRM on the web and export it as CSV.

The file holds personal data about you and your contacts. Keep it somewhere safe.

## Delete one workspace

1. Open the workspace. Then open **Settings**, **Workspace**.
2. Under **Delete this workspace**, type its name.
3. Select **Delete workspace**.

Its posts, contacts, media and connections are removed for everyone. This cannot be undone. The section appears only if you are its owner and belong to more than one workspace. The last workspace you own can only go with your account.

## Delete your account

Download your data first if you may need it.

1. On the web, open **Settings**, **Your data**.
2. Under **Delete your account**, type your email address.
3. Select **Delete my account**. You are signed out.

In the phone app, open **More**, **Settings**, select **Delete account**, then **Continue**. Type your email and select **Delete account**.

This happens at once and cannot be undone:

- Your account, and every workspace you own with its files, is deleted for everyone who uses it.
- An active subscription is cancelled first. If that fails, nothing is deleted.
- In workspaces that **other people own**, the scheduled and published posts you created are deleted from GrowAI. So are the studio results you made and the bio page, if you created it. Contacts, campaigns and content items stay. Agree with the owner before you delete.

Posts that are already on a social network stay there. Delete them on that network.

## What may remain

- Security records, such as sign-ins, are kept without your name.
- Backups expire on the server operator's own schedule. Ask them how long that is.
- Payment services keep records that the law requires.

## Remove access without deleting everything

- **Social accounts:** disconnect them in **Social accounts**. GrowAI deletes its stored access. Then remove GrowAI in the network's own settings too.
- **A workspace that someone else owns:** open **Settings**, **Team** and select **Leave**. Your work stays there. Clients cannot open that page, so they ask an owner or admin to remove them.

## What GrowAI collects

The **Privacy notice** on your server explains what is collected, why and who receives it. In short: AI requests go to the AI provider, payments to Stripe, and posts to the networks you connect. Visits to your public pages are counted with a code that changes every day, not with the visitor's address.

If you store contacts in GrowAI, you decide how their data is used. You also have to answer their requests to see or delete it.

## Limits

- An export cannot be loaded back into GrowAI.
- You cannot transfer a workspace to another owner in GrowAI.
- You can ask for 5 exports an hour.

## If something goes wrong

| Message | What to do |
|---|---|
| "Type your account email exactly to confirm" | Use the address shown in **Settings**, **Profile** |
| "This is your only workspace. Delete your account instead." | Create another workspace first, or delete the account |
| "Too many requests. Please wait a moment and try again." | Wait an hour. If your browser saved this message as a file, delete the file |
| "Something went wrong on our side. Please try again." while deleting | If you can still sign in, your account was not deleted. Try again later or ask support |

## Next

- [Account and security](02-account-and-security.md)
- [Social accounts](13-social-accounts.md)
