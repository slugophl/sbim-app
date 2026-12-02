# Small Business Invoice Management (SBIM)

A full-stack web application that lets small-business users register, sign in, and manage invoices. It includes protected routes, session-based authentication with CSRF protection, integer-cent monetary storage, unpaid/paid totals, and a pie chart summary.

## Tech Stack

- **Frontend**: React, Vite, React Router, React-Bootstrap, Chart.js
- **Backend**: Node.js, Express, better-sqlite3, Argon2, express-session
- **Database**: SQLite

## Prerequisites

- Node.js 20 or later
- npm
- Git

## Installation

```bash
git clone https://github.com/slugophl/sbim-app.git
cd sbim-app

# Backend
cd server
npm install
cp .env.example .env
cd ..

# Frontend
cd client
npm install
cd ..
```

### Configure the backend environment

Edit `server/.env` and set at least the following values:

```properties
SESSION_SECRET=replace-with-a-long-random-string-at-least-32-characters
APP_ORIGIN=http://localhost:5173
PORT=3001
```

## Database Initialization

The SQLite database file `server/invoices.db` is created automatically the first time the server starts.

- Tables (`users`, `status_types`, `invoices`) are created if they do not exist.
- Two status records are seeded: **Unpaid** (`1`) and **Paid** (`2`).
- Two sample users and six invoices are seeded if the `users` table is empty.

### Start with a clean sample database

1. Stop the server.
2. Delete the file `server/invoices.db`.
3. Start the server again. The schema and seed data will be recreated.

## Starting the Application

Open two terminals.

### Terminal 1 – Backend

```bash
cd server
npm run dev
```

The API is available at: [http://localhost:3001](http://localhost:3001/)

### Terminal 2 – Frontend

```bash
cd client
npm run dev
```

The React application is available at: [http://localhost:5173](http://localhost:5173/)

## Local URLs

| Service | URL |
| :--- | :--- |
| Frontend | [http://localhost:5173](http://localhost:5173/) |
| Backend | [http://localhost:3001](http://localhost:3001/) |
| Health | [http://localhost:3001/api/health](http://localhost:3001/api/health) |

## Sample Login Accounts

| Name | Email | Password |
| :--- | :--- | :--- |
| Samuel Lugo | `s.lugo@acmecorp.com` | `password1234` |
| Maria Lugo | `mg.lugo@acmecorp.com` | `password1234` |
