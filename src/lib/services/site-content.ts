// Site editor: editable marketing copy, uploaded brand artwork and admin-added page blocks.
// Code holds the defaults, so a missing row (or a failed migration) still renders the real site.
import { z } from "zod";
import { cache } from "react";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { ApiError, badRequest, notFound, ok, parseBody } from "@/lib/api/handler";
import { requirePermission } from "@/lib/rbac/guard";
import { auditRequest, clientInfo } from "@/lib/api/request";
import { audit, sanitizeSnapshot } from "@/lib/audit/index";
import { reportError } from "@/lib/observability/logger";
import { PROMISE } from "@/content/brand";

export type ContentField = {
  id: string;
  label: string;
  group: "Home" | "About" | "Approach" | "Divisions" | "Blog" | "Courses" | "Apply" | "Footer" | "Contact";
  fallback: string;
  multiline?: boolean;
  hint?: string;
};

/** Every editable string on the public site. Ids are stable; renaming one loses its saved value. */
export const CONTENT_FIELDS: ContentField[] = [
  { id: "home.hero.eyebrow", label: "Hero eyebrow", group: "Home", fallback: "LEARN · BUILD · BELONG" },
  { id: "home.hero.title", label: "Hero headline", group: "Home", fallback: "Mastery. Originality.", hint: "Shown on one line, then the highlighted word underneath." },
  { id: "home.hero.accent", label: "Hero highlighted word", group: "Home", fallback: "Belonging." },
  { id: "home.hero.promise", label: "Hero paragraph", group: "Home", fallback: PROMISE, multiline: true },
  { id: "home.hero.primary", label: "Primary button", group: "Home", fallback: "Explore Programs" },
  { id: "home.hero.primaryHref", label: "Primary button link", group: "Home", fallback: "/courses" },
  { id: "home.hero.secondary", label: "Secondary button", group: "Home", fallback: "Join the Academy" },
  { id: "home.hero.secondaryHref", label: "Secondary button link", group: "Home", fallback: "/register" },

  { id: "home.about.title", label: "About heading", group: "About", fallback: "Build a stronger, smarter, and more open community." },
  { id: "home.about.body", label: "About paragraph", group: "About", fallback: "A learning community where people discover the field, practise it properly and help each other go further.", multiline: true },
  { id: "home.about.link", label: "About link label", group: "About", fallback: "Our Story" },

  { id: "blog.eyebrow", label: "Blog eyebrow", group: "Blog", fallback: "FIELD NOTES" },
  { id: "blog.title", label: "Blog heading", group: "Blog", fallback: "Blog" },
  { id: "blog.intro", label: "Blog introduction", group: "Blog", fallback: "Short, practical guides written by Zirah mentors — the setup steps, the code that finally worked, and the exam habits that actually earn marks.", multiline: true },

  { id: "courses.eyebrow", label: "Courses eyebrow", group: "Courses", fallback: "COURSE CATALOGUE" },
  { id: "courses.title", label: "Courses heading", group: "Courses", fallback: "Courses" },
  { id: "courses.intro", label: "Courses introduction", group: "Courses", fallback: "Programs published by Zirah Academy across its divisions. Filter by division, level or keyword to find the right starting point.", multiline: true },

  { id: "footer.tagline", label: "Footer tagline", group: "Footer", fallback: "Your starting point does not determine how far you can go.", multiline: true },
  { id: "footer.copyright", label: "Footer copyright", group: "Footer", fallback: "Zirah Academy. All rights reserved." },
  { id: "contact.email", label: "Public email", group: "Contact", fallback: "" },
  { id: "contact.phone", label: "Public phone", group: "Contact", fallback: "" },

  /* Home section copy — everything a visitor reads below the hero. */
  { id: "home.features.1.title", label: "Feature 1 title", group: "Home", fallback: "Expert-Led Programs" },
  { id: "home.features.1.text", label: "Feature 1 text", group: "Home", fallback: "Programs designed and guided by mentors who work in the field.", multiline: true },
  { id: "home.features.2.title", label: "Feature 2 title", group: "Home", fallback: "Hands-On Labs" },
  { id: "home.features.2.text", label: "Feature 2 text", group: "Home", fallback: "Practice with labs and assignments, not just theory.", multiline: true },
  { id: "home.features.3.title", label: "Feature 3 title", group: "Home", fallback: "Vibrant Community" },
  { id: "home.features.3.text", label: "Feature 3 text", group: "Home", fallback: "Learn alongside peers and mentors who want you to succeed.", multiline: true },
  { id: "home.features.4.title", label: "Feature 4 title", group: "Home", fallback: "Career Opportunities" },
  { id: "home.features.4.text", label: "Feature 4 text", group: "Home", fallback: "Guidance on portfolios and professional direction for what comes next.", multiline: true },

  { id: "home.philosophy.eyebrow", label: "Philosophy eyebrow", group: "Home", fallback: "OUR PHILOSOPHY" },
  { id: "home.philosophy.title", label: "Philosophy heading", group: "Home", fallback: "How We Learn." },
  { id: "home.philosophy.intro", label: "Philosophy introduction", group: "Home", fallback: "A learning culture shaped by discovery, mastery and belonging.", multiline: true },
  { id: "home.philosophy.link", label: "Philosophy link label", group: "Home", fallback: "Our learning approach" },
  { id: "home.philosophy.1.title", label: "Philosophy card 1 title", group: "Home", fallback: "Discovery" },
  { id: "home.philosophy.1.text", label: "Philosophy card 1 text", group: "Home", fallback: "Start with curiosity. Ask better questions, challenge what is assumed and find out how things really work.", multiline: true },
  { id: "home.philosophy.2.title", label: "Philosophy card 2 title", group: "Home", fallback: "Mastery" },
  { id: "home.philosophy.2.text", label: "Philosophy card 2 text", group: "Home", fallback: "Learn by doing. Practise, reflect on the process and keep improving until the skill holds up.", multiline: true },
  { id: "home.philosophy.3.title", label: "Philosophy card 3 title", group: "Home", fallback: "Belonging" },
  { id: "home.philosophy.3.text", label: "Philosophy card 3 text", group: "Home", fallback: "Share what you learn and make room for others to grow. Nobody improves alone.", multiline: true },

  { id: "home.how.eyebrow", label: "How it works eyebrow", group: "Home", fallback: "How it works" },
  { id: "home.how.title", label: "How it works heading", group: "Home", fallback: "From first message to a certificate anyone can verify" },
  { id: "home.how.1.title", label: "Step 1 title", group: "Home", fallback: "Talk to admissions" },
  { id: "home.how.1.text", label: "Step 1 text", group: "Home", fallback: "A real conversation about where you are and where you want to be. No pressure, no sales script.", multiline: true },
  { id: "home.how.2.title", label: "Step 2 title", group: "Home", fallback: "Pick the right programme" },
  { id: "home.how.2.text", label: "Step 2 text", group: "Home", fallback: "Every course lists its prerequisites, schedule and outcomes, so you choose with the facts in front of you.", multiline: true },
  { id: "home.how.3.title", label: "Step 3 title", group: "Home", fallback: "Learn with a mentor" },
  { id: "home.how.3.text", label: "Step 3 text", group: "Home", fallback: "Live sessions, recorded material and open hours. Your mentor reviews your work and tells you what to fix.", multiline: true },
  { id: "home.how.4.title", label: "Step 4 title", group: "Home", fallback: "Graduate with proof" },
  { id: "home.how.4.text", label: "Step 4 text", group: "Home", fallback: "Assessments are graded against rubrics, and your certificate carries a public verification code.", multiline: true },

  { id: "home.community.eyebrow", label: "Community eyebrow", group: "Home", fallback: "JOIN THE ZIRAH COMMUNITY" },
  { id: "home.community.title1", label: "Community title, first line", group: "Home", fallback: "Learn. Collaborate." },
  { id: "home.community.title2", label: "Community title, accent line", group: "Home", fallback: "Grow Together." },
  { id: "home.community.intro", label: "Community introduction", group: "Home", fallback: "Sessions are shared, not solitary: you ask, practise and improve alongside mentors and peers.", multiline: true },
  { id: "home.community.habit1", label: "Community chip 1", group: "Home", fallback: "Share knowledge" },
  { id: "home.community.habit2", label: "Community chip 2", group: "Home", fallback: "Collaborate" },
  { id: "home.community.habit3", label: "Community chip 3", group: "Home", fallback: "Grow together" },
  { id: "home.community.cta", label: "Community button", group: "Home", fallback: "Join Our Community" },
  { id: "home.community.link", label: "Community link label", group: "Home", fallback: "How sessions run" },
  { id: "home.community.perk1", label: "Community perk 1", group: "Home", fallback: "Mentor-led sessions" },
  { id: "home.community.perk2", label: "Community perk 2", group: "Home", fallback: "Questions and feedback" },
  { id: "home.community.perk3", label: "Community perk 3", group: "Home", fallback: "Peers in your batch" },

  { id: "home.cta.tagline", label: "Closing tagline", group: "Home", fallback: "YOUR STARTING POINT DOES NOT DETERMINE HOW FAR YOU CAN GO" },
  { id: "home.cta.title", label: "Closing heading", group: "Home", fallback: PROMISE, multiline: true },
  { id: "home.cta.intro", label: "Closing paragraph", group: "Home", fallback: "Choose a program, join a batch and start learning with people who want you to succeed.", multiline: true },
  { id: "home.cta.primary", label: "Closing primary button", group: "Home", fallback: "Join the Academy" },
  { id: "home.cta.secondary", label: "Closing secondary link", group: "Home", fallback: "Explore programs" },

  { id: "home.faq.eyebrow", label: "FAQ eyebrow", group: "Home", fallback: "Answers" },
  { id: "home.faq.title", label: "FAQ heading", group: "Home", fallback: "Questions people ask before joining" },
  { id: "home.faq.footer", label: "FAQ footer link", group: "Home", fallback: "Still have a question? Talk to admissions" },
  { id: "home.faq.1.q", label: "FAQ 1 question", group: "Home", fallback: "Do I need a technical background to start?" },
  { id: "home.faq.1.a", label: "FAQ 1 answer", group: "Home", fallback: "No. Programmes start with the fundamentals and build up. What matters is consistent practice — every course shows its prerequisites before you enrol.", multiline: true },
  { id: "home.faq.2.q", label: "FAQ 2 question", group: "Home", fallback: "Are classes online or on campus?" },
  { id: "home.faq.2.a", label: "FAQ 2 answer", group: "Home", fallback: "Both formats exist depending on the division. Each programme page lists the schedule, mentors and how sessions run.", multiline: true },
  { id: "home.faq.3.q", label: "FAQ 3 question", group: "Home", fallback: "How do I know a certificate counts?" },
  { id: "home.faq.3.a", label: "FAQ 3 answer", group: "Home", fallback: "Every certificate has a public verification code. Open Verify in the footer and paste the code to see the holder and the programme.", multiline: true },
  { id: "home.faq.4.q", label: "FAQ 4 question", group: "Home", fallback: "Can I switch division after enrolling?" },
  { id: "home.faq.4.a", label: "FAQ 4 answer", group: "Home", fallback: "Yes, through a cross-division request. The academic office reviews it and you keep your progress in the courses you already finished.", multiline: true },
  { id: "home.faq.5.q", label: "FAQ 5 question", group: "Home", fallback: "What if I miss a live session?" },
  { id: "home.faq.5.a", label: "FAQ 5 answer", group: "Home", fallback: "Recorded sessions and materials stay in your student portal, and mentors hold open hours each week for questions.", multiline: true },

  /* About page */
  { id: "about.hero.eyebrow", label: "About eyebrow", group: "About", fallback: "ABOUT ZIRAH ACADEMY" },
  { id: "about.hero.title", label: "About headline", group: "About", fallback: "Build a stronger, smarter, and more open community." },
  { id: "about.hero.intro", label: "About introduction", group: "About", fallback: "Zirah Academy is a learning community for cybersecurity. It brings structured programs, working mentors and a culture of support together, so that people from any starting point can build real skill.", multiline: true },
  { id: "about.story.eyebrow", label: "Story eyebrow", group: "About", fallback: "OUR STORY" },
  { id: "about.story.title", label: "Story heading", group: "About", fallback: "Why the Academy exists" },
  { id: "about.story.link", label: "Story link label", group: "About", fallback: "See how we teach" },
  { id: "about.story.p1", label: "Story paragraph 1", group: "About", fallback: "Cybersecurity is a broad profession: governance and risk, defence and engineering, investigation and testing. Yet many people who could do well in it never get a real way in. Guidance is scattered, practice is hard to find, and learning alone is slow.", multiline: true },
  { id: "about.story.p2", label: "Story paragraph 2", group: "About", fallback: "Zirah Academy was built to close that distance. It puts structured programs, mentors who teach what they use, and a community that helps one another into one place, so that anyone with the will to learn can become skilled, creative and independent.", multiline: true },
  { id: "about.field.eyebrow", label: "Field eyebrow", group: "About", fallback: "WHAT WE STAND FOR" },
  { id: "about.field.title", label: "Field heading", group: "About", fallback: "A whole profession, not a single stereotype" },
  { id: "about.field.intro", label: "Field introduction", group: "About", fallback: "The Academy treats cybersecurity as the broad professional field it is. Programs and mentors cover specialisms across it, so students find the work that suits them.", multiline: true },
  { id: "about.field.1.title", label: "Field card 1 title", group: "About", fallback: "Governance" },
  { id: "about.field.1.text", label: "Field card 1 text", group: "About", fallback: "Policy, compliance and the rules an organisation works by.", multiline: true },
  { id: "about.field.2.title", label: "Field card 2 title", group: "About", fallback: "Risk" },
  { id: "about.field.2.text", label: "Field card 2 text", group: "About", fallback: "Understanding what can go wrong and deciding what to do about it.", multiline: true },
  { id: "about.field.3.title", label: "Field card 3 title", group: "About", fallback: "Defense" },
  { id: "about.field.3.text", label: "Field card 3 text", group: "About", fallback: "Protecting systems, networks and the people who use them.", multiline: true },
  { id: "about.field.4.title", label: "Field card 4 title", group: "About", fallback: "Engineering" },
  { id: "about.field.4.text", label: "Field card 4 text", group: "About", fallback: "Building and changing software so that it is secure by design.", multiline: true },
  { id: "about.field.5.title", label: "Field card 5 title", group: "About", fallback: "Investigation" },
  { id: "about.field.5.text", label: "Field card 5 text", group: "About", fallback: "Examining incidents and evidence to establish what happened.", multiline: true },
  { id: "about.field.6.title", label: "Field card 6 title", group: "About", fallback: "Testing" },
  { id: "about.field.6.text", label: "Field card 6 text", group: "About", fallback: "Checking systems for weaknesses in a lawful, authorised way.", multiline: true },
  { id: "about.values.title", label: "Values heading", group: "About", fallback: "Our values" },
  { id: "about.values.1.title", label: "Value 1 title", group: "About", fallback: "Think independently" },
  { id: "about.values.1.text", label: "Value 1 text", group: "About", fallback: "Question convention and reason things through for yourself.", multiline: true },
  { id: "about.values.2.title", label: "Value 2 title", group: "About", fallback: "Earn the skill" },
  { id: "about.values.2.text", label: "Value 2 text", group: "About", fallback: "Ability comes from practice: labs, assignments and feedback.", multiline: true },
  { id: "about.values.3.title", label: "Value 3 title", group: "About", fallback: "Uplift others" },
  { id: "about.values.3.text", label: "Value 3 text", group: "About", fallback: "Progress is shared. Help comes from mentors and peers alike.", multiline: true },

  /* Approach page */
  { id: "approach.hero.eyebrow", label: "Approach eyebrow", group: "Approach", fallback: "LEARNING APPROACH" },
  { id: "approach.hero.title", label: "Approach headline", group: "Approach", fallback: "Learn by discovering. Master it by doing." },
  { id: "approach.hero.intro", label: "Approach introduction", group: "Approach", fallback: "Three ideas shape every Zirah Academy program: discovery, mastery and belonging. Here is what they mean in practice, and how programs and attendance actually run.", multiline: true },
  { id: "approach.pillar.1.lead", label: "Pillar 1 lead", group: "Approach", fallback: "Understand before you memorise." },
  { id: "approach.pillar.2.lead", label: "Pillar 2 lead", group: "Approach", fallback: "Practise until it holds up." },
  { id: "approach.pillar.3.lead", label: "Pillar 3 lead", group: "Approach", fallback: "Learn with others, not alone." },
  { id: "approach.runs.eyebrow", label: "Runs eyebrow", group: "Approach", fallback: "HOW PROGRAMS RUN" },
  { id: "approach.runs.title", label: "Runs heading", group: "Approach", fallback: "From the first session to the last milestone" },
  { id: "approach.runs.1.title", label: "Runs card 1 title", group: "Approach", fallback: "Mentor-led sessions" },
  { id: "approach.runs.1.text", label: "Runs card 1 text", group: "Approach", fallback: "Lectures and lab sessions are scheduled for each batch and run by a mentor. The timetable is in the Student Portal.", multiline: true },
  { id: "approach.runs.2.title", label: "Runs card 2 title", group: "Approach", fallback: "Hands-on labs" },
  { id: "approach.runs.2.text", label: "Runs card 2 text", group: "Approach", fallback: "Labs come with objectives and a readiness checklist. Work is submitted for review, with downloadable and, where safe, browser-based exercises.", multiline: true },
  { id: "approach.runs.3.title", label: "Runs card 3 title", group: "Approach", fallback: "Feedback" },
  { id: "approach.runs.3.text", label: "Runs card 3 text", group: "Approach", fallback: "Assignments and quizzes are graded by mentors, who add written feedback on what went well and what to improve.", multiline: true },
  { id: "approach.runs.4.title", label: "Runs card 4 title", group: "Approach", fallback: "Milestones" },
  { id: "approach.runs.4.text", label: "Runs card 4 text", group: "Approach", fallback: "Checkpoints along the course show students where they stand and let mentors see early who needs support.", multiline: true },
  { id: "approach.classroom.eyebrow", label: "Classroom eyebrow", group: "Approach", fallback: "ZIRAH CLASSROOM" },
  { id: "approach.classroom.title", label: "Classroom heading", group: "Approach", fallback: "How sessions and attendance are recorded" },
  { id: "approach.classroom.intro", label: "Classroom introduction", group: "Approach", fallback: "ZIRAH Classroom is the Academy's own session and attendance system. It exists so that attendance reflects real, verified presence.", multiline: true },
  { id: "approach.classroom.alertTitle", label: "Classroom note title", group: "Approach", fallback: "About live video" },
  { id: "approach.classroom.alertBody", label: "Classroom note text", group: "Approach", fallback: "Live audio and video are not built into the Classroom. When a session uses an external meeting service, the mentor shares the joining link with the batch in the Student Portal.", multiline: true },
  { id: "approach.classroom.1.title", label: "Classroom item 1 title", group: "Approach", fallback: "Scheduled sessions" },
  { id: "approach.classroom.2.title", label: "Classroom item 2 title", group: "Approach", fallback: "Tracked presence" },
  { id: "approach.classroom.3.title", label: "Classroom item 3 title", group: "Approach", fallback: "Attendance is calculated" },
  { id: "approach.classroom.4.title", label: "Classroom item 4 title", group: "Approach", fallback: "A clear policy" },
  { id: "approach.classroom.5.title", label: "Classroom item 5 title", group: "Approach", fallback: "Corrections are logged" },
  { id: "approach.classroom.6.title", label: "Classroom item 6 title", group: "Approach", fallback: "Support, not punishment" },

  /* Divisions page */
  { id: "divisions.hero.eyebrow", label: "Divisions eyebrow", group: "Divisions", fallback: "DIVISIONS" },
  { id: "divisions.hero.title", label: "Divisions headline", group: "Divisions", fallback: "Two divisions, one Academy" },
  { id: "divisions.hero.intro", label: "Divisions introduction", group: "Divisions", fallback: "Zirah Academy runs a National Division and an International Division. Each has its own courses, batches and language requirements, and both are part of the same community.", multiline: true },
  { id: "divisions.cross.eyebrow", label: "Cross-division eyebrow", group: "Divisions", fallback: "LEARNING OPPORTUNITIES" },
  { id: "divisions.cross.title", label: "Cross-division heading", group: "Divisions", fallback: "How cross-division enrollment works" },
  { id: "divisions.cross.intro", label: "Cross-division introduction", group: "Divisions", fallback: "A student may request a course run by the other division. The request is checked against the course's language requirement and approved by academic staff before enrollment.", multiline: true },
  { id: "divisions.step.1.title", label: "Cross step 1 title", group: "Divisions", fallback: "Find an eligible course" },
  { id: "divisions.step.1.text", label: "Cross step 1 text", group: "Divisions", fallback: "Only courses marked as open to both divisions accept cross-division requests. The catalogue shows which courses are open.", multiline: true },
  { id: "divisions.step.2.title", label: "Cross step 2 title", group: "Divisions", fallback: "Meet the language requirement" },
  { id: "divisions.step.2.text", label: "Cross step 2 text", group: "Divisions", fallback: "The course's division states the language it requires. The student submits evidence that the requirement is met with the request.", multiline: true },
  { id: "divisions.step.3.title", label: "Cross step 3 title", group: "Divisions", fallback: "Receive approval" },
  { id: "divisions.step.3.text", label: "Cross step 3 text", group: "Divisions", fallback: "A mentor or authorised academic staff member of the course's division reviews the request. Approval is a decision made by a person.", multiline: true },
  { id: "divisions.step.4.title", label: "Cross step 4 title", group: "Divisions", fallback: "Enroll" },
  { id: "divisions.step.4.text", label: "Cross step 4 text", group: "Divisions", fallback: "Once approved, the student is enrolled in the course as a cross-division student and follows it like any other.", multiline: true },
  { id: "divisions.rules.title", label: "Rules card heading", group: "Divisions", fallback: "What stays the same" },
  { id: "divisions.rules.1", label: "Rule 1", group: "Divisions", fallback: "A National student may apply to an International course only when the language requirement is met and approval is given.", multiline: true },
  { id: "divisions.rules.2", label: "Rule 2", group: "Divisions", fallback: "Mentors teach in their own division by default. Teaching across divisions needs authorisation.", multiline: true },
  { id: "divisions.rules.3", label: "Rule 3", group: "Divisions", fallback: "Each division keeps its own courses, batches and mentors, under one administration.", multiline: true },
  { id: "divisions.eligibility.title", label: "Eligibility heading", group: "Divisions", fallback: "Eligibility is checked, never assumed" },
  { id: "divisions.eligibility.body", label: "Eligibility text", group: "Divisions", fallback: "Meeting the language requirement is necessary but not sufficient: approval by the course's division completes the request. A student is not enrolled until both are in place.", multiline: true },
  { id: "divisions.cta.primary", label: "Divisions primary button", group: "Divisions", fallback: "Explore all courses" },
  { id: "divisions.cta.secondary", label: "Divisions secondary link", group: "Divisions", fallback: "Ask about a division" },

  /* Contact page */
  { id: "contact.hero.eyebrow", label: "Contact eyebrow", group: "Contact", fallback: "CONTACT" },
  { id: "contact.hero.title", label: "Contact headline", group: "Contact", fallback: "How can we help?" },
  { id: "contact.hero.intro", label: "Contact introduction", group: "Contact", fallback: "Questions about a program, a division or enrollment are welcome. Send a message and the team replies by email.", multiline: true },
  { id: "contact.form.title", label: "Form heading", group: "Contact", fallback: "Send an inquiry" },
  { id: "contact.form.note", label: "Form note", group: "Contact", fallback: "Fields marked with * are required." },
  { id: "contact.next.title", label: "Next steps heading", group: "Contact", fallback: "What happens next" },
  { id: "contact.next.1.title", label: "Next step 1 title", group: "Contact", fallback: "Your message is saved" },
  { id: "contact.next.1.text", label: "Next step 1 text", group: "Contact", fallback: "The inquiry goes into the Academy's inquiry inbox, where staff can see it and track its status.", multiline: true },
  { id: "contact.next.2.title", label: "Next step 2 title", group: "Contact", fallback: "A person replies by email" },
  { id: "contact.next.2.text", label: "Next step 2 text", group: "Contact", fallback: "A staff member answers to the email address you gave. Email is how the Academy stays in touch about inquiries.", multiline: true },
  { id: "contact.next.3.title", label: "Next step 3 title", group: "Contact", fallback: "For anything urgent" },
  { id: "contact.next.3.text", label: "Next step 3 text", group: "Contact", fallback: "If you are already a student, contact your mentor through the Student Portal instead.", multiline: true },
  { id: "contact.footnote", label: "Form footnote", group: "Contact", fallback: "This form is for general inquiries. It does not create an account or enroll you in a course.", multiline: true },

  /* Apply page */
  { id: "apply.hero.eyebrow", label: "Apply eyebrow", group: "Apply", fallback: "Admissions · 2026 cohorts" },
  { id: "apply.hero.title", label: "Apply headline", group: "Apply", fallback: "Start today. Finish on your own time." },
  { id: "apply.hero.intro", label: "Apply introduction", group: "Apply", fallback: "Four steps, about four minutes. Your progress saves after every step, and the link we email you reopens the application on any device.", multiline: true },
  { id: "apply.promise.1.title", label: "Promise 1 title", group: "Apply", fallback: "Four short steps" },
  { id: "apply.promise.1.text", label: "Promise 1 text", group: "Apply", fallback: "About you, your course, your background, then review. Nothing repeats.", multiline: true },
  { id: "apply.promise.2.title", label: "Promise 2 title", group: "Apply", fallback: "Saved as you go" },
  { id: "apply.promise.2.text", label: "Promise 2 text", group: "Apply", fallback: "Close the tab, switch device, come back. Your draft waits for you.", multiline: true },
  { id: "apply.promise.3.title", label: "Promise 3 title", group: "Apply", fallback: "Three working days" },
  { id: "apply.promise.3.text", label: "Promise 3 text", group: "Apply", fallback: "Every application is read by a mentor team, not a form filter.", multiline: true },
];

export type SiteContent = Record<string, string>;

export const CONTENT_DEFAULTS: SiteContent = Object.fromEntries(CONTENT_FIELDS.map((f) => [f.id, f.fallback]));

/** Defaults merged with whatever the admin has saved. Never throws. */
export const getSiteContent = cache(async (): Promise<SiteContent> => {
  try {
    const rows = await prisma.siteContent.findMany({ select: { key: true, value: true } });
    const saved: SiteContent = {};
    for (const row of rows) {
      if (row.key in CONTENT_DEFAULTS) saved[row.key] = row.value;
    }
    return { ...CONTENT_DEFAULTS, ...saved };
  } catch (err) {
    reportError("siteContent.read", err);
    return { ...CONTENT_DEFAULTS };
  }
});

/* ── Drafts: in-place edits stay private until an admin publishes ──────────── */

export type DraftMap = Record<string, string>;

/** Pending edits sitting on top of the published copy. Never throws. */
export async function getDraftMap(): Promise<DraftMap> {
  try {
    const rows = await prisma.siteDraft.findMany({ select: { key: true, value: true } });
    const draft: DraftMap = {};
    for (const row of rows) {
      if (row.key in CONTENT_DEFAULTS) draft[row.key] = row.value;
    }
    return draft;
  } catch (err) {
    reportError("siteContent.drafts", err);
    return {};
  }
}

/** What the preview renders: defaults, then published rows, then unpublished drafts. */
export async function getPreviewContent(): Promise<{ copy: SiteContent; draft: DraftMap }> {
  const [copy, draft] = await Promise.all([getSiteContent(), getDraftMap()]);
  return { copy: { ...copy, ...draft }, draft };
}

/**
 * Saves edits as drafts. `saved` is the published value for the key, so the editor can
 * tell an edit apart from a value that was changed back to what visitors already see.
 */
export async function saveDrafts(values: DraftMap, actorId: string, saved: SiteContent): Promise<{ draft: DraftMap; removed: number }> {
  const entries = Object.entries(values).filter(([key]) => key in CONTENT_DEFAULTS);
  let removed = 0;
  for (const [key, value] of entries) {
    if (value === saved[key]) {
      // Editing a string back to its published value clears the pending change.
      const result = await prisma.siteDraft.deleteMany({ where: { key } });
      removed += result.count;
      continue;
    }
    await prisma.siteDraft.upsert({
      where: { key },
      create: { key, value, updatedById: actorId },
      update: { value, updatedById: actorId },
    });
  }
  return { draft: await getDraftMap(), removed };
}

/** Drops pending edits, all of them or just the listed keys. */
export async function discardDrafts(keys?: string[]): Promise<number> {
  const where = keys && keys.length > 0 ? { key: { in: keys.filter((key) => key in CONTENT_DEFAULTS) } } : {};
  const result = await prisma.siteDraft.deleteMany({ where });
  return result.count;
}

const MAX_REVISIONS = 20;

async function captureRevision(actorId: string, label: string) {
  const rows = await prisma.siteContent.findMany({ select: { key: true, value: true } });
  const snapshot: SiteContent = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  const revision = await prisma.siteRevision.create({ data: { label: label.slice(0, 120), snapshot, createdById: actorId } });
  const stale = await prisma.siteRevision.findMany({ orderBy: { createdAt: "desc" }, skip: MAX_REVISIONS, select: { id: true } });
  if (stale.length > 0) await prisma.siteRevision.deleteMany({ where: { id: { in: stale.map((row) => row.id) } } });
  return revision;
}

/** Copies every pending draft into the live copy, then records a restorable revision. */
export async function publishDrafts(actorId: string, label?: string): Promise<{ published: number; revisionId: string | null }> {
  const drafts = await prisma.siteDraft.findMany({ select: { key: true, value: true } });
  for (const row of drafts) {
    await prisma.siteContent.upsert({
      where: { key: row.key },
      create: { key: row.key, value: row.value, updatedById: actorId },
      update: { value: row.value, updatedById: actorId },
    });
  }
  await prisma.siteDraft.deleteMany({});
  const revision = drafts.length > 0 ? await captureRevision(actorId, label ?? `Published ${drafts.length} change${drafts.length === 1 ? "" : "s"}`) : null;
  return { published: drafts.length, revisionId: revision?.id ?? null };
}

export type RevisionRow = { id: string; label: string | null; createdAt: string; keys: number };

export async function listRevisions(): Promise<RevisionRow[]> {
  try {
    const rows = await prisma.siteRevision.findMany({ orderBy: { createdAt: "desc" }, take: MAX_REVISIONS, select: { id: true, label: true, createdAt: true, snapshot: true } });
    return rows.map((row) => ({
      id: row.id,
      label: row.label,
      createdAt: row.createdAt.toISOString(),
      keys: row.snapshot && typeof row.snapshot === "object" ? Object.keys(row.snapshot as Record<string, unknown>).length : 0,
    }));
  } catch (err) {
    reportError("siteContent.revisions", err);
    return [];
  }
}

/** Puts a snapshot back on the live site. The state being replaced is kept as a revision itself. */
export async function restoreRevision(id: string, actorId: string): Promise<{ restored: number }> {
  const revision = await prisma.siteRevision.findUnique({ where: { id } });
  if (!revision) throw notFound("That revision no longer exists.");
  const snapshot = (revision.snapshot ?? {}) as SiteContent;
  const editable = Object.entries(snapshot).filter(([key]) => key in CONTENT_DEFAULTS || key.startsWith("section."));

  await captureRevision(actorId, "Before restore");
  for (const [key, value] of editable) {
    await prisma.siteContent.upsert({
      where: { key },
      create: { key, value: String(value), updatedById: actorId },
      update: { value: String(value), updatedById: actorId },
    });
  }
  // Keys added since that snapshot go back to their code default.
  const keep = new Set(editable.map(([key]) => key));
  const extra = await prisma.siteContent.findMany({ where: { OR: [{ key: { in: Object.keys(CONTENT_DEFAULTS) } }, { key: { startsWith: "section." } }] }, select: { key: true } });
  const drop = extra.map((row) => row.key).filter((key) => !keep.has(key));
  if (drop.length > 0) await prisma.siteContent.deleteMany({ where: { key: { in: drop } } });
  return { restored: editable.length };
}

/** Sections that can be hidden from the admin without touching code. */
export const SECTION_CATALOGUE: { page: string; pageLabel: string; sections: { id: string; label: string }[] }[] = [
  {
    page: "/",
    pageLabel: "Home",
    sections: [
      { id: "hero", label: "Hero" },
      { id: "features", label: "Feature strip" },
      { id: "about", label: "About ZIRAH" },
      { id: "programs", label: "Programmes" },
      { id: "stats", label: "Statistics band" },
      { id: "community", label: "Community band" },
      { id: "philosophy", label: "Philosophy" },
      { id: "voices", label: "Testimonials" },
      { id: "how", label: "How it works" },
      { id: "faq", label: "FAQ" },
      { id: "cta", label: "Closing call to action" },
    ],
  },
  {
    page: "/blog",
    pageLabel: "Blog",
    sections: [{ id: "featured", label: "Latest article hero" }],
  },
  {
    page: "/about",
    pageLabel: "About",
    sections: [
      { id: "story", label: "Our story" },
      { id: "field", label: "What we stand for" },
      { id: "values", label: "Our values" },
      { id: "cta", label: "Closing call to action" },
    ],
  },
  {
    page: "/approach",
    pageLabel: "Approach",
    sections: [
      { id: "pillars", label: "Three ideas" },
      { id: "runs", label: "How programs run" },
      { id: "classroom", label: "ZIRAH Classroom" },
    ],
  },
  {
    page: "/divisions",
    pageLabel: "Divisions",
    sections: [{ id: "cross", label: "Cross-division enrollment" }],
  },
  {
    page: "/contact",
    pageLabel: "Contact",
    sections: [
      { id: "form", label: "Inquiry form" },
      { id: "next", label: "What happens next" },
    ],
  },
];

export const sectionKey = (page: string, section: string) => `section.${page}.${section}`;

/** Keys of hidden sections; anything not listed is visible. */
export async function getHiddenSections(): Promise<Set<string>> {
  try {
    const rows = await prisma.siteContent.findMany({ where: { key: { startsWith: "section." } }, select: { key: true, value: true } });
    return new Set(rows.filter((row) => row.value === "off").map((row) => row.key));
  } catch (err) {
    reportError("siteContent.sections", err);
    return new Set<string>();
  }
}

export function isSectionVisible(hidden: Set<string>, page: string, section: string): boolean {
  return !hidden.has(sectionKey(page, section));
}

export async function setSectionVisible(page: string, section: string, visible: boolean, actorId: string) {
  const key = sectionKey(page, section);
  await prisma.siteContent.upsert({
    where: { key },
    create: { key, value: visible ? "on" : "off", updatedById: actorId },
    update: { value: visible ? "on" : "off", updatedById: actorId },
  });
}

/* ── Page blocks: extra content an admin adds without a deploy ─────────────── */

import { BLOCK_KINDS } from "@/lib/site-blocks";
export { BLOCK_KINDS, BLOCK_HINTS, type BlockKind } from "@/lib/site-blocks";

export type PageBlockRow = {
  id: string;
  page: string;
  kind: string;
  text: string;
  href: string | null;
  position: number;
  isPublished: boolean;
};

const blockSchema = z.object({
  page: z.string().trim().min(1).max(120),
  kind: z.enum(BLOCK_KINDS).default("PARAGRAPH"),
  text: z.string().trim().max(2000).default(""),
  href: z.string().trim().max(300).nullable().optional(),
  isPublished: z.boolean().default(true),
});

function toBlock(row: PageBlockRow): PageBlockRow {
  return { id: row.id, page: row.page, kind: row.kind, text: row.text, href: row.href, position: row.position, isPublished: row.isPublished };
}

export async function listBlocks(page?: string): Promise<PageBlockRow[]> {
  try {
    const rows = await prisma.pageBlock.findMany({
      where: page ? { page } : {},
      orderBy: [{ page: "asc" }, { position: "asc" }, { createdAt: "asc" }],
      take: 200,
    });
    return rows.map(toBlock);
  } catch (err) {
    reportError("siteContent.blocks", err);
    return [];
  }
}

export async function listPublishedBlocks(page: string): Promise<PageBlockRow[]> {
  return (await listBlocks(page)).filter((block) => block.isPublished);
}

/** Swaps a block with its neighbour on the same page, so admins can reorder without numbers. */
export async function moveBlock(id: string, direction: "up" | "down"): Promise<PageBlockRow[]> {
  const block = await prisma.pageBlock.findUnique({ where: { id }, select: { id: true, page: true, position: true } });
  if (!block) throw notFound("That block no longer exists.");
  const siblings = await prisma.pageBlock.findMany({
    where: { page: block.page },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true, position: true },
  });
  const index = siblings.findIndex((row) => row.id === id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= siblings.length) return listBlocks(block.page);
  const other = siblings[target];
  await prisma.$transaction([
    prisma.pageBlock.update({ where: { id: block.id }, data: { position: other.position } }),
    prisma.pageBlock.update({ where: { id: other.id }, data: { position: block.position } }),
  ]);
  return listBlocks(block.page);
}

/* ── Brand artwork ─────────────────────────────────────────────────────────── */

export const ASSET_SLOTS = ["logo-header", "logo-footer", "favicon", "og-image"] as const;
const ASSET_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/svg+xml"]);
const MAX_ASSET = 3 * 1024 * 1024;

export async function getAsset(slot: string) {
  try {
    return await prisma.siteAsset.findUnique({ where: { slot }, select: { mimeType: true, bytes: true, updatedAt: true } });
  } catch {
    return null;
  }
}

/** Versioned URL for an uploaded brand file, or null to keep the built-in mark. */
export async function assetUrl(slot: string): Promise<string | null> {
  const asset = await getAsset(slot);
  return asset ? `/api/site-assets/${slot}?v=${asset.updatedAt.getTime()}` : null;
}

function parseAssetDataUrl(value: string) {
  const match = /^data:([a-z/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(value.trim());
  if (!match) throw badRequest("Upload a PNG, SVG, JPEG or WebP file.");
  const mimeType = match[1].toLowerCase();
  if (!ASSET_TYPES.has(mimeType)) throw badRequest("Upload a PNG, SVG, JPEG or WebP file.");
  const bytes = Uint8Array.from(Buffer.from(match[2], "base64"));
  if (bytes.length === 0) throw badRequest("That file is empty.");
  if (bytes.length > MAX_ASSET) throw badRequest("Brand files are limited to 3 MB.");
  return { mimeType, bytes };
}

/* ── Dispatch ─────────────────────────────────────────────────────────────── */

const saveSchema = z.object({ values: z.record(z.string(), z.string().max(4000)) });

function migrationHint(err: unknown): never {
  reportError("siteContent.write", err);
  throw new ApiError(503, "migration_pending", "The site editor needs the latest database migration.");
}

export async function contentDispatch(method: string, req: NextRequest, path: string[]): Promise<Response> {
  const [head, second] = path;

  if (method === "PUT" && !head) {
    const { user } = await requirePermission("settings.manage");
    const { values } = await parseBody(req, saveSchema);
    const rows = Object.entries(values).filter(([key]) => key in CONTENT_DEFAULTS);
    for (const [key, value] of rows) {
      await prisma.siteContent
        .upsert({
          where: { key },
          create: { key, value, updatedById: user.id },
          update: { value, updatedById: user.id },
        })
        .catch(migrationHint);
    }
    await audit(prisma, {
      actor: user,
      action: "sitecontent.updated",
      entityType: "site_content",
      entityId: rows.map(([key]) => key).join(",").slice(0, 200) || "-",
      after: sanitizeSnapshot(Object.fromEntries(rows)),
      request: auditRequest(clientInfo(req)),
    }).catch(() => undefined);
    return ok(await getSiteContent());
  }

  if (head === "sections" && (method === "POST" || method === "PUT")) {
    const { user } = await requirePermission("settings.manage");
    const input = await parseBody(
      req,
      z.object({ page: z.string().min(1).max(120), section: z.string().min(1).max(80), visible: z.boolean() })
    );
    await setSectionVisible(input.page, input.section, input.visible, user.id).catch(migrationHint);
    return ok({ page: input.page, section: input.section, visible: input.visible });
  }

  if (head === "blocks") {
    if (method === "GET") {
      await requirePermission("settings.manage");
      return ok(await listBlocks());
    }
    if (method === "POST" && !second) {
      const { user } = await requirePermission("settings.manage");
      const input = await parseBody(req, blockSchema);
      const last = await prisma.pageBlock.findFirst({ where: { page: input.page }, orderBy: { position: "desc" }, select: { position: true } });
      const created = await prisma.pageBlock
        .create({
          data: { page: input.page, kind: input.kind, text: input.text, href: input.href || null, isPublished: input.isPublished, position: (last?.position ?? 0) + 10 },
        })
        .catch(migrationHint);
      await audit(prisma, {
        actor: user,
        action: "pageblock.created",
        entityType: "page_block",
        entityId: created.id,
        after: sanitizeSnapshot({ page: created.page, kind: created.kind }),
        request: auditRequest(clientInfo(req)),
      }).catch(() => undefined);
      return ok(toBlock(created), 201);
    }
    if (method === "POST" && second && path[2] === "move") {
      await requirePermission("settings.manage");
      const input = await parseBody(req, z.object({ direction: z.enum(["up", "down"]) }));
      return ok({ items: await moveBlock(second, input.direction).catch(migrationHint) });
    }
    if ((method === "PATCH" || method === "PUT") && second) {
      await requirePermission("settings.manage");
      const input = await parseBody(
        req,
        z.object({
          kind: z.enum(BLOCK_KINDS).optional(),
          text: z.string().trim().max(2000).optional(),
          href: z.string().trim().max(300).nullable().optional(),
          isPublished: z.boolean().optional(),
          position: z.coerce.number().int().min(0).max(9999).optional(),
        })
      );
      const updated = await prisma.pageBlock
        .update({ where: { id: second }, data: { ...input, ...(input.href !== undefined ? { href: input.href || null } : {}) } })
        .catch(migrationHint);
      return ok(toBlock(updated));
    }
    if (method === "DELETE" && second) {
      await requirePermission("settings.manage");
      await prisma.pageBlock.delete({ where: { id: second } }).catch(migrationHint);
      return ok({ id: second, deleted: true });
    }
    throw badRequest("Unsupported block request.");
  }

  if (head === "assets" && method === "GET" && !second) {
    await requirePermission("settings.manage");
    const rows = await prisma.siteAsset.findMany({ select: { slot: true, mimeType: true, updatedAt: true } }).catch(() => []);
    return ok({ slots: rows.map((row) => ({ slot: row.slot, mimeType: row.mimeType, updatedAt: row.updatedAt.toISOString() })) });
  }

  if (head === "assets" && second) {
    const slot = second;
    if (!(ASSET_SLOTS as readonly string[]).includes(slot)) throw notFound("Unknown brand slot.");
    if (method === "POST" || method === "PUT") {
      const { user } = await requirePermission("settings.manage");
      const input = await parseBody(req, z.object({ dataUrl: z.string().min(32).max(6_000_000) }));
      const { mimeType, bytes } = parseAssetDataUrl(input.dataUrl);
      const saved = await prisma.siteAsset
        .upsert({
          where: { slot },
          create: { slot, mimeType, bytes, updatedById: user.id },
          update: { mimeType, bytes, updatedById: user.id },
        })
        .catch(migrationHint);
      return ok({ slot, updatedAt: saved.updatedAt.toISOString() });
    }
    if (method === "DELETE") {
      await requirePermission("settings.manage");
      await prisma.siteAsset.deleteMany({ where: { slot } }).catch(migrationHint);
      return ok({ slot, deleted: true });
    }
  }

  if (head === "drafts") {
    const { user } = await requirePermission("settings.manage");
    if (method === "GET") {
      const [draft, saved] = await Promise.all([getDraftMap(), getSiteContent()]);
      return ok({ draft, saved });
    }
    if (method === "PUT" || method === "POST") {
      const { values } = await parseBody(req, saveSchema);
      const saved = await getSiteContent();
      const result = await saveDrafts(values, user.id, saved).catch(migrationHint);
      return ok(result);
    }
    if (method === "DELETE") {
      const input = await parseBody(req, z.object({ keys: z.array(z.string().max(120)).max(200).optional() }));
      const removed = await discardDrafts(input.keys).catch(migrationHint);
      return ok({ removed, draft: await getDraftMap() });
    }
    throw badRequest("Unsupported draft request.");
  }

  if (head === "publish" && method === "POST") {
    const { user } = await requirePermission("settings.manage");
    const input = await parseBody(req, z.object({ label: z.string().trim().max(120).optional() }));
    const result = await publishDrafts(user.id, input.label).catch(migrationHint);
    await audit(prisma, {
      actor: user,
      action: "sitecontent.published",
      entityType: "site_content",
      entityId: result.revisionId ?? "-",
      after: sanitizeSnapshot({ published: result.published }),
      request: auditRequest(clientInfo(req)),
    }).catch(() => undefined);
    return ok(result);
  }

  if (head === "revisions") {
    const { user } = await requirePermission("settings.manage");
    if (method === "GET" && !second) return ok({ items: await listRevisions() });
    if (method === "POST" && second && path[2] === "restore") {
      const result = await restoreRevision(second, user.id).catch(migrationHint);
      await audit(prisma, {
        actor: user,
        action: "sitecontent.restored",
        entityType: "site_content",
        entityId: second,
        after: sanitizeSnapshot(result),
        request: auditRequest(clientInfo(req)),
      }).catch(() => undefined);
      return ok(result);
    }
    throw badRequest("Unsupported revision request.");
  }

  throw badRequest("Unsupported site editor request.");
}
