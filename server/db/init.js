const Database = require('better-sqlite3');
const path = require('path');
const db = new Database(path.join(__dirname, './invoices.db'));

db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        firstName TEXT NOT NULL,
        lastName TEXT NOT NULL,
        companyName TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS status_types (
        statusId INTEGER PRIMARY KEY AUTOINCREMENT,
        statusDescription TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invoices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ownerId INTEGER NOT NULL,
        customerName TEXT NOT NULL,
        customerEmail TEXT NOT NULL,
        invoiceDate TEXT NOT NULL,
        dueDate TEXT NOT NULL,
        invoiceAmount INTEGER NOT NULL,
        statusId INTEGER NOT NULL,
        FOREIGN KEY (statusId) REFERENCES status_types (statusId),
        FOREIGN KEY (ownerId) REFERENCES users (id)
    );
`)

// Insert status types if empty
const count = db.prepare('SELECT COUNT(*) AS count FROM status_types').get().count;
if (count == 0) {
    const insert = db.prepare('INSERT INTO status_types (statusId, statusDescription) VALUES (?, ?)');
    insert.run(1, 'Unpaid');
    insert.run(2, 'Paid');
}

module.exports = db;