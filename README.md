# DarkWatch AI — Dark Web Threat Intelligence & Monitoring System

> **"See Threats Before They Strike."**

**DarkWatch AI** is a defensive cybersecurity monitoring, threat intelligence analysis, and reporting platform developed as a **Third Year B.Sc. Computer Science** academic project.

It works **100% locally in the browser** with no mandatory API keys, external databases, or backend setup — making it ready for both live college demonstrations and **GitHub Pages** deployment.

---

## Security & Ethical Boundaries

DarkWatch AI is strictly **defensive and educational**:

- Does **not** access illegal marketplaces or scrape Tor sites.
- Does **not** store, collect, or display stolen passwords, tokens, or raw secrets.
- Automatically **masks email indicators** (e.g., `a******@technova.example`) and strips credential-like keys during file imports.
- Clearly distinguishes **Simulated Intelligence** and **Public Advisory Examples** (`CVE-EXAMPLE-2026-xxxx`) from real-world feeds.
- Clearly marks login/registration as **Demo / Local Authentication** using salted Web Crypto SHA-256 hashes isolated per account in browser storage.

---

## Core Features

1. **SOC Dashboard** — 6 dynamic KPI counters starting at zero, Recharts visualizations (threat activity, severity distribution, category breakdown, security health score, top targeted organizations, source breakdown, detection timeline), and one-click **Load Demo Data**.
2. **Threat Intelligence Monitoring** — Full CRUD table with search, category/severity/date filters, column sorting, details modal, quick status updates, linked investigation creation, and filtered CSV/JSON export.
3. **Organization Monitoring** — Track authorized organizations and domains with correlated threat statistics and linked alert lists.
4. **Credential Exposure Monitor** — Masked email indicators, CSV/JSON notification dataset import, automatic duplicate detection, severity classification, and ownership-verification disclaimer.
5. **File Upload & Analysis Center** — Real client-side parsing for CSV, JSON, and TXT files (max 5 MB) with validation for empty files, invalid JSON, malformed CSV quotes, duplicate detection, NLP scoring, warnings, and one-click import.
6. **AI Threat Analyzer** — 6-step deterministic rule-based NLP engine (Preprocessing, Keyword Extraction, Category Classification, Weighted Risk Score 0–100: Severity 40% / Sensitive Data 25% / Urgency 20% / Org Relevance 15%, Risk Tier, Recommendations). Includes optional backend proxy hook (`/api/analyze`) for Gemini enhancement without exposing any API key in frontend code.
7. **Threat Intelligence Feed** — Modular source adapter architecture (Simulated Dark-Web Monitoring, CISA, NVD CVE, CERT-In, User-Imported Reports) with graceful offline fallbacks.
8. **Vulnerability Monitoring** — Searchable advisory table with clearly labeled fictional example CVE IDs, CVSS sorting, remediation guidance, investigated toggles, and CSV/JSON export.
9. **Alert Management** — Event-driven alerts automatically triggered by Critical/High threats, sidebar unread badge, read/resolve workflow, search, and severity filters.
10. **Investigation Center** — Create linked investigation cases, assign priority, update statuses (`Open`, `In Progress`, `Under Review`, `Resolved`), append timestamped notes, record findings, and review case history.
11. **Analytics & Reports** — Interactive Recharts trend charts plus downloadable **PDF** (`jsPDF` + `jspdf-autotable`), **CSV**, **JSON**, and print-ready executive reports.
12. **Settings & Data Management** — Profile editing, Dark/Light theme switcher, alert notification rules, full JSON workspace backup export/import, **Clear Demo Data** (preserves custom user records), and **Reset Application**.

---

## Project Structure

```text
├── .github/workflows/deploy.yml   # GitHub Pages deployment workflow
├── index.html                     # Entry HTML with fonts and metadata
├── server.ts                      # Optional Express proxy for Gemini API (/api/analyze)
├── vite.config.ts                 # Vite config with relative base ('./')
└── src/
    ├── components/
    │   ├── DarkWatchLogo.tsx      # Shield-and-eye brand SVG logo
    │   └── UIPrimitives.tsx       # Headers, modals, confirm dialogs, toasts, labels
    ├── context/
    │   └── AppContext.tsx         # Auth & workspace state management
    ├── data/
    │   └── demoDataset.ts         # Simulated educational dataset (25 threats, 4 orgs, 5 CVEs)
    ├── layouts/
    │   └── AppLayout.tsx          # Responsive collapsible SOC sidebar shell
    ├── pages/
    │   ├── AuthPage.tsx           # Local demo login, register, forgot password
    │   ├── DashboardPage.tsx
    │   ├── ThreatsPage.tsx
    │   ├── OrganizationsPage.tsx
    │   ├── CredentialsPage.tsx
    │   ├── FileAnalysisPage.tsx
    │   ├── AnalyzerPage.tsx
    │   ├── FeedPage.tsx
    │   ├── VulnerabilitiesPage.tsx
    │   ├── AlertsPage.tsx
    │   ├── InvestigationsPage.tsx
    │   ├── AnalyticsPage.tsx
    │   └── SettingsPage.tsx
    ├── services/
    │   ├── feedAdapters.ts        # Modular threat feed source adapters
    │   ├── fileAnalysisService.ts # CSV/JSON/TXT parser & validator
    │   ├── nlpEngine.ts           # 6-step rule-based NLP classifier
    │   ├── reportService.ts       # PDF, CSV & JSON report exporter
    │   └── storageService.ts      # Per-account LocalStorage persistence
    ├── types/
    │   └── index.ts               # Shared TypeScript interfaces
    └── utils/
        └── security.ts            # Masking, redaction, SHA-256 hashing, CSV escaping
```

---

## Getting Started

### Prerequisites
- Node.js 20 or newer
- npm

### Installation & Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Build & Type Check

```bash
npm run lint
npm run build
npm run preview
```

---

## Deploying to GitHub Pages

This project is pre-configured for GitHub Pages:
- `vite.config.ts` uses `base: './'` for relative asset loading under repository subpaths.
- `App.tsx` uses `HashRouter` so direct reloads and deep links work cleanly without server rewrite rules.
- `.github/workflows/deploy.yml` automatically builds and deploys on every push to `main`.

**Steps:**
1. Push this repository to GitHub (default branch `main`).
2. Open **Settings → Pages** in your GitHub repository.
3. Under **Source**, choose **GitHub Actions**.
4. Wait for the `Deploy DarkWatch AI to GitHub Pages` workflow to complete.

---

## Optional Server-Side Gemini Integration

The AI Threat Analyzer runs completely locally by default. If you optionally host `server.ts` with Node.js and set `GEMINI_API_KEY` in a server-side `.env` file (never in frontend code or GitHub), the **Enhance with Optional Backend AI** button calls `POST /api/analyze` using the official `@google/genai` SDK (`gemini-helium`).

---

## Demo & Testing Walkthrough

1. Register a local analyst account on the sign-in screen (confirm initial dashboard metrics are all **0**).
2. Click **Load Demo Data** to populate 25 categorized threat reports, 4 fictional organizations, 6 masked email indicators, 5 fictional example CVEs, 3 investigations, and event-generated alerts.
3. Test adding, editing, filtering, sorting, and exporting threats on **Threat Monitoring**.
4. Upload the downloadable **Sample CSV** (or a malformed file) in **File Analysis** to confirm validation, error handling, duplicate flagging, and import.
5. Paste a threat advisory into **AI Threat Analyzer** and verify weighted risk scoring (40% / 25% / 20% / 15%).
6. Generate a downloadable **PDF** report from **Analytics & Reports**.
7. Test **Clear Demo Data** in **Settings** and confirm user-created records remain intact.
8. Toggle between **Dark SOC** and **Light** themes and verify responsiveness on mobile viewports.

---

## License

Academic educational project — MIT / Apache-2.0 compatible demonstration.
