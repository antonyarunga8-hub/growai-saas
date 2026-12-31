# CMS

The CMS holds your content, templates, knowledge documents and public pages.

## Before you start

- Adding and changing records needs the Owner, Admin or Editor role. Viewers can look. Clients can open only **Content**, to approve it.
- You can use everything here without AI.
- There is no separate plan limit on content, templates or documents.

## Find the right area

| Area | Menu on the web | What it holds |
| --- | --- | --- |
| Content | Create > Content | Drafts, and what is in review |
| Templates | Create > Templates | Text you use again |
| Knowledge | Create > Knowledge | Background for the AI, and help pages |
| Campaign pages | Earn & automate > Campaign pages | Landing pages, briefs, deliverables |

Files are in the [media library](11-media-library.md). Writing and approving content is covered in [Content creation](07-content-creation.md).

The pictures show example records.

![Content](../system-snapshots/07-cms/content-desktop.jpg)

## Save and use a template

1. Open **Templates** and add one.
2. Give it a **Name** and **Type**: Caption, Campaign, Framework, Workflow or Reply.
3. Write the **Body**. Mark the parts that change with double braces, such as `{{product}}`. You are asked for them when you start a draft. What you leave empty stays in the text.
4. Save.
5. To use it, open it and choose **Start a draft from this** (phone: **Start a draft**).

Result: a new draft opens with the text of the template. The marked parts are copied as they are. Replace them yourself before you publish.

![Templates](../system-snapshots/07-cms/templates-desktop.jpg)

## Add a knowledge document

1. Open **Knowledge** and add a document.
2. Fill in **Title**, **Type** and **Body**, up to 20,000 characters.
3. Leave **Use in AI generations** on if the AI should read it, or turn it off.
4. Save.

Result: the AI tools read the 12 newest documents that have this turned on, up to about 8,000 characters in total. Put the most important facts first and keep documents short. Do not store passwords or private details of other people.

![Knowledge](../system-snapshots/07-cms/knowledge-desktop.jpg)

## Publish a help page

A help page is a knowledge document that anyone can read.

1. Open the document and choose **Edit**.
2. Turn on **Publish as a help page**.
3. Fill in the **Page address**. The page will be at `/docs/` followed by the address.
4. Save.

Result: the page is public. It is also listed under **Help pages**. To take it down, turn the setting off.

A document can be both public and used by the AI. The two settings are separate.

## Make a campaign page

Open **Campaign pages** and add a landing page. The steps are in [Campaigns](08-campaigns.md).

## Go back to an earlier version

1. Open a template, document, campaign or campaign page.
2. Find **Earlier versions**. It shows up to the last 50, with who made each change.
3. Choose **Restore**.

Result: the old text is back. On the web, content has its own **Versions** list.

## On the phone

Content, Campaign pages, Knowledge, Templates and Media are under **More**. You can add, edit, delete and restore. **Open the page** shows a published page in your browser.

![Content on the phone](../system-snapshots/10-mobile/android-cms-content.jpg)

## Limits

- This is not a website builder. Pages have a fixed design, and you cannot use your own domain from here.
- Documents are plain text you type or paste. You cannot upload a file as a knowledge document.
- Deleting a record cannot be undone.

## If something goes wrong

- "Give the page an address of 3–60 lowercase letters, numbers or dashes"
- "A record with those details already exists". The page address is taken. Choose another.
- "You do not have permission to do that". Ask an owner or admin about your role.
- The AI ignores a document. Check that **Use in AI generations** is on and that newer documents do not use up the space.

## Next

- [Media library](11-media-library.md)
- [Content creation](07-content-creation.md)
- [Campaigns](08-campaigns.md)
