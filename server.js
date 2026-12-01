const express = require("express");
const path = require("path");
const { randomUUID } = require("crypto");
const { initDatabase, db } = require("./src/database");

initDatabase();
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function validateStudent(body) {
  const errors = [];
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const regNo = typeof body.regNo === "string" ? body.regNo.trim().toUpperCase() : "";
  const department = typeof body.department === "string" ? body.department.trim() : "";
  const year = Number(body.year);

  if (!name) errors.push("Student name is required.");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push("A valid email is required.");
  if (!regNo) errors.push("Registration number is required.");
  if (!department) errors.push("Department is required.");
  if (![1, 2, 3, 4].includes(year)) errors.push("Year must be between 1 and 4.");
  return { errors, clean: { name, email, regNo, department, year } };
}

function studentById(id) {
  return db.prepare("SELECT * FROM students WHERE id = ?").get(id);
}

app.get("/api/health", (req, res) => res.json({ status: "ok", application: "CampusFlow API" }));

app.get("/api/dashboard", (req, res) => {
  const totalStudents = db.prepare("SELECT COUNT(*) AS count FROM students").get().count;
  const activeStudents = db.prepare("SELECT COUNT(*) AS count FROM students WHERE status = 'Active'").get().count;
  const attendance = db.prepare("SELECT ROUND(100.0 * SUM(CASE WHEN status='Present' THEN 1 ELSE 0 END) / NULLIF(COUNT(*),0), 1) AS average FROM attendance").get().average;
  const averageMarks = db.prepare("SELECT ROUND(AVG(marks), 1) AS average FROM marks").get().average;
  const departmentCounts = db.prepare("SELECT department, COUNT(*) AS count FROM students GROUP BY department ORDER BY count DESC").all();
  res.json({ totalStudents, activeStudents, averageAttendance: attendance ?? 0, averageMarks: averageMarks ?? 0, departmentCounts });
});

app.get("/api/students", (req, res) => {
  const search = `%${String(req.query.search || "").trim()}%`;
  const department = String(req.query.department || "").trim();
  const year = req.query.year ? Number(req.query.year) : null;
  let sql = "SELECT * FROM students WHERE (name LIKE ? OR email LIKE ? OR regNo LIKE ?)";
  const params = [search, search, search];
  if (department) { sql += " AND department = ?"; params.push(department); }
  if (year) { sql += " AND year = ?"; params.push(year); }
  sql += " ORDER BY name";
  res.json(db.prepare(sql).all(...params));
});

app.post("/api/students", (req, res) => {
  const { errors, clean } = validateStudent(req.body || {});
  if (errors.length) return res.status(400).json({ errors });
  try {
    const id = randomUUID();
    db.prepare("INSERT INTO students (id,name,email,regNo,department,year,status) VALUES (?,?,?,?,?,?,?)")
      .run(id, clean.name, clean.email, clean.regNo, clean.department, clean.year, "Active");
    return res.status(201).json(studentById(id));
  } catch (error) {
    if (String(error.message).includes("UNIQUE")) return res.status(409).json({ errors: ["Email or registration number already exists."] });
    throw error;
  }
});

app.put("/api/students/:id", (req, res) => {
  if (!studentById(req.params.id)) return res.status(404).json({ error: "Student not found." });
  const { errors, clean } = validateStudent(req.body || {});
  if (errors.length) return res.status(400).json({ errors });
  try {
    db.prepare("UPDATE students SET name=?,email=?,regNo=?,department=?,year=? WHERE id=?")
      .run(clean.name, clean.email, clean.regNo, clean.department, clean.year, req.params.id);
    return res.json(studentById(req.params.id));
  } catch (error) {
    if (String(error.message).includes("UNIQUE")) return res.status(409).json({ errors: ["Email or registration number already exists."] });
    throw error;
  }
});

app.delete("/api/students/:id", (req, res) => {
  if (!studentById(req.params.id)) return res.status(404).json({ error: "Student not found." });
  db.prepare("DELETE FROM students WHERE id=?").run(req.params.id);
  res.json({ message: "Student deleted successfully." });
});

app.get("/api/attendance", (req, res) => {
  const studentId = String(req.query.studentId || "");
  const rows = studentId
    ? db.prepare("SELECT a.*, s.name, s.regNo FROM attendance a JOIN students s ON s.id=a.studentId WHERE a.studentId=? ORDER BY date DESC").all(studentId)
    : db.prepare("SELECT a.*, s.name, s.regNo FROM attendance a JOIN students s ON s.id=a.studentId ORDER BY date DESC").all();
  res.json(rows);
});

app.post("/api/attendance", (req, res) => {
  const { studentId, date, status } = req.body || {};
  if (!studentId || !studentById(studentId)) return res.status(400).json({ errors: ["Select a valid student."] });
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return res.status(400).json({ errors: ["Enter a valid attendance date (YYYY-MM-DD)."] });
  if (!["Present", "Absent"].includes(status)) return res.status(400).json({ errors: ["Status must be Present or Absent."] });
  try {
    const id = randomUUID();
    db.prepare("INSERT INTO attendance (id,studentId,date,status) VALUES (?,?,?,?)").run(id, studentId, date, status);
    return res.status(201).json(db.prepare("SELECT * FROM attendance WHERE id=?").get(id));
  } catch (error) {
    if (String(error.message).includes("UNIQUE")) return res.status(409).json({ errors: ["Attendance is already recorded for this student and date."] });
    throw error;
  }
});


app.get("/api/marks", (req, res) => {
  const rows = db.prepare(
    "SELECT m.*, s.name, s.regNo FROM marks m JOIN students s ON s.id=m.studentId ORDER BY s.name, m.subject"
  ).all();

  res.json(rows);
});


app.post("/api/marks", (req, res) => {
  const { studentId, subject, marks, exam } = req.body || {};
  const score = Number(marks);
  if (!studentId || !studentById(studentId)) return res.status(400).json({ errors: ["Select a valid student."] });
  if (!subject || !String(subject).trim()) return res.status(400).json({ errors: ["Subject is required."] });
  if (!Number.isFinite(score) || score < 0 || score > 100) return res.status(400).json({ errors: ["Marks must be between 0 and 100."] });
  if (!exam || !String(exam).trim()) return res.status(400).json({ errors: ["Exam name is required."] });
  const id = randomUUID();
  db.prepare("INSERT INTO marks (id,studentId,subject,exam,marks) VALUES (?,?,?,?,?)")
    .run(id, studentId, String(subject).trim(), String(exam).trim(), score);
  res.status(201).json(db.prepare("SELECT * FROM marks WHERE id=?").get(id));
});

app.get("/api/reports/department", (req, res) => {
  res.json(db.prepare("SELECT department, COUNT(*) AS students FROM students GROUP BY department ORDER BY students DESC").all());
});

app.get("/api/reports/performance", (req, res) => {
  res.json(db.prepare("SELECT s.name, s.regNo, ROUND(AVG(m.marks),1) AS averageMarks, CASE WHEN AVG(m.marks)>=90 THEN 'A' WHEN AVG(m.marks)>=75 THEN 'B' WHEN AVG(m.marks)>=60 THEN 'C' WHEN AVG(m.marks)>=40 THEN 'D' ELSE 'F' END AS grade FROM students s LEFT JOIN marks m ON m.studentId=s.id GROUP BY s.id ORDER BY s.name").all());
});

app.get("/api/reports/attendance", (req, res) => {
  res.json(db.prepare("SELECT s.name, s.regNo, ROUND(100.0 * SUM(CASE WHEN a.status='Present' THEN 1 ELSE 0 END) / NULLIF(COUNT(a.id),0),1) AS attendancePercentage, COUNT(a.id) AS recordedDays FROM students s LEFT JOIN attendance a ON a.studentId=s.id GROUP BY s.id ORDER BY s.name").all());
});

app.get("/api", (req, res) => res.json({ message: "CampusFlow API", endpoints: ["/api/health", "/api/dashboard", "/api/students", "/api/attendance", "/api/marks", "/api/reports/department", "/api/reports/performance", "/api/reports/attendance"] }));

if (require.main === module) {
  app.listen(PORT, () => console.log(`CampusFlow is running at http://localhost:${PORT}`));
}
module.exports = app;
