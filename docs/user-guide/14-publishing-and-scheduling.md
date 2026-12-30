# Publishing and scheduling

Use this guide to schedule a post, get it approved, and see whether it really went out.

## Before you start

- **Role.** Owners, admins and editors create and change posts. Owners, admins and clients approve them. Viewers can look.
- **Server.** Nothing goes out, and no reminder arrives, unless the background worker is running. Automatic posts also need a connected account: see [Social accounts](13-social-accounts.md).
- **Plan.** Free includes 5 scheduled posts at a time, counting those that await approval. Pro and Agency have no limit.

Pictures in this guide show example records.

![Calendar showing a month of posts](../system-snapshots/04-content-calendar/calendar-desktop.jpg)

## Two ways a post goes out

- **Remind me and I will post it.** At the set time GrowAI notifies you, and the post becomes **Ready to post**. You publish it yourself.
- **Publish as (your account).** GrowAI sends the post through the connected account. This is offered only where the network allows it.

## Schedule a post

1. Open **Calendar** and select **New post**, or the plus sign on a day.
2. Choose the **Platform** and **When**. On the web, times use the workspace's time zone. The phone app uses your phone's time.
3. Write the **Post** and any **Hashtags**. The counter shows how much of the network's limit you have used, including link and hashtags.
4. Under **How it goes out**, choose a reminder or an account.
5. Optional: select **Add from media library** and choose an image or an MP4 video. It gets a public link so that the network can fetch it. Anyone with that link can see it.
6. Optional: open **Link, repeat, reminder and campaign** to add a title, link, repeat, early reminder or campaign.
7. Fix anything shown in a yellow note, then select **Schedule**. Or select **Save as draft**.

The post appears on the calendar as **Scheduled**, or as **Awaiting approval**. That means planned, not published.

## Approve a post

If **Approve posts before they are scheduled** is on in **Settings**, **Workspace**, posts by editors wait.

1. Open the post from the notification or the calendar.
2. Select **Approve**, or write a **Note to the author** and select **Request changes**. The second returns it to draft.

Approve before the planned time. A post approved up to an hour late goes out at the next check, usually within a minute. After that it needs a new time first. Editing an approved post as an editor sends it for approval again.

## Publish a reminder post by hand

1. Open the post marked **Ready to post**.
2. Select **Copy text**, then publish it on the network.
3. Come back, add the link if you like, and select **Mark as published**. In the phone app the button is **I posted it**, without a link field.

GrowAI takes your word for this. It does not check the network.

## Check what happened

| Status | Meaning |
|---|---|
| Draft | Not planned to go out |
| Awaiting approval | Waiting for someone who can approve |
| Scheduled | Waiting for its time |
| Publishing | Being sent now |
| Ready to post | Its time has come. You must post it |
| Published | The network confirmed it, or you marked it |
| Failed | It was not confirmed. Open it to see why |

On the web, open the post to see **Publishing history**. After a temporary fault GrowAI tries again by itself, up to 5 times. After a refusal, the post is **Failed** at once.

## Move, repeat or delete

- **Move:** drag the post to another day, or select **Edit**. Dragging is on the web only.
- **Repeat:** choose every day, week or month when you create it. The calendar shows only the next post. The one after is added when that one comes due. If posts need approval, approving the first one covers the whole series.
- **Delete:** removes one post. If it was **Scheduled**, a series continues with the next one. **Delete series**, on the web, removes the upcoming ones. Deleting a published post does not remove it from the network.

## Limits

- Video is published automatically only on Instagram, Facebook Pages and Threads. The network may need a few minutes to process it.
- One image per post. Carousels and stories are not published automatically.
- A post goes to one network. Create one for each.
- A published post cannot be edited in GrowAI.
- In the phone app there is no end date for a repeat.

## If something goes wrong

| Message | What to do |
|---|---|
| "Choose a time in the future" | Change **When** |
| "Instagram needs an image to publish automatically." | Add an image, or choose a reminder |
| "LinkedIn image posts cannot be published automatically. Choose a reminder instead." | Remove the image, or choose a reminder |
| "Your plan includes 5 scheduled posts at a time..." | Wait for one to go out, delete one, or change plan |
| "We could not confirm whether this was posted. Check the platform before retrying..." | Look on the network first. If it is there, select **Mark as published**. If not, **Try again** |
| "Instagram could not process the image. Use a JPEG at a public link." | Choose a JPEG |
| "Your rights to ... end on ..." | Choose another image, or an earlier date |
| "The planned time has passed..." | Edit the post, choose a new time, then approve |
| Still **Scheduled** after its time | The worker may be stopped, or automatic publishing paused. Tell your administrator |

## Next

- [Content calendar](06-content-calendar.md)
- [Media library](11-media-library.md)
- [Analytics and reports](15-analytics-and-reports.md)
