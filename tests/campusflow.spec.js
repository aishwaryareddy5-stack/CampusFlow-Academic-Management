const { test, expect } = require("@playwright/test");

test("dashboard shows seeded campus metrics", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Welcome back, Admin" })).toBeVisible();
  await expect(page.locator("#total-students")).toHaveText("5");
  await expect(page.locator("#average-marks")).not.toHaveText("0");
});

test("admin can register a student and see it in directory", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Students/ }).click();
  await page.getByRole("button", { name: /Add student/ }).click();
  await page.locator("#student-name").fill("Playwright Test Student");
  await page.locator("#student-email").fill("playwright.student@example.com");
  await page.locator("#student-reg").fill("PW2026001");
  await page.locator("#student-dept").selectOption("Computer Science");
  await page.locator("#student-year").selectOption("2");
  await page.getByRole("button", { name: "Save student" }).click();
  await expect(
  page.locator("table tbody").getByRole("cell", {
    name: "Playwright Test Student"
  })
).toBeVisible();
});

test("student directory filters by department", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Students/ }).click();
  await page.locator("#department-filter").selectOption("Electronics");
  await expect(page.getByRole("cell", { name: /Diya Reddy/ })).toBeVisible();
  await expect(
  page.locator("table tbody").getByText("Aarav Sharma")
  ).toHaveCount(0);
});

test("attendance page displays records", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Attendance/ }).click();
  await expect(page.locator("#page-title")).toHaveText("Attendance management");
  await expect(page.locator("#attendance-body tr").first()).toBeVisible();
});

test("marks page displays seeded examination results", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Marks & Results/ }).click();
  await expect(page.getByText("Database Systems")).toBeVisible();
});

test("reports page shows performance grades", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Reports/ }).click();
  await expect(page.locator("#page-title")).toHaveText("Academic reports");
  await expect(
  page.locator("#report-performance").getByText("Aarav Sharma")
).toBeVisible();
});

test("API rejects marks above 100", async ({ request }) => {
  const studentsResponse = await request.get("/api/students");
  const students = await studentsResponse.json();
  const response = await request.post("/api/marks", {
    data: { studentId: students[0].id, subject: "Testing", exam: "Boundary test", marks: 120 }
  });
  expect(response.status()).toBe(400);
  expect((await response.json()).errors.join(" ")).toContain("between 0 and 100");
});
