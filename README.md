# CRM Starter

A small local CRM for keeping track of people, relationships, follow-ups and deals. Explore a fictional business as a guest, or create an empty workspace for your own business. No account, API key, email server or hosting service is required.

This is an independent starter project. Your copy has its own code and local database. It does not connect to another company's CRM or copy anyone's operational contacts.

## Start locally

Install [Node.js 24 or later](https://nodejs.org/) and download or clone this repository. Open a terminal in the project folder, then run:

```sh
npm ci
npm run build
npm start
```

Open **http://127.0.0.1:4717** in the same computer's browser. Leave the terminal running while using the app. Press `Ctrl+C` to stop it.

- **Continue as guest** opens Harborlight Design, a fictional web design business. Every person, relationship, message, deal value and interaction in this demo is synthetic. Guest changes stay in memory for that session and disappear when you leave the session or restart the server. Guest sessions are separate from your saved business workspace.
- **Set up your business** creates an empty local workspace with your business and sender details. Saved changes persist on that computer in the ignored `data/` folder. If a workspace already exists, open it instead of creating another one.

Guest mode is for exploring the software. Do not put real customer information into it as a substitute for a saved workspace.

## A simple workflow

1. Start with **Today** to see follow-ups and records that need attention.
2. Add prospective customers in **People**, or keep potential conversation paths in **My network**.
3. Open a person to keep notes, interactions and draft messages together. Log an email, reply, call or meeting after it actually happens.
4. Create a **Deal** when you want to track a specific opportunity. Move it through Discovery, Contacted, Qualified, Proposal, Negotiation and Won, or mark it Lost. Record the next step and a follow-up date.
5. Review and approve the exact message and recipient before a manual handoff. Editing the message or recipient clears the approval.
6. Export a backup from **Settings** regularly, especially before moving computers or restoring data.

The app does not send email or LinkedIn messages. An approved draft is not evidence that a message was sent. The activity history records workspace edits; the interaction timeline records the conversations you explicitly log. Moving a deal or creating a draft does not establish customer interest.

**My network** has LinkedIn, School, Company and My contacts categories. These are relationship notes you enter or import, not automated directory scans. A school or company affiliation does not imply that someone will make an introduction. Add a network person to the CRM when you want to manage them as a contact; opening the linked person should reuse that contact.

## Bring your own records

Use the fictional files in [`examples/`](examples/) to see the CSV headers before preparing your own imports. Keep a header row, use one person per row and save dates as `YYYY-MM-DD`. Quote values containing commas. Use only information you are allowed to store.

Backups contain the workspace, including contacts and notes. Keep them private and outside the repository. A restore replaces the current workspace; export a fresh backup first. Restored messages require review and approval again.

## Use this as a starter for your business

This repository is a GitHub template: choose **Use this template → Create a new repository**. You need access to this private repository to use that button. You can also receive the source ZIP from its owner, extract it, and initialize your own repository. Each business should have a separate copy and database. Keep your new repository private while your group evaluates it.

You can change the business profile through the app without editing source code. For code changes, see the [development guide](docs/development.md). Copies do not automatically receive fixes from this repository: record the version you started from and review future changes before applying them.

This version is **0.1.0**. It is a local prototype for a single trusted operator per workspace. Teammates can run independent copies; a copy is not a shared hosted team database. This version includes no remote deployment setup, online access codes, per-user permissions, automatic contact discovery, message delivery, experiments or AI provider integration.

## Data and privacy

The server listens only on `127.0.0.1`. There is no app login for local business workspaces; someone using your device can open the app. Keep your device account and backups secure. Do not expose this server to the internet or treat guest mode as a security boundary for sharing a live business workspace. Production authentication and hosted storage would need a separate implementation and review.

`data/`, `backups/`, `exports/`, `private/`, environment files and database files are ignored by Git. Ignore rules do not remove information that was already committed. Review staged files before every commit. A private code repository is not a customer database or a backup service.

All included sample data is fictional and uses reserved `.example` email domains. Sample activity and deal values are demonstrations, not customer evidence or performance claims.

## Checks

```sh
npm test
npm run build
```

Tests use synthetic records and isolated storage. No paid service or live customer account is needed.

See the [version 0.1 verification notes](docs/verification.md) for checks performed and their limits.
