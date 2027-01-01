# Changes to the phone app

Taken from the git history. None of these versions has been released in a store.

## Unreleased

### Changed

- The new GrowAI logo: app icon, dark and tinted iOS icons, launch screen, notification icon, sign-in, loading and the menu

## 2.1.0 (build 3), 29 December 2026

### Added

- AI marketing team: give work to a role, see its evidence, approve or decline each proposal
- 90-day plan: pillars, channels, briefs, drafts and reviews
- CRM overview
- Guided tours that keep your place
- Two-step sign-in, with recovery codes
- Optional reminders made on the phone. They never show the text of a post
- Activity log, earlier versions of records, and approvals
- App icon and launch screen
- Choosing a post's image from the media library
- Objectives, and progress on campaigns
- Filling in a template's placeholders when starting a draft
- A question before the first AI request, and **Report** under AI results

### Changed

- Large files are sent in parts
- Deleting the account asks for the password
- A workspace made on the phone uses the phone's time zone
- The link to plans and prices is gone

### For developers

- `tool/platforms.sh` prepares release signing and the iOS project
- CI is set up to build and inspect a signed Android release and to compile for iOS
- `integration_test` runs the whole app against a real server

## 2.0.0 (build 2), 28 December 2026

Rewritten on the `/api/v1` API. The earlier app skipped sign-in and showed invented figures.

### Added

- Real accounts: register, sign in, reset a password, delete the account
- Calendar, posts, AI studio, inbox, analytics, reports and marketing director
- CRM and CMS lists and forms, drawn from the server's schema
- Media, bio page, automations, competitors, academy, support and notifications
- Workspaces and roles

### Security

- Sign-in tokens are kept in the Keychain or Keystore-backed storage, and each renewal token works once

## 1.0.0 (build 1), 3 August 2026

First version, with example data.
