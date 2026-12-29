# Performance review

## Measured build sizes

The production build before route splitting emitted a 841.21 KB main JavaScript
file (222.54 KB gzip). The split build emitted a 749.41 KB main file
(199.86 KB gzip), plus separately loaded route and real-time client chunks.
These are build artifact sizes, not measured page-load times. The main chunk
still exceeds Vite's default warning threshold.

## Targeted changes

- Messaging, payments and selected admin screens load on demand.
- The real-time client loads when a notification connection is needed.
- The hero's first image has higher fetch priority than the other slides.
- The notification badge requests an unread count without downloading a
  notification page.
- Read receipts fetch message IDs without loading message bodies.
- Conversation indexes match the participant and recent-activity sort fields.
- Receipt updates use a set for message-ID lookup in the UI.

## Remaining measurements

No live database or production load measurements were taken. Capture API
latency percentiles and query execution statistics against representative data
before deciding on additional indexes or caching. Check conversation-list
growth, which currently has no pagination, and examine socket counts when the
notification center and messaging are open together. Existing message history
and directory results have page limits.

Index declarations require an index deployment to take effect in environments
where automatic index creation is disabled. The added indexes have not been
benchmarked against a live database.

For browser measurements, compare production builds using the same device,
network settings and cold cache. Record transferred JavaScript, LCP and
interaction latency for the homepage and each workspace. Avoid caching private
responses in shared caches.
