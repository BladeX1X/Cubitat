# SEO routes

`seoRoutes.ts` is the source of truth for canonical property-search landing
routes and their Spanish page copy. The Worker uses `parseSeoResultsRoute` to
write route-specific title, description, Open Graph, and Twitter metadata into
the initial HTML response. The client hook keeps metadata correct during
client-side navigation. The sitemap generator advertises canonical landing
routes only when published listings support them.

Private routes and unknown or malformed search routes keep the existing
indexing and canonical safeguards in the Worker.
