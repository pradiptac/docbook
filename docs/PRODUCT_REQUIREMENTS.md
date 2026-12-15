# Product Requirements

**Source of truth:** Doctor Booking Platform Development Blueprint v1.0 (15 Dec 2026).  
**Product:** Multi-tenant doctor discovery, appointment booking, and clinic SaaS.  
**Primary market:** India.  
**Platforms:** Mobile-first web + Expo mobile app.

## Vision (MVP)

1. Patients discover doctors/clinics, view availability, and book appointments.
2. Doctors register independently and manage profile, locations, availability, and appointments.
3. Clinics register as organisations with branches, invite/associate doctors, and manage branch schedules and bookings.
4. Doctors and clinics start on **Free** plans; paid plans unlock features and higher limits.
5. A doctor is one professional identity across multiple clinics (many-to-many, branch-scoped).

## Explicitly out of MVP

- Full HIS / EMR
- Live video media (WebRTC/Twilio) — telemedicine scaffolding shipped (mock rooms)
- Live ABDM sandbox / TRAI DLT operator APIs / LLM assistant (when credentials allow)
- Product extension tracks 1–5 shipped; post-extension polish shipped (Expo clinic OPD, mobile Razorpay, analytics CSV, admin jobs, invoice seller, credential-gated adapters)

## Core principles

- One central user identity; multiple roles per user.
- Doctor ≠ child of clinic; clinic ≠ login identity.
- Subscription ownership is separate for doctors and clinics.
- Backend authz + entitlement checks are authoritative.
- Appointment integrity enforced in PostgreSQL transactions/constraints.
- Web and mobile share the same APIs and business rules.

## MVP must-haves

Central auth; patient/doctor/clinic registration; branches; doctor–clinic associations; Free plans + configurable entitlements; search and public profiles; availability + booking; pay-at-clinic; admin verification; basic notifications; responsive web; basic Expo patient/doctor flows.

## Release sequencing

See blueprint §20. Do not delay MVP for Razorpay subscriptions, SMS/WhatsApp, advanced analytics, or telemedicine.
