# SEO routes

`seoRoutes.ts` is the source of truth for canonical property-search landing
routes and their Spanish page copy. The Worker uses `parseSeoResultsRoute` to
write route-specific title, description, Open Graph, and Twitter metadata into
the initial HTML response. The client hook keeps metadata correct during
client-side navigation. The sitemap generator advertises canonical landing
routes only when published listings support them.

The sitemap location resolver excludes a municipality whose normalized name is
identical to its province, so listings like `Cárdenas, Matanzas` generate the
correct municipal route instead of `Matanzas, Matanzas`. For valid SEO routes,
the Worker checks the public inventory before adding a canonical: routes with
no matching published listings receive `X-Robots-Tag: noindex` and no canonical.
If the inventory check is unavailable, the Worker fails open and retains the
current public indexing behavior.

Private routes and unknown or malformed search routes keep the existing
indexing and canonical safeguards in the Worker.
