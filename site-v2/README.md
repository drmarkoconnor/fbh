# Flax Bourton Hub

The Eleventy website lives in this folder. Netlify builds it using the root `netlify.toml`.

## Running the site

Run `npm ci` from `site-v2` with Node 20 or later. Run `npm test` to check FAQ matching and the optional WhatsApp webhook with offline fixtures. Run `npm run dev` to browse the site at http://127.0.0.1:8080. To edit locally, also run `npm run cms` in another terminal and open `/admin/`.

## Reviewing changes

Use a Netlify Deploy Preview on a pull request. On a clean checkout, `CONTEXT=deploy-preview npm run build` produces the review version in `dist/`. This build omits the CMS and trustee editing page and asks search engines to skip indexing. A preview link is shareable. It is not password protection. Keep private information out of the site.

The live booking calendar and WhatsApp links work in previews. Do not submit a booking or send a message during a routine check. Leave the pull request in draft until the Hub approves publication.

## Updating the website

The live editing service uses Decap CMS, Netlify Identity and Git Gateway. Existing trustees can sign in at `/admin/`. The activities, updates, guides, documents, trustee profiles and FAQ content stay in this repository. Keep FAQ identifiers stable for existing links. Review any answer against the current hire documents. Use the referral flag for enquiries requiring a decision.

The [WhatsApp guide](docs/whatsapp.md) covers click-to-chat links, phone shortcuts and the optional Meta test-number integration. No API credentials are needed for visitor questions on the website.

## Cleanup handoff

On 2026-06-10, after the v2 overhaul, the legacy root-level Eleventy site was
moved out of the Git repository to:

`/Users/moc/repos/simple-template-legacy-archive-2026-06-10`

That archive contains the old root `_site/`, root assets, old Liquid includes,
old root content, old root package files and two unused v2 images:

- `site-v2/src/assets/images/fbh-84.jpg`
- `site-v2/src/assets/images/hero-community.jpg`

Keep active work in `site-v2/`. The archive is only for local recovery or
historical reference and should not be copied back into the repository unless a
specific asset or page is intentionally restored.

Also note that FAQ data is shaped as `faqs.items`. The home page FAQ preview and
the `/faqs/` page should both use that shape.

## Next content to migrate

- trustee names, roles, bios and images;
- additional operational documents from the booking platform;
- any final hire guidance on opening up, security and invoicing.

## Longer-term direction

This CMS setup is the right phase 1 editing model, but it should be treated as a stepping stone. If the Hub later needs bookings, reporting, finance data, marketing automation, or richer permissions, the next step is a custom application and database rather than trying to stretch the Git-backed CMS too far.
