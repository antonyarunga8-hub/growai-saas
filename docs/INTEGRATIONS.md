# Integrations

What each adapter in this repository does, and what the provider asks for first. **None of these has been run against the live service**: no credentials were available. They are tested against recorded-style responses only. Connect one test account per platform before offering it to customers.

"Reminder" means GrowAI notifies you at the scheduled time and hands you the finished post. It never reports a post as published unless the platform confirmed it or you said so.

| Platform | Automatic posts | Reminder | Figures collected | Comments and replies | Before the public can use it |
|---|---|---|---|---|---|
| Instagram | Image | Video, stories | Followers, post results | Yes | Professional account linked to a Facebook Page; Meta App Review. Images need a public link ([rules](https://developers.facebook.com/documentation/instagram-platform/content-publishing)) |
| Facebook Pages | Text, image | Video | Followers, post results | Yes | Meta App Review |
| Threads | Text, image | Video | Followers | No | Threads app, App Review |
| LinkedIn | Text (personal profile) | Image, video | None at this access level | No | "Share on LinkedIn" and "Sign In with LinkedIn" products |
| X | Text | Image, video | Followers, post results | No | Developer app. X charges for API use: check current prices before enabling |
| Reddit | Text, own profile only | Image, communities | None | No | App registration. Confirm Reddit's current policy for commercial use |
| YouTube | None | Video | Subscribers, watch time | Yes | Google verification for the requested scopes |
| TikTok | None | All | Followers | No | App review. Posts by unaudited apps stay private ([rules](https://developers.tiktok.com/docs/en/content-sharing-guidelines)) |

Direct messages, scraping, automatic following and bulk replies are not implemented, on purpose.

Redirect address for each: `<app address>/api/v1/social/callback/<platform>` in lower case.

**Versions expire.** `META_GRAPH_VERSION` ([changelog](https://developers.facebook.com/docs/graph-api/changelog)) and `LINKEDIN_API_VERSION` ([policy](https://learn.microsoft.com/en-us/linkedin/marketing/versioning)) need moving forward about once a year.

## Other services

| Service | Without it |
|---|---|
| OpenAI | Studio, director and reply suggestions are switched off and say so |
| Stripe | Paid plans cannot be bought; everyone stays on Free |
| Resend | No password reset, invitation or notification email. Invitations can be copied as a link |
| S3-compatible bucket | Uploads go to `STORAGE_DIR` on one machine |
| Push notifications | Not built. It needs your Firebase and Apple keys, then a device-token table and a sender next to `notifyUser()` |
