# Automations and webhooks

Use this guide to make GrowAI do routine work when something happens, and to exchange events with other software.

## Before you start

- **Role.** Owners and admins create, edit, switch and delete automations and webhooks. Editors and viewers can look at automations. Clients cannot open the page.
- **Server.** Automations need the background worker (or its timed call) to be running. AI steps need an AI provider. The email step needs an email service. Your server operator sets these up.
- **Plan.** Free includes 2 automations, counting those that are off. Pro and Agency have no limit. A workspace can have 20 webhooks on any plan.

Pictures in this guide show example records.

![Automations page with ready-made automations and recent runs](../system-snapshots/08-automation/list-desktop.jpg)

## Turn on a ready-made automation

1. Open **Automations** under **Earn & automate**.
2. Under **Ready-made**, find one, such as "Follow up with new leads" or "Alert me when publishing fails".
3. Select **Turn on**. You see "Automation is on", and it moves to **Your automations**.

## Build your own (web only)

1. Select **New automation**.
2. Type a **Name**.
3. Under **When**, choose what starts it.
4. Optional: under **Only if**, select **Add condition**. Every condition must be true.
5. Under **Do this**, choose an action and fill in its fields. Select **Add action** for more, up to 10. They run in order.
6. Optional: switch on **Ask before running**. Each run then waits for approval.
7. Select **Save automation**.

![Building an automation](../system-snapshots/08-automation/editor-desktop.jpg)

Text can include details of the event, such as `{{name}}`. The form lists the ones that work for the trigger you chose.

**Triggers**

| Area | Triggers |
|---|---|
| Contacts and sales | A new lead arrives, An order is requested, A contact moves to another stage, A deal is won |
| Tasks and campaigns | A task is overdue, A task is completed, A campaign ends within 3 days |
| Content | Content is sent for review, Content is approved, A post is published, Publishing fails, You fall behind your weekly posting target |
| Other | A negative message arrives, Another app sends a webhook, Every day, Every Monday |

Days start at midnight UTC. "You fall behind" is checked from Friday. "A post is published" covers posts GrowAI published itself and posts you marked as published. A message only counts as negative after someone asks for a reply suggestion in the inbox, because that is when it is classified.

**Actions:** Notify the team, Create a task, Email owners and admins, Tag the contact, Generate a report, Draft content ideas with AI, Move the contact to a stage, Add the person as a contact, Wait (1 to 90 days), Assign to the AI team, Send a webhook.

## Check, approve or retry a run

1. Look at **Recent runs** on the same page. It lists the last 50 with their result and any error.
2. For a run that awaits approval, select **Approve** or **Reject**.
3. For a failed run, fix the cause and select **Retry**. It continues after the last step that worked.

Owners and admins can do this, and are notified when a run is waiting.

## Send events to other software

1. Open **Settings**, **Webhooks**.
2. Set **Direction** to **Send from GrowAI**. Add a **Name** and an **Address** that starts with `https://`.
3. Select **Add webhook**, then **Copy** the secret. It is shown only once.
4. Select **Send a test**. You see "Delivered", or the reason it failed.
5. In an automation, add the action **Send a webhook** and choose it.

![Webhooks in Settings](../system-snapshots/08-automation/webhooks-desktop.jpg)

For the developer at the other end: the `X-GrowAI-Signature` header is `t=<seconds>,v1=<signature>`. The signature is an HMAC-SHA256, in hexadecimal, of `<seconds>.<request body>` made with the secret.

## Let other software start an automation

1. In **Settings**, **Webhooks**, set **Direction** to **Receive in GrowAI**, add a name and select **Add webhook**.
2. Copy the address. It is shown only once, and anyone who has it can start your automations.
3. Build an automation with the trigger **Another app sends a webhook**. If you have several webhooks, add the condition **Source** equals the webhook's name.
4. Have the other software send JSON to the address with `POST`. It may contain `event`, `name`, `email` and `message`, all as text. The answer is `{"ok":true}`.

To save the sender as a contact, use **Add the person as a contact** as the first action. Later steps can then tag or move that contact.

## In the phone app

**More**, **Automations** lets you turn automations on or off, delete them, add ready-made ones, and approve or reject runs. Building, editing and **Retry** are on the web.

## Limits

- An automation is one straight list of steps. There are no branches.
- No action sends a message or email to a contact.
- Steps that need a contact are skipped if the event has none.
- Switching an automation off stops its waiting runs when they are next due.
- Webhook addresses must be on the public internet. Redirects are not followed.

## If something goes wrong

| Message | What to do |
|---|---|
| "Your plan includes 2 automations. Upgrade for more." | Delete one, or change plan |
| "The webhook was removed. Choose another one." | Edit the automation and pick another webhook |
| "No answer within 10 seconds" or "Could not connect" | Check that the receiving service is up, then retry |
| "Unknown address" (sent to the other software) | The webhook is off or deleted, or the address is wrong |
| "Skipped: this server has no email service" | No email was sent. Ask the server operator to set up email |
| "Skipped: add your niche in workspace settings first" | Fill in **Niche** in **Settings**, **Workspace** |

## Next

- [AI marketing team](04-ai-marketing-team.md)
- [CRM](09-crm.md)
- [Notifications and preferences](16-notifications-and-preferences.md)
