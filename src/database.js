const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const dataDir = path.join(__dirname, "..", "data");
fs.mkdirSync(dataDir, { recursive: true });

const databaseFile = process.env.DB_FILE || "campusflow.db";
const db = new Database(path.join(dataDir, databaseFile));
db.pragma("foreign_keys = ON");

function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      regNo TEXT NOT NULL UNIQUE,
      department TEXT NOT NULL,
      year INTEGER NOT NULL CHECK(year BETWEEN 1 AND 4),
      status TEXT NOT NULL DEFAULT 'Active'
    );
    CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY,
      studentId TEXT NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Present','Absent')),
      UNIQUE(studentId, date),
      FOREIGN KEY(studentId) REFERENCES students(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS marks (
      id TEXT PRIMARY KEY,
      studentId TEXT NOT NULL,
      subject TEXT NOT NULL,
      exam TEXT NOT NULL,
      marks REAL NOT NULL CHECK(marks BETWEEN 0 AND 100),
      FOREIGN KEY(studentId) REFERENCES students(id) ON DELETE CASCADE
    );
  `);

  const count = db.prepare("SELECT COUNT(*) AS count FROM students").get().count;
  if (count === 0) {
    const insert = db.prepare("INSERT INTO students (id,name,email,regNo,department,year,status) VALUES (?,?,?,?,?,?,?)");
    const seeds = [
      ["stu-1001", "Aarav Sharma", "aarav@campus.edu", "CSE2024001", "Computer Science", 2, "Active"],
      ["stu-1002", "Diya Reddy", "diya@campus.edu", "ECE2024002", "Electronics", 3, "Active"],
      ["stu-1003", "Kabir Patel", "kabir@campus.edu", "IT2024003", "Information Technology", 1, "Active"],
      ["stu-1004", "Meera Nair", "meera@campus.edu", "CSE2023004", "Computer Science", 4, "Active"],
      ["stu-1005", "Ishaan Rao", "ishaan@campus.edu", "MECH2024005", "Mechanical", 2, "Active"]
    ];
    const transaction = db.transaction((rows) => rows.forEach((row) => insert.run(...row)));
    transaction(seeds);
    const attendanceInsert = db.prepare("INSERT INTO attendance (id,studentId,date,status) VALUES (?,?,?,?)");
    const marksInsert = db.prepare("INSERT INTO marks (id,studentId,subject,exam,marks) VALUES (?,?,?,?,?)");
    const attendanceRows = [
      ["att-1","stu-1001","2026-11-25","Present"],["att-2","stu-1001","2026-11-26","Present"],["att-3","stu-1001","2026-11-27","Absent"],
      ["att-4","stu-1002","2026-11-25","Present"],["att-5","stu-1002","2026-11-26","Present"],["att-6","stu-1003","2026-11-25","Absent"],
      ["att-7","stu-1003","2026-11-26","Present"],["att-8","stu-1004","2026-11-25","Present"],["att-9","stu-1005","2026-11-25","Present"]
    ];
    attendanceRows.forEach((row) => attendanceInsert.run(...row));
    [
      ["mk-1","stu-1001","Database Systems","Internal 1",86],["mk-2","stu-1001","Python","Internal 1",92],
      ["mk-3","stu-1002","Digital Electronics","Internal 1",78],["mk-4","stu-1003","Programming","Internal 1",67],
      ["mk-5","stu-1004","Software Engineering","Internal 1",95],["mk-6","stu-1005","Engineering Maths","Internal 1",58]
    ].forEach((row) => marksInsert.run(...row));
  }
}
module.exports = { db, initDatabase };
