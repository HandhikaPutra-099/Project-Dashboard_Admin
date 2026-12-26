# MVP Decision Log and Implementation Checklist

Status: approved business baseline. Authentication is being migrated to Better Auth; the checklist below distinguishes code completion from database cutover and production prerequisites.

This document records the decisions confirmed in Grilling rounds 1 to 4 and the additional clarifications supplied by the product owner. It resolves details that the current PRD and architecture notes leave open or describe differently. The PRD still defines product scope and non-goals. This document is authoritative for the detailed business rules and technical behavior below.

## Decision Log

| ID | Decision |
|---|---|
| Q1 | Convert the static HTML/CSS/JavaScript prototype into a Next.js 15 App Router application using PostgreSQL and Vercel. Reuse only visual elements that fit the inventory workflow. |
| Q2 | Members submit requests through a public form without member accounts. Admins review and process those requests. |
| Q3 | Track inventory as aggregate quantities by item, not by serialized unit. Track available, reserved, borrowed, and damaged quantities separately. |
| Q4 | Ketua and Bendahara have separate accounts with the same Admin permissions. Do not add role tiers for the MVP. |
| Q5 | Require requester name, one contact method (email or phone), item, quantity, start date, and end date. Borrowing purpose is optional. Do not collect unnecessary identity data. |
| Q6 | Do not require OTP. Validate on the server, rate-limit public submissions, and use a honeypot field for spam prevention. |
| Q7 | Show a submission confirmation and reference number. Do not provide public status lookup or automated email notifications. |
| Q8 | Attribute every Admin action to that Admin's individual account. |
| Q9 | Approval reserves stock. A separate Admin handover action moves reserved stock to borrowed stock. A return moves only the quantity physically received into available or damaged stock. |
| Q10 | Use calendar dates, inclusive end dates, and the Asia/Jakarta time zone. |
| Q11 | Allow partial returns. Record good and damaged quantities separately, validate on the backend and database, and reject returns above the outstanding quantity. |
| Q12 | Admins manually cancel reservations that will not be handed over. A cancellation releases reserved stock exactly once and records the reason and Admin. Do not expire reservations automatically. |
| Q13 | Mark a loan overdue after its inclusive end date has passed in Asia/Jakarta. Keep the outstanding quantity borrowed until it is returned or explicitly written off. Do not apply automatic fines or close overdue loans automatically. |
| Q14 | Record stock receipts, physical count corrections, damage, repair, and write-off as reasoned stock adjustments attributed to an Admin. Apply each adjustment atomically. Damaged stock remains part of physical total until written off. |
| Q15 | Archive any item with transaction history. Do not permanently delete it. Archived items cannot be selected for new requests. |
| Q16 | Do not provide public Admin registration. Create and recover Admin accounts through a secure operator process. Do not use default passwords, store plaintext passwords, or expose credentials in command history or logs. |
| Q17 | Audit records include actor, time, action type, affected entity, and before/after values when relevant. Avoid copying unnecessary requester data into audit records. |
| Q18 | Retain requester personal data for 12 months after a request or loan closes, then anonymize it. Preserve transaction and audit integrity during anonymization. |
| Q19 | Do not require MFA for the MVP. Protect password-only Admin access with strong password hashing, login rate limits, secure sessions, and appropriate session expiry. |
| Q20 | Category is optional. Normalize category input so whitespace or capitalization differences do not create duplicate categories. |
| Q21 | Use conservative availability. Approval makes the quantity unavailable immediately, regardless of whether another request has a non-overlapping date range. Do not promise reuse based only on scheduled dates. |
| Q22 | Before handover, Admins may edit or cancel an approved reservation after revalidating stock. Record changes and reasons. Handover is all-or-nothing for the approved quantity. After handover, use return or loss handling instead of editing or cancelling the loan. |
| Q23 | Do not mark an item lost automatically. An Admin explicitly records confirmed loss, quantity, and reason. A write-off reduces borrowed quantity and physical total once. If an item is later recovered, record a stock receipt. |
| Q24 | Set the operational backup target to automatic PostgreSQL backups, 30-day retention, RPO no greater than 24 hours, and RTO no greater than one business day. Test restoration before production and periodically afterward. Verify the selected provider and database package actually support the target. |
| Q25 | Keep operational stock balances and an auditable stock movement ledger. Update both in the same database transaction. Derive total stock from the stock buckets, enforce invariants in backend and database, and provide reconciliation to detect drift. |

### Additional approved clarifications

- Reservation edits and cancellations use atomic database transactions. A reservation must not release stock twice.
- Stock adjustments use atomic transactions and require a reason and Admin identity.
- A stock write-off must be idempotent with respect to the loan state. It must not reduce stock twice.
- Requester data anonymization must not delete or break linked loan, return, stock movement, or audit history.
- All stock rules are enforced server-side and in the database, never only in the frontend.
- Backup support is not yet verified against a selected provider or package because the repository has no database provider configuration or dependency manifest.

## Canonical inventory and loan rules

For each inventory item, maintain non-negative quantities for:

- `available`: good units available for a new reservation.
- `reserved`: approved units not yet handed over.
- `borrowed`: units handed over and not yet returned or written off.
- `damaged`: units not available for borrowing because they need repair or disposal.

Derive physical total as:

`total = available + reserved + borrowed + damaged`

Do not maintain a separately editable total that can drift from these buckets.

Apply transitions atomically:

1. Pending request approval: move requested quantity from available to reserved, only if sufficient stock remains.
2. Rejection: leave stock unchanged and require a rejection reason.
3. Reservation edit: validate the new quantity against current stock and apply the balance and movement changes together.
4. Reservation cancellation: move reserved quantity back to available once, record the reason and actor, and prevent repeat cancellation from changing balances.
5. Handover: move the full approved quantity from reserved to borrowed.
6. Partial return: reduce borrowed by the received quantity, add good units to available, and add damaged units to damaged. The good and damaged quantities must sum to the quantity returned.
7. Repair: move repaired units from damaged to available through a reasoned stock adjustment.
8. Loss write-off: reduce borrowed and physical total by the confirmed lost quantity once. Do not also apply a second generic stock deduction for the same loss.
9. Receipt or correction: record the quantity delta, reason, actor, and resulting balances in one transaction.

For all transitions, reject negative balances, over-returns, over-cancellations, invalid state transitions, and changes that would make the stock buckets inconsistent. Use database constraints where expressible and transactional service logic with row locking or equivalent concurrency control for cross-record rules.

Keep loan, return, stock movement, and audit records linked by stable identifiers. Anonymization should clear or replace requester identity/contact fields without cascading deletion of operational history.

## Implementation Checklist

### Project foundation

- [x] Replace the static project-dashboard prototype with the approved Next.js 15 App Router application.
- [x] Configure PostgreSQL access and Vercel deployment without changing the approved stack.
- [x] Read and follow `docs/PRD.md`, `docs/architecture.md`, `docs/design.md`, and this baseline before implementing their respective areas.
- [x] Keep route handling, business logic, and data access in clear layers. Use Server Components by default and client components only for interactions.
- [x] Keep secrets in environment variables or an approved secret manager. Do not commit credentials.

### Authentication and Admin access

- [x] Integrate Better Auth email/password login, logout, App Router handler, client, and server-side session validation.
- [x] Provide secure operator commands to create and recover separate Admin accounts with identical authorization. Accounts still need provisioning per environment.
- [x] Preserve legacy scrypt hashes with Better Auth password hooks; disable public signup; use PostgreSQL-backed rate limiting, secure cookies, and an 8-hour session.
- [x] Attribute each protected mutation to the authenticated Admin account.
- [ ] Apply and verify `0007_better_auth.sql` against the target database; confirm every existing user has one credential account and can sign in before removing any legacy auth columns.
- [ ] Set production `BETTER_AUTH_URL` and a unique `BETTER_AUTH_SECRET`; test the deployed origin and session cutover.

### Inventory

- [x] Implement inventory create, read, stock adjustment, and archive behavior.
- [x] Show item name, optional normalized category, derived total, and availability/condition summary.
- [x] Keep archived items and their history; prevent new requests for archived items.
- [x] Apply database constraints and transactional updates to stock buckets and stock movements.
- [x] Provide a reconciliation report and database constraints that compare balances, ledger, and active reservations/loans.

### Public request form and review

- [x] Implement the public form with the required fields in Q5 and optional purpose.
- [x] Validate field types, required values, quantity, item eligibility, and start/end date ordering on the server.
- [x] Add rate limiting and honeypot handling. Do not require member login or OTP.
- [x] Return a confirmation and non-sensitive reference number. Do not expose status through a public lookup.
- [x] Implement pending, reserved, rejected, cancelled, handed-over, partial-return, returned, overdue, and lost handling.
- [x] Require reasons where decided and attribute actions to the Admin who performed them.
- [x] Revalidate stock inside approval/edit transactions so concurrent approvals cannot reserve beyond available stock.

### Handover, return, overdue, and loss

- [x] Confirm handover separately from approval and hand over the complete approved quantity.
- [x] Support partial returns with separate good and damaged quantities, validated in backend logic and database constraints.
- [x] Keep returned damaged units unavailable until repair or disposal.
- [x] Mark overdue using Asia/Jakarta calendar dates and the inclusive end-date rule.
- [x] Implement explicit loss recording and idempotent write-off with Admin attribution.
- [x] Ensure recovery of a previously written-off item is recorded as a new stock receipt.

### Database, audit, and privacy

- [x] Define foreign keys and deletion behavior that preserve loans, returns, movements, and audit records.
- [x] Write stock balances and movement ledger entries in the same PostgreSQL transaction.
- [x] Protect stock updates with non-negative constraints, state guards, row locks, idempotency keys, and deferred cross-table consistency triggers.
- [x] Record actor, timestamp, action, entity, and relevant before/after values without copying requester contact details into audit payloads.
- [x] Implement 12-month anonymization without deleting operational records.
- [ ] Extend concurrency integration tests to competing distinct return and loss operations. Existing tests cover concurrent approvals, reservation edits/cancellations, duplicate return/loss operations, and stock adjustments.

### UX, accessibility, and design

- [x] Use the tokens and component rules in `docs/design.md`.
- [x] Provide loading, empty, success, and error states for data-driven screens and forms.
- [x] Implement keyboard focus, accessible labels, responsive layouts, and verified core text contrast. Public and login views were checked from 320 to 1440 CSS pixels; primary Admin workflows were exercised in browser at desktop size.
- [x] Make controls functional and return safe validation feedback without exposing stack traces.
- [x] Reuse only relevant prototype visuals. Remove unrelated project cards and navigation.

### Testing, build, and production operations

- [ ] Complete focused tests for validation, audit attribution, anonymization, and all concurrency paths. Core workflow, stock integrity, duplicate return/loss operations, and anonymization have integration coverage.
- [x] Run `npm test`, `npm run lint`, `npm run typecheck`, and `npm run build`.
- [ ] Verify the actual PostgreSQL provider's automatic backup schedule, 30-day retention, restoration process, RPO, and RTO. Do not claim support until verified.
- [x] Verify the selected `pg` driver with PostgreSQL transactions and row locks using concurrent approval integration tests. A managed provider still needs verification before production.
- [ ] Restore a backup into a non-production environment before production launch. Repeat the restore test periodically and document the runbook.
- [ ] Configure production secrets, database access, logging redaction, and monitoring without exposing credentials or personal data.

### MVP non-goals

- No member accounts or member portal.
- No automated email or push notifications.
- No QR/barcode scanning.
- No complex analytics.
- No multi-tenant support.
- No public request-status lookup.
- No MFA requirement for the MVP.
- No automatic reservation expiry, fines, or automatic loss declaration.
- No serialized, per-unit asset tracking.

## Blocker assessment

### Critical blockers

None. The product, workflow, stock, access, privacy, audit, and operational targets are sufficiently decided to start implementation.

### Non-blocking items

- Core Next.js, PostgreSQL, Admin, inventory, request, loan, audit, and anonymization flows are implemented. Public submission, Admin login/logout, inventory adjustment, approval, reservation edit, handover, partial return, loss write-off, audit display, and protected-route redirects were exercised in a browser.
- The PRD and architecture notes contain earlier wording that differs from the approved details. This baseline is authoritative for those details; the source docs now link to it.
- No PostgreSQL provider is configured. Backup/restore requirements must be verified before production, but do not prevent local implementation or testing.

### Operational prerequisites before production

- Select and configure the managed PostgreSQL provider and database package.
- Verify automatic backups meet 30-day retention, RPO of at most 24 hours, and RTO of at most one business day.
- Document and test the backup restoration procedure before launch, then schedule recurring restore tests.
- Provision both Admin accounts through the approved secure operator process and store deployment secrets in the approved secret manager.
- Confirm production environment variables, database access controls, and log redaction.
- Run a production deployment smoke test and verify the configured Vercel maintenance cron.

## Final consistency validation

- **AGENTS.md:** The approved stack remains Next.js 15, PostgreSQL, and Vercel. Layer separation, server-side validation, secret handling, scope control, and test/build requirements remain intact.
- **PRD.md:** The feature scope remains Admin authentication, inventory, loan approvals, and returns. The decision log clarifies that the public form is implemented without member accounts, reservations are distinct from handover, returns can be partial, and historical items are archived.
- **architecture.md:** The selected stack and full-stack approach remain unchanged. The earlier AI-selected choices are replaced by the product owner's confirmed decisions.
- **Design system:** UI work must continue to follow `docs/design.md`; the unrelated project prototype is not a product requirement.
- **Scope:** The baseline does not add member authentication, notifications, barcode scanning, analytics, or multi-tenancy.
- **Provider verification:** No PostgreSQL provider or package is configured in the current repository. Therefore backup capability cannot yet be verified against an actual service. This does not block implementation, but it is a production prerequisite.
- **Database invariants:** PostgreSQL deferred constraint triggers validate bucket balances against the movement ledger and active reservations/loans at transaction commit. Integration tests exercise successful transitions and reject a direct balance-only update.

## Outcome

Grilling is complete and the MVP implementation baseline remains unchanged. Implementation has replaced the static prototype and the core database-backed workflows are present. Additional concurrency cases and production backup/restore verification remain outstanding.
