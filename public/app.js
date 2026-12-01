const $ = (selector) => document.querySelector(selector);
const pageNames = { dashboard: "Dashboard overview", students: "Student directory", attendance: "Attendance management", marks: "Marks & results", reports: "Academic reports" };
let studentsCache = [];

async function api(url, options = {}) {
  const response = await fetch(url, { headers: { "Content-Type": "application/json" }, ...options });
  const body = await response.json();
  if (!response.ok) throw new Error(body.errors?.join(" ") || body.error || "Request failed.");
  return body;
}
function notify(message) {
  const toast = $("#toast"); toast.textContent = message; toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}
function showMessage(selector, message, success = false) {
  const el = $(selector); el.textContent = message; el.className = success ? "message success" : "message";
}
function showPage(page) {
  document.querySelectorAll(".page").forEach((el) => el.classList.toggle("active", el.id === `${page}-page`));
  document.querySelectorAll(".nav-item").forEach((el) => el.classList.toggle("active", el.dataset.page === page));
  $("#page-title").textContent = pageNames[page]; $("#page-crumb").textContent = page.toUpperCase();
  if (page === "dashboard") loadDashboard();
  if (page === "students") loadStudents();
  if (page === "attendance") { fillStudentSelects(); loadAttendance(); }
  if (page === "marks") { fillStudentSelects(); loadMarks(); }
  if (page === "reports") loadReports();
}
document.querySelectorAll(".nav-item").forEach((button) => button.addEventListener("click", () => showPage(button.dataset.page)));
document.querySelectorAll("[data-go]").forEach((button) => button.addEventListener("click", () => showPage(button.dataset.go)));
$("#today-date").textContent = new Date().toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

async function loadDashboard() {
  const data = await api("/api/dashboard");
  $("#total-students").textContent = data.totalStudents;
  $("#active-students").textContent = data.activeStudents;
  $("#average-attendance").textContent = `${data.averageAttendance}%`;
  $("#average-marks").textContent = data.averageMarks;
  $("#department-chart").innerHTML = data.departmentCounts.length ? data.departmentCounts.map((item) =>
    `<div class="bar-row"><span>${escapeHtml(item.department)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.max(4, item.count / Math.max(data.totalStudents,1) * 100)}%"></div></div><b>${item.count}</b></div>`
  ).join("") : '<div class="empty">No department data yet.</div>';
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
}
function resetStudentForm() {
  $("#student-form").reset(); $("#student-id").value = ""; $("#student-form-title").textContent = "Register new student";
  $("#student-save").textContent = "Save student"; $("#student-form-card").classList.add("hidden"); showMessage("#student-message", "");
}
$("#add-student-toggle").addEventListener("click", () => { resetStudentForm(); $("#student-form-card").classList.remove("hidden"); });
$("#student-cancel").addEventListener("click", resetStudentForm);

async function loadStudents() {
  const query = new URLSearchParams();
  if ($("#student-search").value) query.set("search", $("#student-search").value);
  if ($("#department-filter").value) query.set("department", $("#department-filter").value);
  if ($("#year-filter").value) query.set("year", $("#year-filter").value);
  studentsCache = await api(`/api/students?${query}`);
  $("#student-total-label").textContent = `${studentsCache.length} student record(s)`;
  $("#students-empty").classList.toggle("hidden", studentsCache.length > 0);
  $("#students-body").innerHTML = studentsCache.map((student) => `<tr>
    <td>${escapeHtml(student.name)}<br><small>${escapeHtml(student.email)}</small></td><td>${escapeHtml(student.regNo)}</td>
    <td>${escapeHtml(student.department)}</td><td>Year ${student.year}</td><td><span class="pill">${student.status}</span></td>
    <td><button class="table-action" data-edit="${student.id}">Edit</button><button class="table-action delete" data-delete="${student.id}">Delete</button></td></tr>`).join("");
  $("#students-body").querySelectorAll("[data-edit]").forEach((button) => button.addEventListener("click", () => editStudent(button.dataset.edit)));
  $("#students-body").querySelectorAll("[data-delete]").forEach((button) => button.addEventListener("click", () => deleteStudent(button.dataset.delete)));
  fillStudentSelects();
}
async function editStudent(id) {
  const student = studentsCache.find((item) => item.id === id); if (!student) return;
  $("#student-form-card").classList.remove("hidden"); $("#student-form-title").textContent = "Edit student profile";
  $("#student-id").value = student.id; $("#student-name").value = student.name; $("#student-email").value = student.email;
  $("#student-reg").value = student.regNo; $("#student-dept").value = student.department; $("#student-year").value = student.year;
  $("#student-save").textContent = "Update student"; window.scrollTo({ top: 0, behavior: "smooth" });
}
async function deleteStudent(id) {
  const student = studentsCache.find((item) => item.id === id);
  if (!confirm(`Delete ${student?.name || "this student"}? This also removes related attendance and marks.`)) return;
  await api(`/api/students/${id}`, { method: "DELETE" }); notify("Student deleted."); await loadStudents(); loadDashboard();
}
$("#student-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = $("#student-id").value;
  const payload = { name: $("#student-name").value, email: $("#student-email").value, regNo: $("#student-reg").value, department: $("#student-dept").value, year: Number($("#student-year").value) };
  try {
    await api(id ? `/api/students/${id}` : "/api/students", { method: id ? "PUT" : "POST", body: JSON.stringify(payload) });
    resetStudentForm(); notify(id ? "Student profile updated." : "Student registered."); await loadStudents(); loadDashboard();
  } catch (error) { showMessage("#student-message", error.message); }
});
["#student-search", "#department-filter", "#year-filter"].forEach((selector) => $(selector).addEventListener(selector === "#student-search" ? "input" : "change", loadStudents));

async function fillStudentSelects() {
  const students = await api("/api/students");
  ["#attendance-student", "#marks-student"].forEach((selector) => {
    const select = $(selector); const previous = select.value;
    select.innerHTML = '<option value="">Select student</option>' + students.map((s) => `<option value="${s.id}">${escapeHtml(s.name)} (${escapeHtml(s.regNo)})</option>`).join("");
    if (previous) select.value = previous;
  });
}
$("#attendance-date").value = new Date().toISOString().slice(0, 10);
$("#attendance-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await api("/api/attendance", { method: "POST", body: JSON.stringify({ studentId: $("#attendance-student").value, date: $("#attendance-date").value, status: $("#attendance-status").value }) });
    showMessage("#attendance-message", "Attendance saved successfully.", true); await loadAttendance(); loadDashboard();
  } catch (error) { showMessage("#attendance-message", error.message); }
});
async function loadAttendance() {
  const rows = await api("/api/attendance");
  $("#attendance-body").innerHTML = rows.map((r) => `<tr><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.regNo)}</td><td>${r.date}</td><td><span class="pill ${r.status === "Absent" ? "absent" : ""}">${r.status}</span></td></tr>`).join("");
}
$("#marks-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await api("/api/marks", { method: "POST", body: JSON.stringify({ studentId: $("#marks-student").value, subject: $("#marks-subject").value, exam: $("#marks-exam").value, marks: Number($("#marks-score").value) }) });
    showMessage("#marks-message", "Marks saved successfully.", true); $("#marks-form").reset(); await loadMarks(); loadDashboard();
  } catch (error) { showMessage("#marks-message", error.message); }
});
async function loadMarks() {
  const rows = await api("/api/marks");
  $("#marks-body").innerHTML = rows.map((r) => `<tr><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.regNo)}</td><td>${escapeHtml(r.subject)}</td><td>${escapeHtml(r.exam)}</td><td><b>${r.marks}/100</b></td></tr>`).join("");
}
async function loadReports() {
  const [departments, attendance, performance] = await Promise.all([api("/api/reports/department"), api("/api/reports/attendance"), api("/api/reports/performance")]);
  const total = departments.reduce((sum, item) => sum + item.students, 0);
  $("#report-departments").innerHTML = departments.map((item) => `<div class="bar-row"><span>${escapeHtml(item.department)}</span><div class="bar-track"><div class="bar-fill" style="width:${item.students / Math.max(total,1) * 100}%"></div></div><b>${item.students}</b></div>`).join("");
  $("#report-attendance").innerHTML = attendance.map((item) => `<tr><td>${escapeHtml(item.name)}</td><td>${item.recordedDays}</td><td>${item.attendancePercentage == null ? "No data" : `${item.attendancePercentage}%`}</td></tr>`).join("");
  $("#report-performance").innerHTML = performance.map((item) => `<tr><td>${escapeHtml(item.name)}</td><td>${escapeHtml(item.regNo)}</td><td>${item.averageMarks == null ? "No marks" : item.averageMarks}</td><td><span class="pill">${item.grade}</span></td></tr>`).join("");
}
loadDashboard();
