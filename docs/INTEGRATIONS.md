# Integrations

What each adapter in this repository does, and what the provider asks for first. **None of these has been run against the live service**: no credentials were available. They are tested against recorded-style responses only. Connect one test account per platform before offering it to customers.

"Reminder" means GrowAI notifies you at the scheduled time and hands you the finished post. It never reports a post as published unless the platform confirmed it or you said so.

| Platform | Automatic posts | Reminder | Figures collected | Comments and replies | Before the public can use it |
|---|---|---|---|---|---|
| Instagram | Image, video (as a reel) | Stories | Followers, post results | Yes | Professional account linked to a Facebook Page; Meta App Review. Images and videos need a public link ([rules](https://developers.facebook.com/documentation/instagram-platform/content-publishing)) |
| Facebook Pages | Text, image, video | Stories | Followers, post results | Yes | Meta App Review |
| Threads | Text, image, video | None | Followers | No | Threads app, App Review |
| LinkedIn | Text (personal profile) | Image, video | None at this access level | No | "Share on LinkedIn" and "Sign In with LinkedIn" products |
| X | Text | Image, video | Followers, post results | No | Developer app. X charges for API use: check current prices before enabling |
| Reddit | Text, own profile only | Image, communities | None | No | App registration. Confirm Reddit's current policy for commercial use |
| YouTube | None | Video | Subscribers, watch time | Yes | Google verification for the requested scopes |
| TikTok | None | All | Followers | No | App review. Posts by unaudited apps stay private ([rules](https://developers.tiktok.com/docs/en/content-sharing-guidelines)) |

Automatic video was built from the platforms' documentation and tested against simulated answers only. The platform needs time to process a video: GrowAI waits up to about five minutes, then reports a failure instead of guessing.

**Direct messages are not built.** Meta offers them for Pages and professional Instagram accounts, but only after App Review of the messaging permissions, and replies are limited to 24 hours after the customer's last message. Without a reviewed app nothing could be tested honestly. Scraping, automatic following and bulk replies are left out on purpose.

Redirect address for each: `<app address>/api/v1/social/callback/<platform>` in lower case.

**Versions expire.** `META_GRAPH_VERSION` ([changelog](https://developers.facebook.com/docs/graph-api/changelog)) and `LINKEDIN_API_VERSION` ([policy](https://learn.microsoft.com/en-us/linkedin/marketing/versioning)) need moving forward about once a year.

## Other services

| Service | Without it |
|---|---|
| OpenAI | Studio, director and reply suggestions are switched off and say so |
| Stripe | Paid plans cannot be bought; everyone stays on Free |
| Resend | No password reset, invitation or notification email. Invitations can be copied as a link |
| S3-compatible bucket | Uploads go to `STORAGE_DIR` on one machine |
| Browser alerts | Nothing to set up: the keys come from `ENCRYPTION_KEY`. Alerts pass through the browser maker's service (Google, Mozilla, Microsoft or Apple), encrypted, with the title only |
| Push to the phone apps | Not built. It needs your Firebase Cloud Messaging and Apple keys. The apps make their own reminders instead |
