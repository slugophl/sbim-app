require('dotenv').config();
const express = require('express');
const cors = require('cors');
const argon2 = require('argon2');
const path = require('node:path');
const {configureSecurity, requireAuth} = require('./utils/security.js');
const {isValidDate} = require('./utils/validation.js');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
    origin: process.env.APP_ORIGIN || 'http://localhost:3000',
    credentials: true
}));
app.use(express.json());

const db = require('./db/init.js');
const { resourceLimits } = require('node:worker_threads');
db.pragma('foreign_keys = ON');
configureSecurity(app);
const asyncRoute = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);

// Health check
app.get('/api/health', (req, res) => {
    return res.json({ status: 'ok'});
});

app.get('/api/me',requireAuth,(req,res)=> {
  // S4: Return only the session user's {id,email}.
  try {
    const user = db.prepare('SELECT id, email, firstName FROM users WHERE id = ?').get(req.session.userId);

    if (!user)
      return res.status(404).json({error:'User not found'});

    return res.json({id: user.id, email: user.email, firstName: user.firstName});
  } catch (error) {
    throw error;
  }
});

app.post('/api/register', asyncRoute(async (req, res) => {
    const firstName = req.body.firstName;
    const lastName = req.body.lastName;
    const companyName = req.body.companyName;
    const email = req.body.email.trim();
    const password = req.body.password;

    const emailNormalized = email.toLowerCase();
    const emailRegexPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (firstName.length < 1 || firstName.length > 50)
        return res.status(400).json({error:'Invalid firstName value'});

    if (lastName.length < 1 || lastName.length > 50)
        return res.status(400).json({error:'Invalid lastName value'});

    if (companyName.length < 1 || companyName.length > 100)
        return res.status(400).json({error:'Invalid companyName value'});

    if (emailNormalized.length < 3 || emailNormalized.length > 254 || !emailRegexPattern.test(emailNormalized)
            || typeof password !== 'string' 
            || password.length < 8 
            || password.length > 128) 
        return res.status(400).json({error:'Invalid email or password value'});

    if (password.length < 12 || password.length > 128)
        return res.status(400).json({error:'Invalid password value'});

    try {
        const emailSelectResult = db.prepare('SELECT * FROM users WHERE email = ?').get(emailNormalized);
        if (emailSelectResult)
            return res.status(400).json({error:'Email already registered.'});
    } catch (error) {
        throw error;
    }

    const hashedPassword = await argon2.hash(password, {type: argon2.argon2id});
    try {
        const insertResult = db.prepare('INSERT INTO users (firstName, lastName, companyName, email, password) VALUES (?, ?, ?, ?, ?)').run(firstName, lastName, companyName, emailNormalized, hashedPassword);
        return res.status(201).json({id: insertResult.lastInsertRowid, firstName: firstName, lastName: lastName, companyName: companyName, email: emailNormalized});
    } catch (error) {
        throw error;
    }
}));

app.post('/api/signin', asyncRoute(async (req, res) => {
    const email = req.body.email.trim();
    const password = req.body.password;
    const emailNormalized = email.toLowerCase();

    try {
        const user = db.prepare('SELECT * FROM users WHERE email = ?').get(emailNormalized);
        if (!user || !await argon2.verify(user.password, password))
            return res.status(401).json({error:'Invalid email or password.'});

        await new Promise((resolve, reject) => req.session.regenerate(err => err ? reject(err) : resolve()));
        req.session.userId = user.id;

        await new Promise((resolve, reject) => req.session.save(err => err ? reject(err) : resolve()));
        return res.json({id: user.id, email: user.email});
    } catch (error) {
        throw error;
    }
}));

app.post('/api/logout', requireAuth, (req, res, next) => {
    // S5: destroy session; forward an error if needed; clear sid with path '/'; return {ok:true}.
    req.session.destroy(err => {
        if (err) 
            return next(err);

        res.clearCookie('sid',{path:'/'});

        return res.json({ok:true});
    });
});

app.get('/api/invoices', requireAuth, (req, res) => {
    try {
        const invoices = db.prepare(`
            SELECT i.id, i.ownerId, i.customerName, i.customerEmail, i.invoiceDate, i.dueDate, i.invoiceAmount, i.statusId, s.statusDescription AS invoiceStatus
            FROM invoices i
            INNER JOIN status_types s ON s.statusId = i.statusId
            WHERE i.ownerId = ?
            ORDER BY i.id
        `).all(req.session.userId);

        return res.json(invoices);
    } catch (error) {
        throw error;
    }
});

app.post('/api/invoices', requireAuth, (req, res) => {
    try {
        // Get valid status IDs
        const validStatusIds = db.prepare('SELECT statusId from status_types').all().map(status => status.statusId);

        const {customerName, customerEmail, invoiceDate, dueDate, invoiceAmount, invoiceStatus} = req.body || {};
        const invoiceAmountNum = Number(invoiceAmount);
        const invoiceStatusNum = Number(invoiceStatus);
        const emailNormalized = customerEmail.toLowerCase();

        const emailRegexPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (emailNormalized.length < 8 || emailNormalized.length > 254 || !emailRegexPattern.test(emailNormalized)) {
            return res.status(400).json({error: 'Customer Email must be a valid email address between 8 and 254 characters.'});
        }
        const customerNameRegexPattern = /^[A-Za-z][A-Za-z'\- ]*[A-Za-z]$|^[A-Za-z]$/;
        if (customerName.length < 1 || customerName.length > 50 || !customerNameRegexPattern.test(customerName)) {
            return res.status(400).json({error: 'Customer Name must be 1-50 characters long and can only include letters, spaces, apostrophes, and hyphens.'});
        }
        if (invoiceDate.length == 0 || !isValidDate(invoiceDate)) {
            return res.status(400).json({error: 'Invalid date entered for Invoice Date.'});
        }
        if (dueDate.length == 0 || !isValidDate(dueDate)) {
            return res.status(400).json({error: 'Invalid date entered for Due Date.'});
        }
        if (!Number.isInteger(invoiceAmountNum) || invoiceAmountNum < 1) {
            return res.status(400).json({error: 'Invoice Amount must be an decimal value greater than 0.'});
        }
        if (!Number.isInteger(invoiceStatusNum) || !validStatusIds.includes(invoiceStatusNum)) {
            return res.status(400).json({error: 'Invalid invoice status.'})
        }
        
        // Create invoice
        const result = db.prepare(`
                INSERT INTO invoices (ownerId, customerName, customerEmail, invoiceDate, dueDate, invoiceAmount, statusId)
                VALUES (?, ?, ?, ?, ?, ?, ?)    
        `).run(req.session.userId, customerName, customerEmail, invoiceDate, dueDate, invoiceAmountNum, invoiceStatusNum);

        // Get new invoice
        const invoice = db.prepare(`
            SELECT i.id, i.ownerId, i.customerName, i.customerEmail, i.invoiceDate, i.dueDate, i.invoiceAmount, i.statusId, s.statusDescription AS invoiceStatus
            FROM invoices i
            INNER JOIN status_types s ON s.statusId = i.statusId
            WHERE i.id = ? AND i.ownerId = ?
        `).get(result.lastInsertRowid, req.session.userId);

        return res.status(201).json(invoice);
    } catch (error) {
        throw error;
    }
});

app.put('/api/invoices/:id', requireAuth, (req, res) => {
    try {
        // Get valid status IDs
        const validStatusIds = db.prepare('SELECT statusId from status_types').all().map(status => status.statusId);

        const {customerName, customerEmail, invoiceDate, dueDate, invoiceAmount, invoiceStatus, id} = req.body || {};
        const invoiceAmountNum = Number(invoiceAmount);
        const invoiceStatusNum = Number(invoiceStatus);
        const invoiceIdNum = Number(id);
        const emailNormalized = customerEmail.toLowerCase();

        const emailRegexPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (emailNormalized.length < 8 || emailNormalized.length > 254 || !emailRegexPattern.test(emailNormalized)) {
            return res.status(400).json({error: 'Customer Email must be a valid email address between 8 and 254 characters.'});
        }
        const customerNameRegexPattern = /^[A-Za-z0-9\s'.,&()\-]+$/;
        if (customerName.length < 1 || customerName.length > 50 || !customerNameRegexPattern.test(customerName)) {
            return res.status(400).json({error: 'Customer Name must be between 1 and 50 characters.'});
        }
        if (invoiceDate.length == 0 || !isValidDate(invoiceDate)) {
            return res.status(400).json({error: 'Invalid date entered for Invoice Date.'});
        }
        if (dueDate.length == 0 || !isValidDate(dueDate)) {
            return res.status(400).json({error: 'Invalid date entered for Due Date.'});
        }
        if (!Number.isInteger(invoiceAmountNum) || invoiceAmountNum < 1) {
            return res.status(400).json({error: 'Invoice Amount must be an decimal value greater than 0.'});
        }
        if (!Number.isInteger(invoiceStatusNum) || !validStatusIds.includes(invoiceStatusNum)) {
            return res.status(400).json({error: 'Invalid invoice status.'});
        }
        if (!Number.isInteger(invoiceIdNum) || invoiceIdNum < 1) {
            return res.status(400).json({error: 'Invalid invoice ID.'});
        }
        
        // Edit invoice
        const result = db.prepare(`
                UPDATE invoices
                SET customerName = ?, customerEmail = ?, invoiceDate = ?, dueDate = ?, invoiceAmount = ?, statusId = ?
                WHERE id = ? AND ownerId = ?
        `).run(customerName, customerEmail, invoiceDate, dueDate, invoiceAmountNum, invoiceStatusNum, invoiceIdNum, req.session.userId);

        if (result.changes === 0) {
            return res.status(404).json({error: 'Invoice not found.'});
        }

        // Get edited invoice
        const invoice = db.prepare(`
            SELECT i.id, i.ownerId, i.customerName, i.customerEmail, i.invoiceDate, i.dueDate, i.invoiceAmount, i.statusId, s.statusDescription AS invoiceStatus
            FROM invoices i
            INNER JOIN status_types s ON s.statusId = i.statusId
            WHERE i.id = ? and i.ownerId = ?
        `).get(invoiceIdNum, req.session.userId);

        return res.json(invoice);
    } catch (error) {
        throw error;
    }
});

app.delete('/api/invoices/:id', requireAuth, (req, res) => {
    try {
        const invoiceId = Number(req.params.id);
        if (!Number.isInteger(invoiceId) || invoiceId <= 0) {
            return res.status(400).json({error: 'Invalid invoice ID.'});
        }

        const deleteResult = db.prepare(`
            DELETE FROM invoices
            WHERE id = ? AND ownerId = ?
        `).run(invoiceId, req.session.userId);

        if (deleteResult.changes === 0) {
            return res.status(404).json({error: 'Invoice not found.'});
        }

        return res.json({ok: true});
    } catch (error) {
        throw error;
    }
});

app.post('/api/file', requireAuth, (req, res) => {
    const maxSize = 10 * 1024 * 1024;
    if (req.file && req.file.size > 1024) {
        return res.status(400).json({ error: 'File size must be less than 10 MB.' });
    }

    // TODO:
    // - MAKE API CALL TO xAI AND SEND DOCUMENT TO EXTRACT DATA ELEMENTS
    // - RETURN AS JSON OBJECT
});

app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
});