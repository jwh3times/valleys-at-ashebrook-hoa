# Architecture Decision Records

This directory records durable architecture and operating decisions for the public project. ADRs
should describe decisions future work must preserve or deliberately supersede. They should not
include resident data, private runbooks, or exploit-level security analysis.

## Index

- [ADR 0001: Possession-Based Homeowner Verification](./0001-possession-based-homeowner-verification.md) — identity model partially superseded by ADR 0022
- [ADR 0002: Tiered Content and Document Storage](./0002-tiered-content-and-document-storage.md)
- [ADR 0003: Board Role Management and Bootstrap](./0003-board-role-management-and-bootstrap.md) — access model partially superseded by ADR 0022
- [ADR 0004: Deployment via Cloudflare Workers Builds](./0004-deployment-via-cloudflare-workers-builds.md)
- [ADR 0005: Resident Mode and Official Mode](./0005-resident-mode-and-official-mode.md)
- [ADR 0006: People-per-Home Roster](./0006-people-per-home-roster.md) — roster model partially superseded by ADR 0022
- [ADR 0007: Document Deduplication Policy](./0007-document-deduplication-policy.md)
- [ADR 0008: AI Assistant Privacy Gate](./0008-ai-assistant-privacy-gate.md)
- [ADR 0009: RAG Index Corpus Separate from the Download Library](./0009-rag-index-separate-from-download-library.md)
- [ADR 0010: OCR of Scanned Documents Runs as an Operator Offline Job](./0010-ocr-scanned-documents-operator-job.md)
- [ADR 0011: Claude-Sourced Agent Assets, Generated Mirror for Codex](./0011-claude-sourced-agent-assets-mirrored-for-codex.md) — superseded by ADR 0021
- [ADR 0012: Board Record Modeled as Structured Rows, Separate from Auth Users](./0012-board-record-as-structured-rows.md) — identity model partially superseded by ADR 0022
- [ADR 0013: The Admin API Is Gated in Middleware, Not Only Per Route](./0013-admin-api-gated-in-middleware.md)
- [ADR 0014: Meeting Approval Is a Status Gate, Not a Visibility Tier](./0014-meeting-record-status-gate.md) — amended by ADR 0031
- [ADR 0015: Vote Weight Is Always Present and Always Summed](./0015-weighted-member-voting.md)
- [ADR 0016: A Resolution Is a Durable Record with an Enforced Supersession Chain](./0016-resolutions-supersession-chain.md)
- [ADR 0017: Elections Are Secret by Construction, and What That Does and Does Not Mean](./0017-elections-secret-by-construction.md)
- [ADR 0018: Proxies Are Their Own Table, Not a Boolean on Every Vote](./0018-proxies-record-via-proxy-consolidation.md)
- [ADR 0019: Homeowner Writes Are Official-Mode Gated](./0019-homeowner-writes-official-mode-gate.md) — lot-control model partially superseded by ADR 0022
- [ADR 0020: Digital Ballots Are Retained Without an Explicit Turnout-to-Choice Link](./0020-digital-ballot-box.md)
- [ADR 0021: Authored Agent Skills Generate Tool-Specific Trees](./0021-authored-agent-skills-generate-tool-specific-trees.md)
- [ADR 0022: A Party Roster Separates Identity, Ownership, Representation, Service, and Access](./0022-party-roster-derived-access.md)
- [ADR 0023: Two Issue Trackers, Routed by Body, With the Board as a View](./0023-two-trackers-routed-by-body.md)
- [ADR 0024: Lot Records Are a Per-Lot Private Audience, Not a Fourth Content Tier](./0024-lot-records-per-lot-private-audience.md)
- [ADR 0025: A Per-Lot Dues Ledger, with Online Payments Reconciled from Verified Provider Events](./0025-dues-ledger-and-online-payments.md)
- [ADR 0026: A Lot's Own Holders May See Whether Its Paper Ballot Was Recorded](./0026-paper-ballot-receipt-for-own-lot.md)
- [ADR 0027: The Association's Google Drive Connection Is One Sealed Server-Held Credential](./0027-association-drive-connection.md)
- [ADR 0028: Tenant Access Is a Tenancy Beside Lot Authority, Seeing Only Documents Marked for Tenants](./0028-tenant-access.md)
- [ADR 0029: The Workflow Skills Install from a Shared Repository](./0029-workflow-skills-install-from-a-shared-repository.md)
- [ADR 0030: Each Merge's Changelog Section Is Stamped When It Is Tagged, Not When It Ships](./0030-stamp-changelog-on-tag.md)
- [ADR 0031: A Meeting's Notice Shows Before Its Minutes Are Approved; Its Record Still Waits](./0031-meeting-notice-before-approval.md)
- [ADR 0032: The Site Builds and Deploys with cf; Wrangler Keeps the Operator Commands](./0032-build-and-deploy-with-cf.md)
