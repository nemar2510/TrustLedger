# TrustLedger
### AI-Powered Freelancer–Client Milestone Payment Management Platform

TrustLedger is a full-stack FinTech-inspired platform designed to simplify freelance project management through milestone-based workflows, AI-powered milestone suggestions, simulated payments, internal financial records, and an append-only audit trail.

The platform provides separate dashboards for clients and freelancers, allowing both parties to manage projects, track milestones, submit deliverables, review completed work, and monitor transaction records.

> **Important:** TrustLedger Version 1.0 uses a simulated payment gateway. No real money is processed, held, safeguarded, or transferred. TrustLedger is not a regulated escrow service.

---

## 1. Project Overview

Traditional freelance collaborations can involve unclear project requirements, delayed payments, poor progress tracking, and disagreements between clients and freelancers.

TrustLedger addresses these challenges through a centralized milestone-based project management system.

### Main Objectives

- Simplify freelance project management.
- Divide projects into measurable milestones.
- Use AI to suggest project milestones.
- Improve transparency between clients and freelancers.
- Simulate milestone-based payment workflows.
- Maintain balanced internal financial records.
- Record important activities through an append-only audit trail.

---

## 2. Key Features

### Authentication and User Management
- User registration and login.
- Secure password hashing using bcryptjs.
- Client and Freelancer roles.
- Role-specific dashboards.
- Protected application routes.

### Project Management
- Create freelance projects.
- Define project budgets and deadlines.
- Create and manage milestones.
- Confirm projects.
- Assign freelancers.
- Enforce project ownership.

### AI Milestone Suggestions
- Generate milestone suggestions using Google Gemini.
- Convert project descriptions into structured milestone plans.
- Allow clients to review and edit AI suggestions.
- Require client confirmation before milestone creation.

AI does not approve work or initiate payments.

### Freelancer Management
- View assigned projects.
- Track milestone progress.
- Submit completed work.
- Provide deliverable descriptions and links.
- Monitor submission status.

### Client Review System
- Review freelancer submissions.
- Approve or reject completed work.
- Provide feedback.
- Update milestone work status.

### Simulated Payment System
- Generate simulated payment orders.
- Simulate successful and failed payments.
- Support retry after failed payments.
- Prevent duplicate payment processing.
- Validate payment ownership and milestone status.

No real payment provider transaction takes place.

### Internal Financial Ledger
- Record successful simulated payments.
- Create internal ledger transactions.
- Maintain debit and credit entries.
- Enforce unique payment-to-ledger relationships.
- Verify balanced ledger totals.

### Append-Only Audit Trail
- Record important application activities.
- Track the actor performing each action.
- Record affected entities and timestamps.
- Store additional event metadata.
- Prevent ordinary SQL UPDATE, DELETE, and TRUNCATE operations using PostgreSQL triggers.

---

## 3. Technology Stack

| Technology | Purpose |
|---|---|
| Next.js 16 | Full-stack framework |
| React 19 | User interface |
| TypeScript | Type safety |
| Tailwind CSS | Styling |
| PostgreSQL | Relational database |
| Prisma ORM 7 | Database access and migrations |
| Auth.js | Authentication |
| bcryptjs | Password hashing |
| Zod | Input validation |
| Google Gemini | AI milestone suggestions |
| Lucide | Icons |

---

## 4. Application Architecture

TrustLedger follows a modular monolithic architecture.

### Frontend
- Next.js App Router
- React components
- Tailwind CSS
- Role-specific dashboards

### Backend
- Next.js API routes
- Server-side validation
- Authentication and authorization
- Business logic

### Database
- PostgreSQL
- Prisma ORM
- Relational data models
- Database transactions
- Unique constraints

### AI Integration
- Google Gemini API
- Structured milestone suggestions
- Human review and confirmation

### Financial Records
- Simulated payment processing
- Internal double-entry ledger
- Append-only audit trail

---

## 5. Application Workflow

1. Client registers and logs in.
2. Client creates a freelance project.
3. AI generates suggested milestones.
4. Client reviews and confirms the milestones.
5. Client assigns a freelancer.
6. Freelancer views the assigned project.
7. Freelancer submits completed milestone work.
8. Client reviews the submission.
9. Client approves or rejects the work.
10. Approved milestones become eligible for simulated payment.
11. Successful simulated payments generate ledger transactions.
12. Important activities are recorded in the audit trail.

---

## 6. Database Design

TrustLedger uses the following primary database models:

| Model | Description |
|---|---|
| User | Stores user accounts and roles |
| Profile | Stores user profile information |
| Project | Stores freelance projects |
| Milestone | Stores project milestones |
| Payment | Stores simulated payment records |
| Submission | Stores freelancer deliverables |
| LedgerTransaction | Stores internal financial transactions |
| LedgerEntry | Stores debit and credit entries |
| AuditLog | Stores application activity records |
| WebhookEvent | Stores the future webhook event structure |

### Ledger Design

For every successful simulated payment:

- One DEBIT entry is created.
- One CREDIT entry is created.
- Both entries use the same amount and currency.
- Both entries belong to one ledger transaction.

This maintains balanced internal accounting records.

These entries do not represent actual money movement.

---

## 7. Security Features

TrustLedger implements the following security measures:

- Password hashing.
- Role-based access control.
- Project ownership validation.
- Server-side payment validation.
- Milestone state-transition validation.
- Database transactions.
- Unique constraints for duplicate prevention.
- Cross-client access protection.
- PostgreSQL audit immutability triggers.

**Audit security limitation:** PostgreSQL triggers prevent ordinary modifications, but sufficiently privileged database administrators or superusers can bypass these protections.

---

## 8. Project Folder Structure

```text
TrustLedger/
│
├── app/
│   ├── api/
│   │   ├── ai/
│   │   ├── auth/
│   │   ├── milestones/
│   │   ├── payments/
│   │   ├── projects/
│   │   ├── register/
│   │   └── submissions/
│   │
│   ├── client/
│   │   ├── dashboard/
│   │   └── projects/
│   │
│   ├── freelancer/
│   │   └── dashboard/
│   │
│   ├── checkout/
│   ├── login/
│   ├── register/
│   └── payment-result/
│
├── components/
│   ├── milestones/
│   ├── payments/
│   ├── projects/
│   └── submissions/
│
├── lib/
│   └── prisma.ts
│
├── prisma/
│   ├── migrations/
│   └── schema.prisma
│
├── auth.ts
├── prisma7.config.ts
├── package.json
├── tsconfig.json
└── README.md
---

## 9. Live Demo

**Live Application:** https://trustledger-bice.vercel.app/

**GitHub Repository:** https://github.com/nemar2510/TrustLedger

TrustLedger is deployed using Vercel and uses Supabase PostgreSQL for database management.

> Note: TrustLedger Version 1.0 uses simulated payments. No real money is transferred.

## 10. Getting Started

### Prerequisites

- Node.js (LTS)
- npm
- Git
- Supabase PostgreSQL database

### Installation

Clone the repository:

    git clone https://github.com/nemar2510/TrustLedger.git

Navigate to the project:

    cd TrustLedger

Install dependencies:

    npm install

Create a `.env` file and configure the required environment variables.

Generate Prisma Client:

    npx prisma generate

Start the development server:

    npm run dev

Open http://localhost:3000 in your browser.

### Production Build

    npm run build

## 11. Environment Variables

Configure the following variables in your local `.env` file:

| Variable | Purpose |
|---|---|
| DATABASE_URL | PostgreSQL database connection |
| DIRECT_URL | Direct database connection |
| AUTH_SECRET | Authentication security |
| GEMINI_API_KEY | Google Gemini API access |

Never upload actual credentials, API keys, or secrets to GitHub.

## 12. Future Enhancements

- Production payment gateway integration.
- Real-time project notifications.
- Advanced client and freelancer analytics.
- Financial reporting and insights.
- Automated milestone reminders.
- Enhanced administrative monitoring.

## 13. Author

TrustLedger is a full-stack development project focused on milestone-based freelance collaboration, simulated financial workflows, AI-assisted planning, and transaction transparency.

**Live Demo:** https://trustledger-bice.vercel.app/

**GitHub:** https://github.com/nemar2510/TrustLedger

