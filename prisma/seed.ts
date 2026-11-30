// ZIRAH Academy — DEMO SEED DATA
// ------------------------------------------------------------------
// Everything created here is DEMO data for local development only:
//   • fixed, publicly known demo password (printed below)
//   • fictional people, courses and batches
// It refuses to run when NODE_ENV=production. Idempotent: every row is
// upserted by a unique key, so re-running never duplicates anything.
import { PrismaClient, type DivisionCode } from "@prisma/client";
import { hashPassword } from "@/lib/auth/password";
import { syncBaseData } from "@/lib/db/seed-base";

const prisma = new PrismaClient();
const DEMO_PASSWORD = "DemoPass!2026";

type DemoUser = { email: string; role: "SUPER_ADMIN" | "ACADEMIC_MANAGER" | "MENTOR" | "STUDENT"; division: DivisionCode | null; firstName: string; lastName: string };

const DEMO_USERS: DemoUser[] = [
  { email: "admin@demo.zirah", role: "SUPER_ADMIN", division: null, firstName: "Demo", lastName: "Super Admin" },
  { email: "national.manager@demo.zirah", role: "ACADEMIC_MANAGER", division: "NATIONAL", firstName: "Demo", lastName: "National Manager" },
  { email: "international.manager@demo.zirah", role: "ACADEMIC_MANAGER", division: "INTERNATIONAL", firstName: "Demo", lastName: "International Manager" },
  { email: "national.mentor1@demo.zirah", role: "MENTOR", division: "NATIONAL", firstName: "Demo", lastName: "National Mentor One" },
  { email: "national.mentor2@demo.zirah", role: "MENTOR", division: "NATIONAL", firstName: "Demo", lastName: "National Mentor Two" },
  { email: "international.mentor1@demo.zirah", role: "MENTOR", division: "INTERNATIONAL", firstName: "Demo", lastName: "International Mentor One" },
  { email: "international.mentor2@demo.zirah", role: "MENTOR", division: "INTERNATIONAL", firstName: "Demo", lastName: "International Mentor Two" },
  { email: "national.student1@demo.zirah", role: "STUDENT", division: "NATIONAL", firstName: "Demo", lastName: "National Student One" },
  { email: "national.student2@demo.zirah", role: "STUDENT", division: "NATIONAL", firstName: "Demo", lastName: "National Student Two" },
  { email: "national.student3@demo.zirah", role: "STUDENT", division: "NATIONAL", firstName: "Demo", lastName: "National Student Three" },
  { email: "international.student1@demo.zirah", role: "STUDENT", division: "INTERNATIONAL", firstName: "Demo", lastName: "International Student One" },
  { email: "international.student2@demo.zirah", role: "STUDENT", division: "INTERNATIONAL", firstName: "Demo", lastName: "International Student Two" },
  { email: "international.student3@demo.zirah", role: "STUDENT", division: "INTERNATIONAL", firstName: "Demo", lastName: "International Student Three" },
];

type DemoCourse = {
  code: string;
  slug: string;
  division: DivisionCode;
  title: string;
  shortDescription: string;
  description: string;
  level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  price: number;
  status: "PUBLISHED" | "DRAFT";
  crossDivisionEligible: boolean;
  durationWeeks: number;
  language: string;
  modules: { title: string; lessons: string[] }[];
};

const DEMO_COURSES: DemoCourse[] = [
  {
    code: "NAT-101",
    slug: "cybersecurity-foundations",
    division: "NATIONAL",
    title: "Cybersecurity Foundations",
    shortDescription: "Core security concepts, threats and safe practices for beginners (demo course).",
    description: "DEMO COURSE. An introduction to confidentiality, integrity and availability, common attack patterns and everyday defensive habits.",
    level: "BEGINNER",
    price: 0,
    status: "PUBLISHED",
    crossDivisionEligible: false,
    durationWeeks: 8,
    language: "Urdu / English",
    modules: [
      { title: "Security basics", lessons: ["What is cybersecurity?", "The CIA triad", "Threat landscape overview"] },
      { title: "Everyday defences", lessons: ["Passwords and authentication", "Safe browsing", "Device hardening"] },
    ],
  },
  {
    code: "NAT-201",
    slug: "network-defense-essentials",
    division: "NATIONAL",
    title: "Network Defense Essentials",
    shortDescription: "Network security monitoring, firewalls and incident response basics (demo course, paid).",
    description: "DEMO COURSE. Practical network defence: packet analysis, firewall policy, detection and a first incident response exercise.",
    level: "INTERMEDIATE",
    price: 45000,
    status: "PUBLISHED",
    crossDivisionEligible: false,
    durationWeeks: 12,
    language: "Urdu / English",
    modules: [
      { title: "Network traffic", lessons: ["Reading packet captures", "Protocols that matter", "Lab: capture lab setup"] },
      { title: "Detection and response", lessons: ["Firewall policy design", "Alert triage", "Tabletop incident exercise"] },
    ],
  },
  {
    code: "NAT-301",
    slug: "digital-forensics-fundamentals",
    division: "NATIONAL",
    title: "Digital Forensics Fundamentals",
    shortDescription: "Draft demo course: evidence handling and disk forensics.",
    description: "DEMO COURSE (DRAFT). Not visible to students until it passes curriculum approval.",
    level: "ADVANCED",
    price: 0,
    status: "DRAFT",
    crossDivisionEligible: false,
    durationWeeks: 10,
    language: "English",
    modules: [{ title: "Evidence handling", lessons: ["Chain of custody", "Imaging basics"] }],
  },
  {
    code: "INT-101",
    slug: "information-security-essentials",
    division: "INTERNATIONAL",
    title: "Information Security Essentials",
    shortDescription: "English-medium introduction to information security (demo course).",
    description: "DEMO COURSE. Information security principles, risk management and governance for English-speaking students.",
    level: "BEGINNER",
    price: 0,
    status: "PUBLISHED",
    crossDivisionEligible: true,
    durationWeeks: 8,
    language: "English",
    modules: [
      { title: "Principles", lessons: ["Assets, threats and risk", "Security controls", "Policy and governance"] },
      { title: "Operations", lessons: ["Access management", "Cryptography in practice", "Security awareness"] },
    ],
  },
  {
    code: "INT-201",
    slug: "ethical-hacking-penetration-testing",
    division: "INTERNATIONAL",
    title: "Ethical Hacking and Penetration Testing",
    shortDescription: "Structured penetration testing methodology and reporting (demo course, paid).",
    description: "DEMO COURSE. Reconnaissance, exploitation basics, web application testing and professional report writing.",
    level: "INTERMEDIATE",
    price: 45000,
    status: "PUBLISHED",
    crossDivisionEligible: true,
    durationWeeks: 12,
    language: "English",
    modules: [
      { title: "Methodology", lessons: ["Rules of engagement", "Reconnaissance", "Scanning and enumeration"] },
      { title: "Exploitation and reporting", lessons: ["Web application testing", "Privilege escalation basics", "Writing the report"] },
    ],
  },
];

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed DEMO data in production.");

  await syncBaseData(prisma);
  const roles = Object.fromEntries((await prisma.role.findMany()).map((r) => [r.key, r.id]));
  const divisions = Object.fromEntries((await prisma.division.findMany()).map((d) => [d.code, d]));
  const passwordHash = hashPassword(DEMO_PASSWORD);

  // ---------- Demo accounts ----------
  const users: Record<string, { id: string }> = {};
  for (const u of DEMO_USERS) {
    const row = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        email: u.email,
        passwordHash,
        firstName: u.firstName,
        lastName: u.lastName,
        roleId: roles[u.role],
        divisionId: u.division ? divisions[u.division].id : null,
        status: "ACTIVE",
        mustChangePassword: false,
      },
    });
    users[u.email] = row;
  }

  // ---------- Demo courses, modules, lessons ----------
  const now = new Date();
  const courses: Record<string, { id: string; price: number; status: string }> = {};
  for (const c of DEMO_COURSES) {
    const division = divisions[c.division];
    const managerEmail = c.division === "NATIONAL" ? "national.manager@demo.zirah" : "international.manager@demo.zirah";
    const manager = users[managerEmail];
    const course = await prisma.course.upsert({
      where: { code: c.code },
      update: {},
      create: {
        divisionId: division.id,
        code: c.code,
        slug: c.slug,
        title: c.title,
        shortDescription: c.shortDescription,
        description: c.description,
        level: c.level,
        language: c.language,
        languageRequirement: c.crossDivisionEligible ? division.languageRequirement : null,
        price: c.price,
        currency: "PKR",
        status: c.status,
        crossDivisionEligible: c.crossDivisionEligible,
        learningOutcomes: ["Explain the core concepts of the course", "Apply the techniques in a supervised lab", "Evaluate simple real-world scenarios", "Communicate findings clearly"],
        completionRequirements: { minAttendanceRatio: 0.7, minFinalGrade: 50 },
        durationWeeks: c.durationWeeks,
        createdById: manager.id,
        ...(c.status === "PUBLISHED" ? { approvedById: manager.id, approvedAt: now, publishedAt: now } : {}),
      },
    });
    // Prisma returns Decimal for money columns; the seed only needs the plain amount for payment rows.
    courses[c.code] = { id: course.id, price: Number(course.price), status: course.status };

    for (const [mi, m] of c.modules.entries()) {
      const existingModule = await prisma.courseModule.findFirst({ where: { courseId: course.id, order: mi + 1 } });
      const savedModule =
        existingModule ??
        (await prisma.courseModule.create({
          data: { courseId: course.id, title: m.title, description: `DEMO module ${mi + 1} of ${c.code}.`, order: mi + 1, createdById: manager.id },
        }));
      for (const [li, lesson] of m.lessons.entries()) {
        const existing = await prisma.lesson.findFirst({ where: { moduleId: savedModule.id, order: li + 1 } });
        if (existing) continue;
        await prisma.lesson.create({
          data: {
            moduleId: savedModule.id,
            title: lesson,
            description: `DEMO lesson for ${c.code}.`,
            type: li === 0 ? "READING" : li === 1 ? "VIDEO" : "LAB",
            durationMinutes: 20 + li * 15,
            order: li + 1,
            isPublished: c.status === "PUBLISHED",
            createdById: manager.id,
          },
        });
      }
    }
  }

  // ---------- Demo batches with mentors ----------
  const batchPlan = [
    { code: "DEMO-NAT-2027-A", division: "NATIONAL" as DivisionCode, course: "NAT-101", name: "Cybersecurity Foundations — Morning (DEMO)", mentors: ["national.mentor1@demo.zirah", "national.mentor2@demo.zirah"] },
    { code: "DEMO-INT-2027-A", division: "INTERNATIONAL" as DivisionCode, course: "INT-101", name: "Information Security Essentials — Evening (DEMO)", mentors: ["international.mentor1@demo.zirah", "international.mentor2@demo.zirah"] },
  ];
  const batches: Record<string, string> = {};
  for (const b of batchPlan) {
    const managerEmail = b.division === "NATIONAL" ? "national.manager@demo.zirah" : "international.manager@demo.zirah";
    const manager = users[managerEmail];
    const batch = await prisma.batch.upsert({
      where: { code: b.code },
      update: {},
      create: {
        divisionId: divisions[b.division].id,
        courseId: courses[b.course].id,
        name: b.name,
        code: b.code,
        capacity: 30,
        startDate: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
        endDate: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
        schedule: [
          { dayOfWeek: 1, start: "09:00", end: "11:00" },
          { dayOfWeek: 3, start: "09:00", end: "11:00" },
        ],
        status: "ACTIVE",
        createdById: manager.id,
      },
    });
    batches[b.division] = batch.id;
    for (const [i, mentorEmail] of b.mentors.entries()) {
      await prisma.batchMentor.upsert({
        where: { batchId_mentorId: { batchId: batch.id, mentorId: users[mentorEmail].id } },
        update: {},
        create: { batchId: batch.id, mentorId: users[mentorEmail].id, role: i === 0 ? "LEAD" : "ASSISTANT", assignedById: manager.id },
      });
    }
  }

  // ---------- Demo enrollments and a pending payment ----------
  const paidCourse = { NATIONAL: "NAT-201", INTERNATIONAL: "INT-201" } as const;
  for (const d of ["NATIONAL", "INTERNATIONAL"] as const) {
    const freeCourse = d === "NATIONAL" ? "NAT-101" : "INT-101";
    for (let i = 1; i <= 3; i += 1) {
      const student = users[`${d.toLowerCase()}.student${i}@demo.zirah`];
      await prisma.enrollment.upsert({
        where: { studentId_courseId: { studentId: student.id, courseId: courses[freeCourse].id } },
        update: {},
        create: {
          studentId: student.id,
          courseId: courses[freeCourse].id,
          batchId: batches[d],
          divisionId: divisions[d].id,
          type: "DIRECT",
          status: "ACTIVE",
          paymentStatus: "NOT_REQUIRED",
          progressPct: [42.5, 27, 61.25][i - 1],
          approvedById: users[`${d.toLowerCase()}.manager@demo.zirah`].id,
          approvedAt: new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000),
          enrolledAt: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
        },
      });
    }
    // Student one of each division has requested the paid course and is awaiting payment.
    const student = users[`${d.toLowerCase()}.student1@demo.zirah`];
    const pending = await prisma.enrollment.upsert({
      where: { studentId_courseId: { studentId: student.id, courseId: courses[paidCourse[d]].id } },
      update: {},
      create: {
        studentId: student.id,
        courseId: courses[paidCourse[d]].id,
        divisionId: divisions[d].id,
        type: "DIRECT",
        status: "PAYMENT_PENDING",
        paymentStatus: "PENDING",
        enrolledAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
      },
    });
    if (!(await prisma.paymentRecord.findFirst({ where: { enrollmentId: pending.id } }))) {
      await prisma.paymentRecord.create({
        data: { enrollmentId: pending.id, studentId: student.id, amount: courses[paidCourse[d]].price, currency: "PKR", provider: "NONE", status: "PENDING", notes: "DEMO: awaiting payment; no provider reference recorded." },
      });
    }
  }

  // ---------- Summary ----------
  const pad = (s: string, n: number) => s.padEnd(n);
  console.log("\n=== ZIRAH Academy — DEMO data seeded (development only) ===");
  console.log(`Demo password for every account: ${DEMO_PASSWORD}  (change it before any real use)\n`);
  console.log(`${pad("Email", 38)}${pad("Role", 18)}${pad("Division", 15)}Name`);
  for (const u of DEMO_USERS) console.log(pad(u.email, 38) + pad(u.role, 18) + pad(u.division ?? "— (all)", 15) + `${u.firstName} ${u.lastName}`);
  console.log("\nCourses:");
  for (const c of DEMO_COURSES) console.log(`  ${pad(c.code, 9)}${pad(c.division, 15)}${pad(c.status, 10)}${pad(c.price === 0 ? "free" : `PKR ${c.price}`, 10)}${c.title}${c.crossDivisionEligible ? "  [cross-division eligible]" : ""}`);
  console.log(`\nBatches: ${batchPlan.map((b) => b.code).join(", ")} (ACTIVE, 3 students each, 2 mentors)`);
  console.log("Payments: one PENDING payment per division for the paid course (never auto-approved).\n");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (err) => {
    console.error("Seed failed:", err);
    await prisma.$disconnect();
    process.exit(1);
  });
