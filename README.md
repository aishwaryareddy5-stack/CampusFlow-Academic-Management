# CampusFlow – Academic Management & QA Automation

A beginner-friendly academic portal used to practise the four project phases:
1. Build a useful web application.
2. Test REST APIs with Postman.
3. Automate browser scenarios with Playwright.
4. Run automated checks through GitHub Actions.

## Features

- Dashboard with student, attendance and marks KPIs
- Student profiles with search, department and year filters
- Attendance recording with duplicate-per-day protection
- Marks entry with 0–100 validation
- Reports for department distribution, attendance and performance grades

## Tools

- HTML, CSS and JavaScript
- Node.js and Express
- SQLite using better-sqlite3
- Postman
- Playwright
- Git, GitHub and GitHub Actions

## Run locally

Requires Node.js 20 or later.

```bash
npm install
npm start
```

Open http://localhost:3000

The SQLite database is created automatically at `data/campusflow.db` and sample data is inserted on the first run.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | API health |
| GET | `/api/dashboard` | Dashboard KPIs |
| GET | `/api/students` | List/search/filter students |
| POST | `/api/students` | Register student |
| PUT | `/api/students/:id` | Update student |
| DELETE | `/api/students/:id` | Delete student |
| GET | `/api/attendance` | Attendance records |
| POST | `/api/attendance` | Record attendance |
| GET | `/api/marks` | Marks records |
| POST | `/api/marks` | Add marks |
| GET | `/api/reports/department` | Department summary |
| GET | `/api/reports/performance` | Average marks and grades |
| GET | `/api/reports/attendance` | Attendance percentages |

## Phase 2 – Postman

Import `postman/CampusFlow.postman_collection.json` into Postman. Start the application first. Run the requests in the documented order; the collection stores the created student ID for update and delete calls.

## Phase 3 – Playwright

```bash
npx playwright install chromium
npm run test:e2e
npm run test:report
```

Playwright starts the local server through `playwright.config.js`. Tests cover dashboard KPIs, student registration and filters, attendance, marks, reports and an invalid marks API case.

## Phase 4 – GitHub Actions

Push the repository to GitHub. The workflow at `.github/workflows/ci.yml` installs dependencies and Chromium, runs Playwright tests and uploads the HTML report.

This is CI automation, not automated production deployment.

## Project structure

```text
CampusFlow-Academic-Management-QA/
├── .github/workflows/ci.yml
├── data/                         # SQLite database created on first run
├── postman/CampusFlow.postman_collection.json
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── src/database.js
├── tests/campusflow.spec.js
├── .gitignore
├── package.json
├── playwright.config.js
├── server.js
└── README.md
```

## Important

This is a learning/demo application. It has no login or role-based security and is not production-hardened. Test data is local and should not contain real student personal information.
