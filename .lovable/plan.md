
# Swachh Karnataka — Build Plan

A mobile-first civic platform connecting citizens of Hassan district, Karnataka with municipal admins for waste complaints, pickup schedules, and support.

---

## 1. Roles & Access

- **Super Admin** — `joelkazhudadiyil@gmail.com` (auto-assigned on first sign-in). Full control, manages other admins, sees every alert.
- **Admin** — Manages complaints, pickup schedules, missed-pickup reports. Promoted only by Super Admin.
- **User** — Default role on signup. Reports complaints, views own status, chats with bot, gets pickup reminders.

Sign-in: Email/password + Google. No approval required.

---

## 2. Pages & Navigation

Bottom tab bar (mobile-first, sticky):
**Home · Report · Schedule · Chat · Profile**

| Route | Purpose |
|---|---|
| `/` | Hero + quick actions + recent complaints feed |
| `/auth` | Login / Signup (email + Google) |
| `/report` | New complaint (photo + GPS + description) |
| `/complaints` | Browse all complaints (filter/sort) |
| `/complaints/:id` | Complaint detail + status timeline |
| `/schedule` | Select area → see pickup days/times |
| `/missed-pickup` | Report a missed collection |
| `/chat` | AI assistant |
| `/profile` | User info, notification prefs, my complaints |
| `/admin` | Dashboard: complaints, missed pickups, schedules, analytics |
| `/admin/users` | Super Admin only — promote/demote admins |

---

## 3. Core Features

### Complaints
- Photo capture (camera or gallery), auto GPS with reverse-geocoded area name, description.
- Status flow: **Pending → In Progress → Resolved** (admins update; user gets notified).
- Card feed with image, area, description snippet, status pill, time ago.
- Filters: status, area, date range. Sort: newest / oldest / status.

### Pickup Schedule (Hassan district seed)
- ~8 towns: Hassan, Arsikere, Channarayapatna, Holenarasipura, Sakleshpur, Belur, Halebidu, Arkalgud.
- Each town has multiple wards/areas with realistic pickup windows (mornings 6:00–8:30 or evenings 17:30–19:30) on specific weekdays.
- User picks their area on first visit → saved to profile → schedule shown on Home.

### Missed Pickup
- Separate form: house/location, optional photo, comment.
- Stored in its own table; flagged red on admin dashboard.

### Smart Notifications (in-app + email)
- **In-app**: bell icon with unread badge, real-time updates.
- **Email**: pickup reminder 45 min before scheduled time; complaint status changes; admin alerts for new complaints / missed pickups; Super Admin gets escalations.
- Per-user notification preferences in Profile.

### AI Chatbot — Knowledge + live data + escalation
- Streaming chat UI with markdown rendering.
- Knows: how to report, pickup norms, the user's own complaints & statuses, the user's area schedule.
- Detects serious issues (repeated missed pickups, hazardous waste, urgent complaints) → auto-summarizes and posts to an **Admin Alerts** feed; emails Super Admin.

### Admin Dashboard
- Tabs: Complaints · Missed Pickups · Schedules · Alerts · Analytics.
- Inline status updates, area/schedule editor, basic charts (complaints by status, by area, weekly trend, missed-pickup hotspots).

---

## 4. Design Language

- Palette: deep green primary (`#16a34a` family), white surfaces, subtle warm grays, soft shadows, rounded-2xl cards.
- Typography: clean sans (Inter), generous spacing.
- Subtle motion: fade/slide on route change, success check animation on submit, skeleton loaders. No bouncy or playful effects.
- Mobile-first; desktop gets a centered max-width container with a side rail for admin views.
- Accessible color contrast, large tap targets, safe-area padding for mobile.

---

## 5. Backend (Lovable Cloud)

**Database tables**
- `profiles` — id, full_name, avatar, area_id, phone, notify_email, notify_inapp.
- `user_roles` — (user_id, role) where role ∈ `super_admin | admin | user`. Separate table, RLS-protected, with a `has_role()` security-definer function.
- `cities`, `areas` — Hassan district seed data.
- `pickup_schedules` — area_id, weekday, start_time, end_time, waste_type.
- `complaints` — user_id, area_id, image_url, lat, lng, location_name, description, status, created_at, updated_at.
- `complaint_status_history` — complaint_id, from_status, to_status, changed_by, note, at.
- `missed_pickups` — user_id, area_id, location, image_url, comment, created_at, resolved.
- `notifications` — user_id, type, title, body, link, read, created_at.
- `admin_alerts` — source (chatbot/system), severity, summary, related_id, created_at, acknowledged.
- `chat_conversations`, `chat_messages` — per-user history for the assistant.

**Storage**
- `complaint-photos` (public-read) and `missed-pickup-photos` buckets.

**Edge functions**
- `chat` — streaming AI assistant (Gemini via Lovable AI), with tools to read user's complaints + area schedule, and to write to `admin_alerts` for escalation.
- `schedule-pickup-reminders` — cron every 15 min; finds schedules starting in ~45 min, inserts in-app notifications, queues email reminders.
- `notify-on-complaint-change` — DB trigger → notifies user + relevant admins.
- `bootstrap-super-admin` — assigns super_admin role on first sign-in for the seeded email.

**Email** — Lovable's built-in transactional email (no third-party). Templates: pickup reminder, complaint status update, admin alert, super-admin escalation.

**Security**
- RLS on every table. Roles checked via `has_role()` (never from client). Users see only their own complaints/notifications; admins see all; only Super Admin can mutate `user_roles`.
- Zod validation on all edge function inputs.

---

## 6. Build Order

1. Enable Lovable Cloud + email infrastructure; design system tokens & layout shell.
2. Auth (email + Google), profiles, roles table, super-admin bootstrap.
3. Hassan district seed data (cities, areas, schedules).
4. Complaints: create flow (camera + GPS + upload), feed, detail, status updates.
5. Schedule page + area selection.
6. Missed pickup flow.
7. In-app notifications + email reminders cron + status-change emails.
8. AI chatbot with live-data tools and escalation.
9. Admin dashboard (complaints, missed, schedules, alerts, analytics).
10. Super Admin user-management page.
11. Polish: animations, empty states, loading skeletons, mobile QA.

---

## Notes

- Google sign-in requires you to enable the Google provider in Cloud → Users → Auth Settings (one-click, no keys needed).
- Pickup reminders need DNS verification on your sender domain to actually deliver email — in-app notifications work immediately.
- Seeded schedules are realistic samples; admins can edit them anytime from the dashboard.
