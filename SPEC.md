# Email Auto — SPEC.md

## 1. Concept & Vision

A self-hosted cold email automation platform for Lithuanian B2B outreach. Designed for a solo operator running the app locally on their MacBook. The app handles the full lifecycle: find leads → validate → personalize → send → handle replies → manage pipeline. Clean, fast, no fluff. Feels like a premium SaaS tool, runs for free.

**Tech stack:** Next.js (frontend) + Express/TypeScript (backend) + SQLite (database) + Gmail API (sending) + Claude API (AI)

---

## 2. Design Language

- **Aesthetic:** Dark, minimal, focused. Dark mode primary. Inspired by Linear/Raycast.
- **Colors:**
  - Background: `#0a0a0f` (near black)
  - Surface: `#13131a` (card bg)
  - Border: `#1e1e2e`
  - Primary: `#6366f1` (indigo)
  - Accent: `#22c55e` (green for positive actions)
  - Danger: `#ef4444` (red)
  - Warning: `#f59e0b` (amber)
  - Text: `#f1f1f4` (near white)
  - Muted: `#6b7280`
- **Typography:** Inter (system fallback: -apple-system)
- **Motion:** Subtle. Hover states, 150ms transitions, no bounce/elastic.
- **Icons:** Lucide React

---

## 3. Data Model

### Lead
```
id: string (uuid)
firstName: string
lastName: string
email: string
company: string
companyDomain: string
companySize: string (enum: startup/sme/enterprise)
industry: string
jobTitle: string
linkedinUrl: string
apolloId: string
location: string (city, country)
phone: string
status: enum (new/contacted/qualified/replied/bounced/done)
score: number (0-100)
personalizationNotes: string (AI-generated context)
sequenceStage: number (0 = not in sequence)
lastContactedAt: datetime
nextActionAt: datetime
createdAt: datetime
updatedAt: datetime
```

### Campaign
```
id: string
name: string
subjectLine: string
templateType: enum (cold/followup1/followup2/final)
status: enum (draft/active/paused/completed)
dailyLimit: number (emails per day, default 50)
sentCount: number
replyCount: number
openCount: number
bounceCount: number
startDate: datetime
endDate: datetime (nullable)
createdAt: datetime
```

### Sequence (multi-step email sequence)
```
id: string
name: string
steps: SequenceStep[]
isActive: boolean
```

### SequenceStep
```
id: string
sequenceId: string
stepOrder: number (1-4)
templateType: enum (cold/followup1/followup2/final)
subjectLine: string
body: string
delayDays: number (days after previous step)
isActive: boolean
```

### EmailActivity
```
id: string
leadId: string
campaignId: string (nullable)
direction: enum (outbound/inbound)
status: enum (sent/delivered/opened/clicked/replied/bounced/failed)
subject: string
bodyPreview: string
openedAt: datetime (nullable)
repliedAt: datetime (nullable)
createdAt: datetime
```

### Setting (key-value store)
```
key: string
value: string (encrypted for secrets)
```

---

## 4. Features

### 4.1 Lead Management
- Upload CSV or add manually
- Bulk import from Apollo.io search results
- Enrich leads with company data (Apollo/Hunter)
- Validate email addresses (debounce API)
- Score leads automatically
- Tag and filter leads
- Duplicate detection

### 4.2 Email Campaigns
- Create campaigns with 4-step sequences (cold → followup1 → followup2 → final)
- Lithuanian language templates, AI-personalized per lead
- Daily sending limit (protects Gmail from rate limits)
- Pause/resume campaigns
- A/B subject line testing (future)

### 4.3 AI Personalization
- Per-lead personalization using Claude:
  - Reference their LinkedIn/website if available
  - Industry-specific hooks
  - Company size-appropriate messaging
- Reply classification (interested/pitching/meeting/not interested/spam)
- Auto-generate follow-up based on reply content

### 4.4 Sending
- Gmail API with OAuth2 (500/day free)
- Warmup mode (gradual ramp-up for new accounts)
- Rotation between multiple Gmail accounts (future)
- Open/click tracking via redirect URLs

### 4.5 Reply Handling
- Fetch replies via Gmail API
- Classify reply type with Claude
- Route to appropriate workflow
- Mark lead as "replied" in CRM
- Auto-respond for common cases (future)

### 4.6 Dashboard
- Campaign performance (sent/replied/bounce rates)
- Pipeline overview (leads by status)
- Daily activity feed
- Upcoming actions

---

## 5. API Endpoints

### Leads
- `GET /api/leads` — list with filters/pagination
- `POST /api/leads` — create single lead
- `POST /api/leads/bulk` — bulk upload (CSV)
- `GET /api/leads/:id` — get lead details
- `PATCH /api/leads/:id` — update lead
- `DELETE /api/leads/:id` — delete lead
- `POST /api/leads/:id/enrich` — enrich from Apollo/Hunter
- `GET /api/leads/:id/activities` — email history for lead

### Campaigns
- `GET /api/campaigns` — list campaigns
- `POST /api/campaigns` — create campaign
- `GET /api/campaigns/:id` — campaign details
- `PATCH /api/campaigns/:id` — update campaign
- `POST /api/campaigns/:id/start` — start campaign
- `POST /api/campaigns/:id/pause` — pause campaign

### Sequences
- `GET /api/sequences` — list sequences
- `POST /api/sequences` — create sequence
- `PATCH /api/sequences/:id` — update sequence
- `POST /api/sequences/:id/steps` — add step

### Sending
- `POST /api/send/test` — send test email
- `GET /api/send/status` — sending queue status

### Replies
- `GET /api/replies` — fetch and list new replies
- `POST /api/replies/:id/classify` — classify a reply

### Auth
- `GET /api/auth/gmail` — initiate Gmail OAuth
- `GET /api/auth/gmail/callback` — OAuth callback
- `GET /api/auth/gmail/status` — check connection status

### Settings
- `GET /api/settings` — get all settings
- `PUT /api/settings` — update settings
- `POST /api/settings/api-key` — set API key

---

## 6. Out of Scope (Future)
- LinkedIn DM automation
- SMS
- Multiple user accounts
- Email template builder UI
- Advanced analytics / charts
- Mobile app
- Cloud hosting / Docker

---

## 7. Free Tier Limits
- Gmail: 500 emails/day
- Apollo.io: 500 credits/month (~100-200 leads)
- Hunter.io: 25 searches/month
- DeBounce: 50 validated emails/month (free tier)
- Claude API: $5-15/month depending on volume
- App: runs locally, no hosting cost
