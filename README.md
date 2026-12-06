# Emergency Blood Donor Finder System

A modern, bilingual (English & Kannada) healthcare platform built to help patients and families locate verified, medically compatible blood donors rapidly during medical emergencies.

## Key Features
- **Smart Donor Matching**: Enforces medically validated ABO/Rh RBC transfusion compatibility, donor age bounds (18–65), and the mandatory 90-day spacing interval between donations.
- **Automatic Search Radius Expansion**: Searches within **5 km** around the hospital or neighborhood first, then automatically expands to **10 km** and **20 km** until verified eligible donors are matched.
- **Voice Search**: Supports natural spoken or typed queries (e.g., *"Find O positive blood donors near Marathahalli"*).
- **English & Kannada Interface**: Full bilingual UI toggle for accessibility across beginners and elderly users.
- **Emergency Alerts & Request Tracking**: Dispatches privacy-protected alerts to consented verified donors and tracks requests across `Pending`, `Accepted`, `Rejected`, and `Completed` states.
- **Privacy & Verification Safeguards**: Personal phone numbers and emails are masked publicly; only administrator-verified donors appear in searches.

## Local Installation & Running
1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the full-stack server (port 3000):
   ```bash
   npm run dev
   ```
3. Build for production:
   ```bash
   npm run build
   npm start
   ```

## Database
- Live runtime uses Node.js relational SQLite (`data/blood_donor.db`) initialized automatically by `src/server/db.ts`.
- A MySQL-compatible reference schema is also provided in `database/mysql_schema.sql`.
