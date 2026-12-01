# Agent attribution domain

Owns capture and clearing of validated agent codes for new-account attribution.
The code remains in `sessionStorage` only during the signup/OAuth callback flow;
the database trigger/RPC resolves active and eligible ownership and rejects
self-referral.

Referral visits and contact attribution are paused. The code MUST NOT be sent
with contact forms, and the panel MUST NOT display visit/contact metrics. The
repository does not resolve agent IDs or decide credit in the browser. The
agent dashboard reads only aggregate signup and paid-plan counts through their
protected RPCs; paid-plan count remains unavailable until subscriptions and
payments are implemented.

Local tests cover URL/session behavior, new email/Google signup attribution,
aggregate-count isolation, and safe errors. Production QA for authenticated
signup and existing-account login remains a separate verification step.
