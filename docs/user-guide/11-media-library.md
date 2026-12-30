# Media library

The media library stores images, videos and documents, with notes about who may use them and until when.

## Before you start

- Uploading and editing need the Owner, Admin or Editor role. Viewers can look. Clients cannot open Media.
- The server operator must have set up file storage.
- Storage per plan: Free 100 MB, Pro 5 GB, Agency 25 GB.
- Files can be JPEG, PNG, GIF, WebP, MP4 or PDF, up to 25 MB each.

## Upload files

1. Open **Media** and choose **Upload**.
2. Pick one or more files.

Result: the files appear in the library, and the storage meter goes up.

The pictures show example records. This is the library before the first upload:

![Empty media library](../system-snapshots/07-cms/empty-media-desktop.jpg)

## Describe a file (web)

1. Choose the file.
2. Change its **Name**, and add a **Folder** and **Tags** so you can find it.
3. For an image, write **Alt text**. This describes the image for people who cannot see it.
4. Under **Usage rights**, choose **I made it**, **Licensed**, **Creative Commons**, **Supplied by a client** or **Not recorded**.
5. If you chose anything but **I made it**, add **Licence details** and the date in **Rights end on**.
6. Pick a **Campaign** if the file belongs to one, and choose **Save**.

These notes are a record for you and your team. They do not prove that you have the rights. If **Rights end on** has a date, the image cannot be scheduled for a time after it.

## Find a file (web)

Use the search box, or filter by type (**Images**, **Videos**, **Documents**) or by folder.

## Use an image in a post

1. In the post editor on the web, choose **Add from media library**.
2. Pick an image.

Result: the image is attached to the post, and it gets a public link so that the social network can fetch it. Anyone with that link can open the image.

On the phone, open **More options** in the post editor and choose from the library, or paste a public link into **Image link**.

## Share a file with a public link (web)

1. Open the file and turn on **Public link**.
2. Choose **Copy public link**.

Result: anyone with the link can open the file. Turn it off to stop sharing. Posts that still need the image will then lose it.

## Delete a file

1. Open the file and choose **Delete file**. On the phone, choose **Delete** below the file.
2. Confirm.

Result: the file is removed and the space is free again. Posts that use its public link will lose the image.

## On the phone

Media is under **More**. The phone shows the newest 60 files. **Upload image** takes one picture at a time from your photo library. You can write alt text and delete files. Folders, tags, usage rights, public links, search, videos and documents need the web.

![Media on the phone](../system-snapshots/10-mobile/android-media.jpg)

## Limits

- Images and MP4 videos can be attached to posts. Where a network does not take videos from GrowAI, you get a reminder from the [content calendar](06-content-calendar.md).
- There is no image or video editing.
- GrowAI does not notify you when the date in **Rights end on** passes. It refuses new posts after that date.
- GrowAI does not make images.

## If something goes wrong

- "Files can be up to 25 MB". Make the file smaller and try again.
- "Upload a JPEG, PNG, GIF, WebP, MP4 or PDF". Convert the file first. Photos in other formats, such as HEIC, are not accepted.
- "Your media library is full. Delete files or upgrade."
- "The upload did not finish. Please try again." Check your connection.
- "File storage is not configured on this server yet." Ask the server operator.

## Next

- [Content calendar](06-content-calendar.md)
- [CMS](10-cms.md)
- [Content creation](07-content-creation.md)
