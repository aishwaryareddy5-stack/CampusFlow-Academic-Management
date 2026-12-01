
const fs = require("fs");
const path = require("path");

// Locate the data folder
const dataDir = path.join(__dirname, "..", "data");
const dbPath = path.join(dataDir, "campusflow-test.db");

// Make sure the data folder exists
fs.mkdirSync(dataDir, { recursive: true });

// Remove the previous test database and SQLite temporary files
["", "-wal", "-shm"].forEach((suffix) => {
  const filePath = dbPath + suffix;

  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
});

// Select the separate Playwright test database
process.env.DB_FILE = "campusflow-test.db";

// Load the existing database setup and seed data
const { db, initDatabase } = require("../src/database");

try {
  // Create tables and insert the original seed records
  initDatabase();

  console.log("CampusFlow test database reset successfully!");
  console.log("Seeded students: 5");
  console.log("Seeded attendance and marks restored.");
} finally {
  db.close();
}
