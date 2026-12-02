const Database = require('better-sqlite3');
const path = require('path');
const argon2 = require('argon2');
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

// Seed status types, users and invoices
async function seedData() {
    // Insert status types if empty
    const count = db.prepare('SELECT COUNT(*) AS count FROM status_types').get().count;
    if (count == 0) {
        const insert = db.prepare('INSERT INTO status_types (statusId, statusDescription) VALUES (?, ?)');
        insert.run(1, 'Unpaid');
        insert.run(2, 'Paid');
    }

    const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
    if (userCount > 0) return;

    const passwordHash = await argon2.hash('password1234');

    const insertUser = db.prepare(`
        INSERT INTO users (firstName, lastName, companyName, email, password)
        VALUES (?, ?, ?, ?, ?)
    `);

    const samuel = insertUser.run('Samuel', 'Lugo', 'ACME Corporation', 's.lugo@acmecorp.com', passwordHash);
    const maria = insertUser.run('Maria', 'Lugo', 'ABC Corporation', 'mg.lugo@abccorp.com', passwordHash);

    const insertInvoice = db.prepare(`
        INSERT INTO invoices (ownerId, customerName, customerEmail, invoiceDate, dueDate, invoiceAmount, statusId)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    // Samuel's invoices (amounts in cents)
    insertInvoice.run(samuel.lastInsertRowid, 'Northwind Traders', 'ap@northwind.example', '2026-11-01', '2026-11-30', 125000, 1); // $1,250.00 Unpaid
    insertInvoice.run(samuel.lastInsertRowid, 'Contoso Ltd', 'billing@contoso.example', '2026-11-05', '2026-12-05', 87550, 2);     // $875.50 Paid
    insertInvoice.run(samuel.lastInsertRowid, 'Fabrikam Inc', 'accounts@fabrikam.example', '2026-11-10', '2026-12-10', 45000, 1); // $450.00 Unpaid

    // Maria's invoices
    insertInvoice.run(maria.lastInsertRowid, 'Adventure Works', 'finance@adventure.example', '2026-11-02', '2026-12-02', 210000, 2); // $2,100.00 Paid
    insertInvoice.run(maria.lastInsertRowid, 'Wide World Importers', 'ap@wideworld.example', '2026-11-08', '2026-12-08', 67525, 1); // $675.25 Unpaid
    insertInvoice.run(maria.lastInsertRowid, 'Litware Inc', 'billing@litware.example', '2026-11-15', '2026-12-15', 32000, 1);       // $320.00 Unpaid
}

seedData().catch(err => console.error('Seed error:', err));

module.exports = db;