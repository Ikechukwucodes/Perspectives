# PERSPECTIVES product audit

## Scope and evidence

Stage A inspected the repository structure, route composition, UI components,
API mounting and selected data flows. The production build, lint and focused
functional tests ran locally. This is a source-level product review. It does
not establish live database persistence, complete browser coverage, security
assurance or regulatory compliance.

## Architecture

The active web application lives in `src/`, served by Vite through the
`apps/web` workspace script. `src/App.tsx` contains the router and most page
components, including the public site, onboarding, directory, scheduling and
admin views. Specialized pages live in separate files for messaging,
notifications, resources, safety and payments. Styles are plain CSS in
`styles.css` and `experience.css`, with Tailwind tooling also configured.
React Query is provided at the root, while many pages use local state and
direct fetch calls.

The Express API lives in `apps/api/src`. Route modules are mounted in
`app.ts`, with Mongoose models in `database/models` and supporting services
in `services`. MongoDB connectivity requires local environment configuration.
The shared workspace is under `packages/shared`. The root scripts coordinate
development, lint, type checking, tests and builds.

## Feature inventory

| Area                    | Source-level trace                                                                                                    | Status and gaps                                                                                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public site             | Homepage, static pages, directory and resource routes in App                                                          | Hero, theme and FAQ interactions covered by focused tests. Unknown paths currently render About, which can conceal broken links.                                           |
| Patient onboarding      | Profile/settings and intake forms call patient endpoints; access gate requests progress                               | Forms and API routes exist. Live completion and persistence remain unverified in this pass.                                                                                |
| Psychologist onboarding | Twelve-step wizard retains local state, then submits account details, document and application                        | Step navigation is internal state at one URL. Refreshing loses the unsaved draft. Professional title appears in two steps. Partial submission recovery needs verification. |
| Directory               | Discovery form posts filters, profile page loads a profile and availability                                           | API and UI implementations exist. Live verified-profile discovery remains unverified.                                                                                      |
| Appointments            | Profile booking posts a request; patient and psychologist scheduling pages use appointment and availability endpoints | Booking, cancellation and rescheduling require live multi-account validation.                                                                                              |
| Messaging               | Request acceptance, conversation history and Socket.IO client/server modules                                          | Separate responsive UI exists. Reconnection, delivery and real-time behavior require a running multi-user environment.                                                     |
| Notifications           | Bell requests unread count; center fetches list and preferences and subscribes to events                              | Count endpoint avoids loading a list for the badge. Live delivery and email processing remain unverified.                                                                  |
| Resources and safety    | Resource pages, crisis directory and report/moderation forms call their respective API modules                        | Screens and endpoints exist. Publishing and moderation persistence remain unverified.                                                                                      |
| Administration          | Admin shell links to operational, verification, resource, moderation, audit and payment pages                         | Management interfaces exist. Full workflows and role behavior need independent verification.                                                                               |
| Payments                | Checkout creates a pending record, with history, receipts and earnings views                                          | Live collection, provider webhooks, actual refunds and payouts are not implemented.                                                                                        |

## Findings

- The large router file couples unrelated screens and duplicates request and
  feedback patterns. Extract by feature incrementally while preserving routes.
- The shared CSS has several generations of selectors and theme overrides.
  Consolidate tokens and reusable controls before changing individual pages.
- The psychologist wizard does not persist a draft across refreshes. Its
  final multi-request sequence needs a recovery path after partial completion.
- Some pages rely on live API responses and cannot be validated from rendered
  markup alone. Do not substitute fabricated profiles or success states.
- The main JavaScript chunk is approximately 749 KB minified, 200 KB gzip.
  Route splitting exists for several secondary pages.
- Conversation listing has no pagination. Measure realistic volume before
  selecting a compatible pagination design.

## Verification and production gaps

Lint, TypeScript and production builds passed in this baseline. Eight focused
homepage UI tests and four payment calculation tests passed. A previous full
frontend run reported 10 failures and 16 passes. The complete suite was not
rerun in this pass. Live MongoDB persistence, full browser journeys, external
email and payment services, and operational load remain unverified.

Before production, resolve the failing functional tests, verify all role
journeys with synthetic data, complete provider integrations, and arrange
independent security and privacy review. No real patient data should be used
for development verification.
