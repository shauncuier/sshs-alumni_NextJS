# Changelog

All notable changes to the প্রাক্তন সবুজিয়ান পরিষদ (Praktan Sabujian Parishad) alumni site,
https://www.exsabujian.org. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and versions follow [Semantic Versioning](https://semver.org/): a fix raises the last number
(1.0.1), a new feature the middle one (1.1.0), a change that breaks existing use the first (2.0.0).
How to cut a release: [docs/RELEASING.md](docs/RELEASING.md).

## [Unreleased]

## [1.18.1] - 2026-12-14

### Fixed

- Site search (the magnifier in the menu, Ctrl+K) now finds every member. It only knew the 200 members of the oldest batches, so most members from newer batches never showed up. It also finds members by their Bangla name and by SSC year, and links to the full list in the directory when there are more matches.

## [1.18.0] - 2026-12-14

### Added

- The blood donor site (blood.exsabujian.org) now has its place on the main site: "Blood donors" in the Community menu, a link in the footer, and a band on the home page to ask for blood, join as a donor or find donors.

## [1.17.8] - 2026-12-14

### Security

- Dependency updates from Hostinger's security scan: mysql2 3.26.6, nodemailer 10.6.7, js-yaml 4.3.3 and vite 8.4.2 (test tool only). `npm audit` reports no known vulnerabilities.

## [1.17.7] - 2026-12-12

### Fixed

- The site builds again on the server: the Next.js type check no longer looks at the separate blood app under `sites/`. v1.17.6 never went live because of this; it ships with this release.

## [1.17.6] - 2026-12-12

### Changed

- The join form on /register and /jubilee now says, in Bangla and English, that membership is only for former students who completed their SSC at the school. The terms of use and the signed declaration on the printed form say the same.

## [1.17.5] - 2026-12-09

### Fixed

- Committee accounts (super admin, admins, moderators and other staff) can register and pay for the Golden Jubilee. Before, the site wrongly told them they were already paid members and refused the registration.

## [1.17.4] - 2026-12-04

### Changed

- A disabled account now disappears from every public page: the alumni directory and batch pages, the member's profile page (now "not found"), their photo (admins only), the mentor list and the job board. Nobody can send a mentorship request to them or apply to their jobs. Enabling the account brings everything back. The home page, feed, magazine and network already left disabled accounts out.

## [1.17.3] - 2026-12-04

### Fixed

- The browser no longer blocks Cloudflare Web Analytics (its beacon script from `static.cloudflareinsights.com` and its reports to `cloudflareinsights.com`) or the Google Signals call (`stats.g.doubleclick.net`) made by the Google Analytics tool in Cloudflare Zaraz: both are now allowed in the Content Security Policy, which ends the console errors on every page.

## [1.17.2] - 2026-12-03

### Security

- nodemailer (sends the site's email) updated from 10.2.1 to 10.6.3, fixing GHSA-w5r8-mmxv-957g (`attachDataUrls` mixing inline images into shared attachments, and opening undecodable `data:` URLs as file paths), from Hostinger's dependency scan. The site never turns on `attachDataUrls`, so it was not exposed.

## [1.17.1] - 2026-12-02

### Security

- minimatch (used by the code checker) updated from 11.0.4 to 11.0.10, fixing CVE-2026-140008 (slow matching of long wildcard patterns), CVE-2026-140006 (`escape()` output) and CVE-2026-140007 (pattern cache memory growth), all from Hostinger's dependency scan.

## [1.17.0] - 2026-12-02

### Added

- The printed **Entries list** (event → Print → Entries list) can be sorted (order entered, newest first, name, batch, amount) and filtered by payment type, door status (checked in or not) and a search for a name, mobile, slip, form number or TrxID. The printout says which filters were used, and picking a batch keeps them.

## [1.16.0] - 2026-12-01

### Added

- The super admin can fix a member's SSC batch when it was entered wrongly: in an event registration's **Edit** dialog (the price follows the new batch) or in Admin → Users. The member's profile moves to the new batch everywhere on the site.
- The super admin can change a registration's payment type (bKash, Nagad, Bangla QR, Bank, Cash) in the same **Edit** dialog. On a confirmed payment, the income moves to that payment type's account in the books.

## [1.15.1] - 2026-12-01

### Security
- Updated `cross-spawn` (pulled in by build tools) from 7.0.6 to 7.1.2 for GHSA-ghv9-86vm-4v8m.
  The bug only affected Windows, so the live server was not exposed; `npm audit` now reports 0.
- Updated `mysql2` (used by the Prisma command-line tool when the database schema is updated) from
  3.24.6 to 3.26.0 for GHSA-f763-mv98-7rv9, GHSA-mccj-fxgw-vqw2 and GHSA-cc6q-ch5m-cffx, and
  `flatted` (used by the code checker) from 3.4.4 to 3.5.0 for GHSA-362p-2g6x-jgj9,
  GHSA-2pmx-fqfh-7m9p and GHSA-rpvg-j7px-h4mj. Hostinger's scan had flagged all seven. The
  running site talks to the database through a different driver, so members were not affected.

## [1.15.0] - 2026-12-01

### Changed
- **Sign in with a mobile number or email, in two tabs:** the login page opens on "Mobile number"
  (with the phone's number keyboard), and "Email" is one tap away. Each device remembers the tab
  last used to sign in.

## [1.14.1] - 2026-11-30

### Changed
- **Food tokens print one row per person:** breakfast, lunch and dinner side by side, so each row
  is cut as one strip and handed to that person; the kit tokens come after on their own sheets.
  A 2.5 mm gap between tokens leaves room for the scissors (plain A4, 7 rows of 3).

### Fixed
- A warning in development about attributes that browser extensions add to the page.

## [1.14.0] - 2026-11-30

### Changed
- **The join and registration form no longer fails on weak mobile data:**
  - The photo, the proof and the payment screenshot upload in the background as soon as they
    are chosen, in small pieces, with "Uploading… 45%" and "✓ Uploaded" under each file.
  - When the connection drops, the upload waits and goes on by itself from where it stopped
    ("Waiting for the internet…"); nothing has to be chosen again.
  - Pressing the button while files are still uploading is fine: the form sends itself once they
    are done.
  - The form itself is now only a few KB. If the connection drops while it is sent, it is sent
    again by itself, and a form that already arrived is never saved twice.
  - Files are smaller: the profile photo 1200 px, the proof and the payment screenshot 1600 px.
    A PDF proof over 2 MB gets a note that a photo of it uploads faster.
  - The answers typed so far stay on the member's own phone until the form is sent, so a closed
    page loses nothing (never the password, a code or a file).
- **Many members joining at the same moment (deadline night):**
  - Registrations now wait their turn instead of failing: before, 25 of 30 joins sent at once
    failed with a database error. Each registration also read a setting through a second
    database connection while holding its first, so in a rush they could block each other;
    the setting is now read first. The same was fixed where admins confirm payments, donations
    and memberships.
  - Higher per-network limits on joining and uploads, since a mobile operator puts many members
    behind one internet address (joins 120 an hour, upload passes 200, uploads 600, pieces 6000
    per 15 minutes); each upload pass still has its own limit. "Too many attempts" is now shown
    as it is, not as a dropped connection.
  - Tested: 30 joins at once all saved; one form sent three times at once saved once; 100 phones
    uploading 161 MB together all finished (local server, 24 s).
- **Security of the new uploads:** uploading needs a short-lived upload pass, given only to a
  signed-in member, after the phone or email code, or (while Admin has switched codes off) to
  anyone. Each file belongs to its pass and must match the verified phone, email or account of the
  form. Files wait in a private folder that is never served, are checked as before when the form
  is sent, and are deleted after 24 hours if no form uses them.

## [1.13.1] - 2026-11-30

### Changed
- **The registration exports include the T-shirt size:** a `Tshirt_Size` column in
  **Export Roster (CSV)** on an event's attendee list and in the export on the events list.

## [1.13.0] - 2026-11-30

### Added
- **Admins can change a member's T-shirt size** in an event's attendee list: each attendee
  now shows their size, with a dropdown to change it (S, M, L, XL, XXL), for example when a
  member asks for a bigger one. Only the size changes, not the fee or the tokens, and every
  change is in the activity log.
- **Members can change their own T-shirt size** in **My Events**, on the dashboard and now
  also on the profile page, until the event's registration deadline (or the event day). After
  that, or once a registration is cancelled or checked in, the size is shown and only the
  committee can change it.

## [1.12.0] - 2026-11-29

### Added
- **Admins can change a member's photo,** for example a clearer one for the souvenir book:
  **Change photo** next to each member in Admin → Members and in an event's attendee list.
  The new photo is used everywhere (profile, directory, ID card, printed lists and the
  souvenir zip), gets the same checks as a member's own upload, and every change is in the
  activity log.
- **Bulk SMS shows members' photos.** Each member in the contact list has their photo, or a
  "No photo" label, and a **No Photo** filter picks everyone without one, so the committee
  can text them to add a photo for the souvenir book.

## [1.11.2] - 2026-11-29

### Fixed
- **The alumni directory showed only the first 100 members.** It now says how many members
  match ("Showing 100 of 116") and a **Show more members** button loads the rest, 100 at a time.

## [1.11.1] - 2026-11-28

### Fixed
- **Joining from a phone on a weak connection.** The join form now shrinks the profile
  photo, the proof document (when it is a picture) and the payment screenshot to the size
  the site keeps anyway before sending them, so a phone uploads about 1–2 MB instead of
  10–20 MB. If the connection still drops, the member sees "The connection dropped while
  sending your form…" with their details still filled in, instead of "Failed to fetch".
- **Fewer and shorter switches to the read-only backup.** When the hosting's database
  refuses a new connection, the site tries once more a second later before switching to
  the backup copy, and once on the backup it goes back after about a minute of the main
  database working instead of three. On 28 November the database refused connections five
  times for under 30 seconds each, and each time the site stayed read-only for 3 minutes.

## [1.11.0] - 2026-11-28

### Added
- **Admin → Settings → Security:** switches for the robot check on the public forms
  (Cloudflare Turnstile) and for the receipt reader that fills in the transaction ID from
  a payment screenshot. Admins switch each on or off; every change is in the activity log.

### Changed
- The robot check and the receipt reader are **off** for now, so neither can get in the
  way of registration. Members type the transaction ID from their payment themselves.

## [1.10.0] - 2026-11-28

### Changed
- **Moderators can type in paper registration forms** (Admin → Paper forms). They only
  enter forms: printing slips, food tokens and the entries list, and the event's attendee
  list, stay with admins.

## [1.9.0] - 2026-11-27

### Added
- **Photos on the printed entries list.** The event's printed registration list now shows
  each member's profile photo next to their name, so whoever checks the door can compare
  faces. Members without a photo get an empty "No photo" box.

## [1.8.0] - 2026-11-27

### Added
- **Sign in with your mobile number.** The sign-in page now takes your email or the
  mobile number on your profile (01XXXXXXXXX, +8801…), with your usual password. No SMS
  is sent.

### Fixed
- **Faster switch to the backup copy when the database stops answering.** When the
  hosting's database refuses connections, the site now moves to the read-only backup copy
  on the first failed connection instead of waiting for a second one, which on a quiet
  site could take over a minute while signed-in members saw errors. It also waits until the
  main database has worked for about 3 minutes before switching back, so it no longer
  flips back and forth during an outage.

## [1.7.5] - 2026-11-23

### Fixed
- **Short database hiccups no longer show as errors.** When the hosting's database was
  slow for a moment to accept a new connection (more than 1 second), the site gave up and
  the page failed. It now waits up to 5 seconds, so a brief slowdown only makes that page
  load a little slower.

## [1.7.4] - 2026-11-23

### Fixed
- **Database outages, second part.** The hourly check added in 1.7.3 showed that the
  hosting closes a database connection after 20 seconds without use, and the site then
  opened a new one straight away to keep a spare: thousands of new connections an hour,
  which can set off the hosting's protection. The site now keeps no spare connections
  and closes unused ones itself after 15 seconds, so a quiet site opens none at all.

## [1.7.3] - 2026-11-23

### Fixed
- **Fewer database outages.** Hostinger found why the site kept losing its database
  permissions: it held too many database connections open at once, and Hostinger's
  automatic protection then blocks the account. Each server process now shares one
  connection pool of at most 5 connections and closes idle ones after 5 minutes, instead
  of keeping 10 open per pool for good.

### Added
- Once an hour the server log records how many connections each database has open, the
  connection limits the hosting applies, and how long a query takes on the main database and on the standby copy, to keep an eye on the
  fix above and to see whether the standby could serve as the main database.

## [1.7.2] - 2026-11-20

### Security
- A library used by the database build tool (`effect`, through Prisma) is pinned to its
  patched version, which fixes a published advisory (GHSA-7589-6fvf-x4pw). It ran only
  while building the site, never on visitor input; `npm audit` now reports nothing.

## [1.7.1] - 2026-11-20

### Fixed
- Search engines get the 192 px logo as the site icon too (Google wants a size that is a
  multiple of 48 px), so the logo can show next to the site in search results.

## [1.7.0] - 2026-11-19

### Added
- **The site keeps working when the database fails.** Public pages (home, teachers,
  committee, notices, news, events, gallery and the rest) show their last saved information
  instead of empty lists or an error page, with a small notice that it may be a little old.
- An optional standby copy of the database, updated every few minutes: when the main
  database fails, the whole site (members' pages and the admin panel too) switches to the
  copy by itself, browsing works as usual and only saving waits until the main database is
  back. Switched on by setting `STANDBY_DATABASE_URL`. The copy never holds passwords or
  the sign-in log, and uploaded documents and photos stay on our own server; while the
  copy is in use, members already signed in stay signed in and new sign-ins wait. The
  privacy section of the terms page names where the copy is kept.
- Admin → Settings → Database: choose how often the standby copy runs (2 to 30 minutes,
  5 by default) and see when the last copy ran and whether it worked.

### Changed
- When the database fails, forms and sign-in say "briefly unavailable, try again in a few
  minutes" instead of "Something went wrong", and a page that cannot load because of the
  database says "Back in a few minutes" instead of showing an error reference.

## [1.6.0] - 2026-11-19

### Added
- **Database watchdog:** the site checks its database every 3 minutes. When the host drops
  the database permissions (the outages of 17 and 19 November), the super admin and the
  registration-alert addresses get an email, and the super admin a text, within about 6
  minutes, with the steps to fix it; another email follows when it works again.
- `GET /api/health` for an uptime monitor: 200 while the database works, 503 when not.

## [1.5.0] - 2026-11-18

### Added
- **Unread message reminders:** when a direct message is still unread an hour after it
  arrived, the member gets an email, and an SMS on a verified number, at most every 6
  hours, for messages from the last 2 days. The reminder says how many messages and from
  whom, never what they say. Members
  turn either off in Settings → Notifications; admins have site-wide switches in Admin →
  Settings → SMS & verification.

### Fixed
- A message that arrives while its conversation is open on screen now counts as read.

### Security
- Next.js updated from 16.4.1 to 16.4.6, which fixes a published security advisory.

## [1.4.0] - 2026-11-18

### Added
- Members whose mobile number is not verified see a reminder on their profile and
  dashboard, and once in their notifications. "Verify now" on the profile sends an SMS
  code and confirms it in a minute; the reminder goes away for good once verified.

### Changed
- Verifying the mobile number already on the profile is optional: the profile saves
  without an SMS code. A new number still needs one.

## [1.3.0] - 2026-11-17

### Added
- Accounts → Reports has a **Charts** tab: income and expense by month, total money held
  over time, where the money came from and went (by category), and the money in each
  account, for any dates up to five years. The charts print too.

### Fixed
- Opening Reports from a link to a tab (for example an account's cash book from the
  overview) could keep showing "Working it out…": an earlier answer replaced the newer one.

## [1.2.0] - 2026-11-17

### Added
- /.well-known/security.txt (RFC 9116) says where to report a security problem: the
  association's email, renewed daily so it never expires. /security.txt points there.

### Fixed
- Emails about another person (new registrations and contact messages to the committee,
  job applications, mentorship requests and answers) landed in spam. They no longer set
  Reply-To to that person's own address; a "Write to …" button in the email does the job.

## [1.1.0] - 2026-11-16

### Added
- The admin panel footer shows the running version, linked to its release notes on GitHub.

## [1.0.0] - 2026-11-16

The site as it runs in production at https://www.exsabujian.org (live since 2026-10-28).
This is the first numbered version; earlier work is in the git history.

### Membership and events
- Joining through the Golden Jubilee registration: profile photo, proof of study, payment
  details and committee approval; the new account stays pending until approved.
- Mobile number verified by SMS code (email code only while SMS is down); one number per
  account. Admins can switch codes off in Admin → Bulk SMS.
- Manual payments by bKash, Nagad, Bangla QR, bank or cash, with a payment screenshot; the
  receipt reader fills in the transaction ID. Payment methods are managed in Admin → Payment settings.
- Events with guest prices, coupons and batch-based fees; QR tickets and gate check-in with
  the phone camera; printable registration forms and a souvenir list with photos.
- Donations during registration and on /donate, verified by the committee, with emailed receipts.

### Members
- Alumni directory, member profiles, batches, digital ID card, network, messages,
  notifications, feed, careers board and mentorship.
- Women's profile photos are hidden from everyone except admins unless the member shows them.
- Editing a profile asks for an SMS code once when the number on file was never verified.
- **Forgot password:** /forgot-password resets the password with an SMS code to the number
  on the account; every session is signed out afterwards.

### Association
- About, school, teachers (head teachers, current, office staff, former), committee and past
  committees, constitution, honor board, notices, news, gallery, stories, achievements,
  sponsors, magazine submissions, volunteers and the Golden Jubilee page with videos.

### Administration
- Admin panel with roles and permissions: verifications queue, users, events, payments,
  donations, accounts (vouchers, approvals, reports), bulk SMS, content sections and an
  activity log of every write action and sign-in.

### Security
- Cloudflare Turnstile robot check on sign-in, sending codes, joining, contact, magazine and
  password reset; the site sits behind Cloudflare and reads the real visitor address from it.
- Strict security headers (CSP, HSTS), same-origin checks, rate limits, sealed QR tokens,
  private storage for proofs, receipts and vouchers.

### Fixed (2026-11-15 to 2026-11-16)
- Robot check refused every real visitor because the allowed site address lacked the www form.
- The payment-screenshot reader crashed the server: its WebAssembly file was not shipped.
- Batch share images (/batches/[year]/opengraph-image) returned server errors: their fonts
  were not shipped. The email logo was missing for the same reason.
- A donation made while registering now shows on the verification page.

[Unreleased]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.18.1...HEAD
[1.18.1]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.18.0...v1.18.1
[1.18.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.17.8...v1.18.0
[1.17.8]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.17.7...v1.17.8
[1.17.7]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.17.6...v1.17.7
[1.17.6]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.17.5...v1.17.6
[1.17.5]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.17.4...v1.17.5
[1.17.4]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.17.3...v1.17.4
[1.17.3]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.17.2...v1.17.3
[1.17.2]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.17.1...v1.17.2
[1.17.1]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.17.0...v1.17.1
[1.17.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.16.0...v1.17.0
[1.16.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.15.1...v1.16.0
[1.15.1]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.15.0...v1.15.1
[1.15.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.14.1...v1.15.0
[1.14.1]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.14.0...v1.14.1
[1.14.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.13.1...v1.14.0
[1.13.1]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.13.0...v1.13.1
[1.13.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.12.0...v1.13.0
[1.12.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.11.2...v1.12.0
[1.11.2]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.11.1...v1.11.2
[1.11.1]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.11.0...v1.11.1
[1.11.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.10.0...v1.11.0
[1.10.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.9.0...v1.10.0
[1.9.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.8.0...v1.9.0
[1.8.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.7.5...v1.8.0
[1.7.5]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.7.4...v1.7.5
[1.7.4]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.7.3...v1.7.4
[1.7.3]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.7.2...v1.7.3
[1.7.2]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.7.1...v1.7.2
[1.7.1]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.6.0...v1.7.0
[1.6.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/shauncuier/sshs-alumni_NextJS/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/shauncuier/sshs-alumni_NextJS/releases/tag/v1.0.0
