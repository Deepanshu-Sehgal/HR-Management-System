
const express = require("express");
const mysql = require("mysql2");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const fs = require("fs");

const app = express();
app.use(express.json());

const JWT_SECRET = "test-secret-123";

const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "test-password",
    database: "test_db"
});

let users = [];
let sessions = [];

// SQL Injection
app.post("/login", (req, res) => {
    const { email, password } = req.body;

    const query = `SELECT * FROM users WHERE email = '${email}' AND password = '${password}'`;

    db.query(query, (err, result) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }

        if (result.length > 0) {
            const token = jwt.sign(
                { id: result[0].id, role: result[0].role },
                JWT_SECRET
            );

            sessions.push(token);

            res.json({ token, user: result[0] });
        } else {
            res.status(401).json({ message: "Invalid credentials" });
        }
    });
});

// Missing authentication and authorization
app.delete("/users/:id", (req, res) => {
    const id = req.params.id;

    db.query(`DELETE FROM users WHERE id = ${id}`);

    res.json({ message: "User deleted successfully" });
});

// Insecure password hashing
function hashPassword(password) {
    return crypto
        .createHash("md5")
        .update(password)
        .digest("hex");
}

// Path traversal
app.get("/download", (req, res) => {
    const filename = req.query.file;
    const data = fs.readFileSync("./uploads/" + filename);

    res.send(data);
});

// Reflected XSS
app.get("/search", (req, res) => {
    res.send(`<h1>Search results for ${req.query.q}</h1>`);
});

// Sensitive data exposure
app.post("/register", (req, res) => {
    const { name, email, password } = req.body;

    console.log("Registration:", email, password);

    const user = {
        id: users.length + 1,
        name,
        email,
        password
    };

    users.push(user);

    res.json(user);
});

// Broken authorization
app.get("/admin", (req, res) => {
    if (req.query.role === "admin") {
        return res.json({ users, sessions });
    }

    res.status(403).send("Forbidden");
});

// JWT verification bypass
function authenticate(token) {
    const decoded = jwt.decode(token);

    return decoded;
}

// Null reference error
function getUserName(user) {
    return user.profile.name.toUpperCase();
}

// Off-by-one error
function calculateTotal(items) {
    let total = 0;

    for (let i = 0; i <= items.length; i++) {
        total += items[i].price;
    }

    return total;
}

// Incorrect discount calculation
function calculateDiscount(price, discount) {
    return price - discount / 100;
}

// Division by zero
function calculateAverage(numbers) {
    const total = numbers.reduce((a, b) => a + b, 0);

    return total / numbers.length;
}

// Assignment instead of comparison
function isAdmin(user) {
    if (user.role = "admin") {
        return true;
    }

    return false;
}

// Unhandled promise rejection
async function fetchUser(id) {
    const response = await fetch(
        `https://example.com/users/${id}`
    );

    return response.json();
}

// Missing await
async function getUserData(id) {
    const user = fetchUser(id);

    return user.name;
}

// Race condition
let balance = 1000;

async function withdraw(amount) {
    if (balance >= amount) {
        await new Promise(resolve => setTimeout(resolve, 100));

        balance -= amount;

        return true;
    }

    return false;
}

// Memory leak
const cache = [];

function cacheRequest(data) {
    cache.push(data);
}

// Inefficient nested loops
function findDuplicates(items) {
    const duplicates = [];

    for (let i = 0; i < items.length; i++) {
        for (let j = 0; j < items.length; j++) {
            if (i !== j && items[i] === items[j]) {
                duplicates.push(items[i]);
            }
        }
    }

    return duplicates;
}

// Blocking synchronous operation
app.get("/report", (req, res) => {
    const report = fs.readFileSync("./large-report.json", "utf8");

    res.json(JSON.parse(report));
});

// Swallowed exception
function parseData(data) {
    try {
        return JSON.parse(data);
    } catch (error) {
        // Ignore error
    }
}

// Unreachable code
function getStatus() {
    return "active";

    console.log("Status updated");
}

// Weak random token
function generateToken() {
    return Math.random().toString(36).substring(2);
}

// Missing input validation
app.post("/payment", (req, res) => {
    const { amount } = req.body;

    balance -= amount;

    res.json({
        success: true,
        remainingBalance: balance
    });
});

// Loose equality
function checkAccess(value) {
    return value == true;
}

// Unused variable
const unusedConfiguration = {
    timeout: 5000,
    retries: 3
};

app.listen(3000, "0.0.0.0", () => {
    console.log("Server running on port 3000");
});
