# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: Email, mobile numbers, emergency contacts, and masked verification references are never stored on `/users/{userId}` public docs. They live in `/users/{userId}/private/{docId}` and `/verificationRecords/{recordId}`, readable only by the owner or an email-verified admin.
2. **Self-Role Escalation Prevention**: Users cannot write `verificationStatus: 'VERIFIED'`, `licenceVerified: true`, `vehicleVerified: true`, or `insuranceVerified: true` on `/users/{userId}` during creation or profile update. Only an admin can modify verification flags.
3. **Journey Ownership & State Machine**: Only verified owners (or any signed-in user in `DEMO_MODE` with `isDemo: true`) can create a journey, and `riderId` must equal `request.auth.uid`. Completed or cancelled journeys cannot be mutated back to `PUBLISHED`.
4. **Seat Reservation Atomicity**: When accepting a request, the rider updates `rideRequests/{id}.status` to `'ACCEPTED'` and atomically decrements `journeys/{journeyId}.availableSeats` in the same Firestore transaction (`getAfter`). Accepting when `availableSeats <= 0` is rejected by rules.
5. **No Self-Request / Duplicate Identity**: A passenger cannot create a `rideRequests` doc where `passengerId == riderId` or where `passengerId != request.auth.uid`.
6. **Admin Isolation**: Only bootstrapped verified admin (`hellohell15959@gmail.com` with `email_verified == true`) or documents in `/admins/{uid}` can approve verifications, resolve reports, or update `/appSettings`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Self-Verify Shadow Update**: User updates `/users/{uid}` setting `licenceVerified: true`. -> `PERMISSION_DENIED`
2. **PII Cross-Read**: User B reads `/users/{userA}/private/info`. -> `PERMISSION_DENIED`
3. **Unverified Admin Spoof**: Token with `email: 'hellohell15959@gmail.com'` and `email_verified: false` tries to approve verification. -> `PERMISSION_DENIED`
4. **Blanket List Scrape**: Unauthenticated or non-owner calls `list` on `/notifications` or `/reports`. -> `PERMISSION_DENIED`
5. **1MB ID Poisoning**: User tries to create `/journeys/${'a'.repeat(500)}`. -> `PERMISSION_DENIED`
6. **Self-Ride Request**: Rider submits a `rideRequests` doc for their own journey (`passengerId == riderId`). -> `PERMISSION_DENIED`
7. **Timestamp Spoofing**: Client sets `createdAt` in the past or future instead of `request.time`. -> `PERMISSION_DENIED`
8. **Orphan RideRequest**: Passenger creates a `rideRequests` doc referencing a nonexistent `journeyId`. -> `PERMISSION_DENIED`
9. **Terminal State Resurrection**: Rider attempts to update a `COMPLETED` journey back to `PUBLISHED`. -> `PERMISSION_DENIED`
10. **Ghost Field Injection**: User creates a `vehicles` doc with an extra field `adminOverride: true`. -> `PERMISSION_DENIED`
11. **Seat Negative Overflow**: Rider accepts a request when `availableSeats == 0` or tries to set `availableSeats: -1`. -> `PERMISSION_DENIED`
12. **Client-Forged Notification**: User A creates a `notifications` doc targeting User B with a fake `VERIFICATION_UPDATE`. -> `PERMISSION_DENIED`
