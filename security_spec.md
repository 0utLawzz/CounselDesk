# Firestore Security Specification

## 1. Data Invariants
1. Only authenticated users with verified emails (`request.auth.token.email_verified == true`) who are either the bootstrapped Admin (`itx.rubail24@gmail.com`) or listed in `/authorized_emails` with a matching `/users/{uid}` profile may access workspace records.
2. Users cannot self-assign `role: "admin"` during `/users/{uid}` creation unless their verified email is `itx.rubail24@gmail.com`.
3. Reviewer (`role == "reviewer"`) cannot create, delete, or arbitrarily rewrite tasks, clients, categories, or WhatsApp messages; Reviewer can only update designated review fields (`status`, `reviewerComment`, `reviewedBy`, `reviewedAt`, `updatedAt`) on `/tasks/{taskId}`, add `/comments`, log `/task_status_history`, and log `/audit_logs`.
4. All document IDs are bounded to `<= 128` characters (or `<= 160` for email-keyed docs) and validated with regex.
5. All string fields enforce explicit `.size()` bounds; arrays enforce `.size() <= MAX` bounds.
6. Immutable audit records (`task_status_history`, `trademark_stage_history`, `audit_logs`) cannot be modified or deleted by clients.
7. `createdAt` and `updatedAt` timestamps on protected records are enforced with `request.time`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/clients/client_100` -> `PERMISSION_DENIED`.
2. Unverified email user attempting to create `/users/{uid}` -> `PERMISSION_DENIED`.
3. Non-admin user creating `/users/{uid}` with `role: "admin"` -> `PERMISSION_DENIED`.
4. Non-admin user writing directly to `/authorized_emails/attacker@example.com` -> `PERMISSION_DENIED`.
5. Unauthorized signed-in user listing `/tasks` -> `PERMISSION_DENIED`.
6. Reviewer attempting to delete `/tasks/{taskId}` -> `PERMISSION_DENIED`.
7. Reviewer attempting to modify `title` or `clientCode` on `/tasks/{taskId}` -> `PERMISSION_DENIED`.
8. Reviewer attempting to overwrite `/messages/{messageId}` -> `PERMISSION_DENIED`.
9. Admin or Reviewer injecting a shadow field (`isSuperuser: true`) into `/tasks/{taskId}` -> `PERMISSION_DENIED`.
10. Document ID exceeding 128 characters or containing `/` or spaces -> `PERMISSION_DENIED`.
11. Task payload with `tags` array containing > 15 items -> `PERMISSION_DENIED`.
12. Client attempt to mutate or delete an existing `/audit_logs/{logId}` entry -> `PERMISSION_DENIED`.
