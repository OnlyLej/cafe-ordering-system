# Architecture

## Purpose
The browser uses only versioned REST handlers under `/api/v1`; the Admin SDK is the only writer.

## Request flow
```mermaid
sequenceDiagram
 Browser->>Next API: HTTPS + Firebase ID token
 Next API->>Admin SDK: verify token and role
 Admin SDK->>Firestore: validated transaction/read/write
 Next API-->>Browser: data or consistent error
```

## Reservation and order state
```mermaid
stateDiagram-v2
 [*] --> pending
 pending --> confirmed --> arrived --> active --> preparing --> ready --> served --> paid
 pending --> cancelled
```

## Song moderation
```mermaid
flowchart TD
 Request --> Rules{blocklist/duplicate/length}
 Rules -->|hard fail| Rejected
 Rules -->|pass| Mode{moderation mode}
 Mode --> Approved
 Mode --> NeedsReview
 NeedsReview --> Approved
 NeedsReview --> Rejected
```

## Expected result
Claims are checked server-side, prices and points are computed server-side, and realtime reads are rules-restricted.

## Troubleshooting
A `401` indicates a missing or expired bearer token; `403` indicates a role claim problem. Sign in again after a claim change.
