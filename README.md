This is a [Next.js](https://nextjs.org) portfolio backed by [Sanity](https://www.sanity.io/).

## Sanity CMS

Set `SANITY_PROJECT_ID` and `SANITY_DATASET` in `.env.local` (and in your hosting provider for production), then run:

```bash
pnpm dev
```

The Studio is available at `/studio`. Create and publish `Projects`, `Blog posts`, and
`Project archive posts` there. Projects can reference their matching archive post.

The site combines Sanity documents with the existing local content by slug: a Sanity document
with the same slug updates the local item, while new Sanity documents are added alongside it.
Publish blog and archive documents in Studio to make them public; drafts stay hidden. Content
pages refresh at least once per minute so new published content appears without a code deployment.
Contact form messages continue to go directly to `CONTACT_MAIL_TO` through Resend; contact
submissions are not stored in Sanity. The sender (`CONTACT_FROM_EMAIL`, or `MAIL_FROM_ADDRESS`
plus `MAIL_FROM_NAME`) must use a domain verified in Resend. In this project that verified domain is
`owencodes.dev` (DKIM is published at `resend._domainkey.owencodes.dev`); `send.owencodes.dev` only
carries the SPF/MX return path, so `@send.owencodes.dev` senders are rejected. Without a sender the
route falls back to `onboarding@resend.dev`, which only delivers to the address on the Resend account,
so mail to any other `CONTACT_MAIL_TO` is rejected.

A rejected send returns **502** from `/api/contact` with the generic visitor message in `error` and
Resend's reason in `detail`; the same reason is logged as `Contact email rejected by Resend (...)`.

Newsletter unsubscribe links use `NEWSLETTER_UNSUBSCRIBE_SECRET` to sign confirmation tokens.
For compatibility with existing deployments, `NEWSLETTER_SEND_TOKEN` is still accepted as a
fallback signing secret; new deployments should set `NEWSLETTER_UNSUBSCRIBE_SECRET` explicitly.

## Sanity newsletter notifications

Newsletter broadcasts are sent directly from the Sanity publish webhook; GitHub Actions do not
watch content files or send these emails. Configure `SANITY_WEBHOOK_SECRET` in the production
hosting environment and use the exact same value as the signing secret for a Sanity webhook.

In Sanity, create a webhook for the production dataset with:

- URL: `https://your-site.example/api/newsletter/sanity-webhook`
- Events: **Create** and **Update** only (do not select Delete)
- Filter: `_type in ["blogPost", "project", "archivePost"] && !(_id in path("drafts.**"))`
- Projection:

  ```groq
  {
    "_id": _id,
    "_type": _type,
    "title": title,
    "slug": slug.current,
    "description": description,
    "subject": subject,
    "preview": preview
  }
  ```

The webhook's signed request is verified before sending. Publishing or updating a published blog,
project, or archive document sends an email; editing a draft or deleting a document does not.
Ensure the production host also has `RESEND_API_KEY`, `RESEND_AUDIENCE_ID`, and a verified sender
address (`CONTACT_FROM_EMAIL` or `MAIL_FROM_ADDRESS`) configured, along with
`NEXT_PUBLIC_SITE_URL` set to the canonical production URL for links in the email. Set
`NEWSLETTER_UNSUBSCRIBE_SECRET` separately for unsubscribe links.

## daily.dev feed

The blogs page has a "Saved & upvoted on daily.dev" section with the posts you bookmarked or
upvoted. Create a personal access token at [daily.dev/settings/api](https://daily.dev/settings/api)
(every account can) and set `DAILY_DEV_API_TOKEN` in `.env.local` and in your hosting provider.
Without the token the section is hidden.

The public API has no standalone upvotes endpoint, so upvoted posts come from your reading
history (`upvoted: true`) and saved posts come from `/bookmarks/`. Responses are cached for 12
hours because the free plan allows 200 requests a month (two requests every 12 hours is about
120), so new saves and upvotes can take up to half a day to appear.

## CV Download

The homepage and navigation download buttons use a direct-download URL defined in
[src/lib/cv.ts](./src/lib/cv.ts), so no environment variable is needed. The current CV is hosted
on Google Drive; set its general access to **Anyone with the link** (Viewer).

```text
https://drive.google.com/uc?export=download&id=1cVWIHKzP4uiEb6WSi5oJhkw8ZqV9mV_M
```

To use a different CV, replace the URL in `src/lib/cv.ts` with a direct-download URL using the
file ID from the share URL (the text between `/d/` and `/view`).

## Getting Started

Use Node.js 20, matching the version used in CI. With `nvm`, select it from the
project root with `nvm use`.

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
