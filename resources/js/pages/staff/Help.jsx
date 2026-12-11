import React from "react";
import HelpCenterShell from "../../components/help/HelpCenterShell";
import { buildKeepsModule } from "../../data/help/sharedKeepsModule";
import { buildAcademicModules } from "../../data/help/sharedAcademicModules";

const academic = buildAcademicModules("staff");

const STAFF_QUICK_FACTS = [
    {
        icon: "bi-person-workspace",
        label: "Access Scope",
        value: "Daily Academic & Registrar Ops",
    },
    {
        icon: "bi-mortarboard-fill",
        label: "Core Workflows",
        value: "Students, COR, Keeps & Requests",
    },
    {
        icon: "bi-file-earmark-bar-graph-fill",
        label: "Reports Access",
        value: "6 Operational Reports (PDF + CSV)",
    },
    {
        icon: "bi-arrow-counterclockwise",
        label: "Recycle Bin",
        value: "6 Categories (Restore Only)",
    },
];

const STAFF_MODULES = [
    {
        id: "dashboard",
        title: "Staff Operational Dashboard",
        shortTitle: "Dashboard",
        icon: "bi-speedometer2",
        route: "/staff/dashboard",
        accessBadge: "ACADEMIC & OPERATIONAL OVERVIEW",
        tagline:
            "Track live enrollment counts, section slots, pending queues, and your recent activity in Philippine Standard Time (Asia/Manila).",
        overview:
            "The Staff Dashboard gives you an immediate operational snapshot of current enrollment progress, pending applications, document request backlogs, section slot utilization, and requirement compliance so you can prioritize daily registrar tasks.",
        permissions: {
            allowed: [
                "View Academic KPI cards (Total Students, Officially Enrolled G11/G12, Pending/On Hold Applications, Document Requests, Section Capacity, Requirements Compliance, and Demographics).",
                "Inspect Shared Charts (Enrolled per Strand, Status Breakdown, and Section Utilization).",
                "Monitor Actionable Queues: oldest-first Pending Students (top 5), oldest-first Pending Document Requests (top 5), and Critical Sections at 85%+ capacity.",
                "Review your own 6 most recent Activity Log entries.",
                "Filter by School Year, Term, Grade Level, Strand, and Custom Date Range (up to 366 days), plus manual Force Refresh.",
            ],
            restricted: [
                "Management Analytics (Intake Trend, User Audit, Staff Productivity) and System Governance are restricted to Head Registrars and Administrators.",
                "Enrollment Schedule dates are read-only in the header badge; contact your Head Registrar to open, extend, or close enrollment.",
                "If an Administrator activates Maintenance Mode, Staff sessions are automatically signed out and redirected to /maintenance.",
            ],
        },
        sections: [
            {
                title: "Using Filters, Queues & Refresh Controls",
                icon: "bi-sliders",
                badge: "90-SEC CACHE",
                steps: [
                    {
                        title: "Filter by Academic Scope",
                        detail: "Use the filter bar to switch School Year, Term (All / 1st / 2nd / 3rd), Grade Level (All / 11 / 12), or Strand. Click RESET FILTERS anytime to restore the active School Year defaults.",
                    },
                    {
                        title: "Prioritize Actionable Queues",
                        detail: "Pending Students and Pending Requests are sorted oldest-first with days waiting/pending badges so you can attend to the longest-waiting learners first. Critical Sections highlight classes at 85% or higher utilization.",
                    },
                    {
                        title: "Refresh Live Counts",
                        detail: "Dashboard metrics cache for 90 seconds and auto-invalidate when new Students, Document Requests, or Activity Logs are created. Click Refresh to pull immediate live data.",
                    },
                ],
            },
        ],
        faqs: [
            {
                q: "Why was I suddenly logged out and sent to the Maintenance page?",
                a: "When an Administrator enables Maintenance Mode, all active Staff and Head sessions are immediately revoked for system safety. Wait until maintenance completes and log in again.",
            },
        ],
    },

    academic.students,
    buildKeepsModule("staff"),
    academic.requests,
    academic.strands,
    academic.sections,
    academic.subjects,

    {
        id: "reports",
        title: "Operational Reports Hub",
        shortTitle: "Reports",
        icon: "bi-file-earmark-bar-graph-fill",
        route: "/staff/reports",
        accessBadge: "6 OPERATIONAL REPORTS ONLY",
        tagline:
            "Generate 6 official printable PDFs and Excel-safe CSV reports for daily registrar operations.",
        overview:
            "Registrar Staff have access to the 6 academic and operational reports needed for enrollment tracking, masterlists, slot monitoring, requirement deficiency follow-ups, document issuance logs, and curriculum checklists.",
        permissions: {
            allowed: [
                "Generate Reports #1 through #6 in both formal PDF (15-minute temporary signed link with Report ID) and formula-sanitized UTF-8 CSV.",
                "Enter an optional Registrar / Signatory Name printed on the formal PDF footer.",
            ],
            restricted: [
                "Executive and governance reports—#7 (Enrollment Trend), #8 (User Accounts), #9 (Staff Activity), and #10 (System Health)—are restricted to Head Registrars and Administrators (HTTP 403).",
                "Empty filter results return HTTP 422 so blank reports are not generated or logged.",
            ],
        },
        sections: [
            {
                title: "Staff Report Catalog (6 Operational Reports)",
                icon: "bi-journal-check",
                badge: "PDF + CSV",
                table: {
                    headers: ["#", "Report Title", "Key Filters & Output"],
                    rows: [
                        [
                            "1",
                            "Student Statistical Summary",
                            "School Year, Report Type (Overview or specific status), Term, Grade, Strand — A4 Portrait PDF + CSV",
                        ],
                        [
                            "2",
                            "School-Wide Masterlist",
                            "School Year, Grouped or Flat DepEd LIS-ready layout — Legal Landscape PDF + 39-Col CSV",
                        ],
                        [
                            "3",
                            "Section Capacity & Slots",
                            "Grade Level, Strand, Slot Status (All / Full / Near Full / Open) — A4 Portrait PDF + CSV",
                        ],
                        [
                            "4",
                            "Incomplete Requirements Audit",
                            "School Year, Digital / Hard Copy / Both check mode, missing doc filter + guardian contacts — A4 Landscape PDF + CSV",
                        ],
                        [
                            "5",
                            "Document Requests & Issuance",
                            "Date Range, Pending/Released status, Document Type, Processing Staff — A4 Landscape PDF + CSV",
                        ],
                        [
                            "6",
                            "Curriculum & Subject Checklist",
                            "Strand (All / Core / Specific), Grade Level, Term — A4 Portrait PDF + CSV",
                        ],
                    ],
                },
            },
        ],
        faqs: [
            {
                q: "Why do I only see 6 reports in my Reports Hub?",
                a: "SmartEnroll enforces role-based access control: Staff accounts access operational and academic reports (#1–#6), while Management and Governance reports (#7–#10) are restricted to Head Registrars and Administrators.",
            },
        ],
    },
    {
        id: "activity-logs",
        title: "Personal Activity Logs",
        shortTitle: "Activity Logs",
        icon: "bi-file-earmark-text-fill",
        route: "/staff/activity-logs",
        accessBadge: "READ-ONLY (OWN LOGS ONLY)",
        tagline:
            "Review your personal history of logins, student updates, document releases, imports, and report exports.",
        overview:
            "Accessible from your Profile Dropdown, Activity Logs lets you audit every action performed under your Staff account.",
        permissions: {
            allowed: [
                "View all activity logs recorded by your own account.",
                "Search your history by Action, Description, or IP Address and filter by Action type.",
            ],
            restricted: [
                "You cannot view activity logs of other Staff, Head, or Admin users.",
                "Exporting CSV logs and deleting Activity Logs are strictly Administrator-only actions.",
            ],
        },
        sections: [
            {
                title: "Tracking Your Daily Work",
                icon: "bi-clock-history",
                bullets: [
                    {
                        label: "Tracked Events",
                        text: "Automatically logs login, logout, create, update, delete, bulk_delete, restore, export_pdf, export_csv, export_zip, and import_csv actions with timestamps and IP addresses.",
                    },
                    {
                        label: "Quick Filtering",
                        text: "Use the Action dropdown (e.g., export_pdf or update) together with a student's name or LRN in the search box to confirm whether you already processed or printed a record.",
                    },
                ],
            },
        ],
    },
    {
        id: "recycle-bin",
        title: "Recycle Bin (Restore Only)",
        shortTitle: "Recycle Bin",
        icon: "bi-trash-fill",
        route: "/staff/recycle-bin",
        accessBadge: "6 CATEGORIES — RESTORE ONLY",
        tagline:
            "Safely recover accidentally soft-deleted students, requests, or academic records.",
        overview:
            "If you or a teammate accidentally delete a student, document request, strand, section, or subject, you can immediately restore it from the Recycle Bin without needing Admin intervention.",
        permissions: {
            allowed: [
                "View and search trashed items across 6 categories: Students, Users (Head & Staff only), Sections, Strands, Subjects, and Document Requests.",
                "Restore single items or mixed-category batches of up to 50 items at a time.",
                "See how many days each item has been in trash relative to the 30-day retention window.",
            ],
            restricted: [
                "RESTORE ONLY: Staff accounts CANNOT permanently Force Delete records and CANNOT run PRUNE OLD (reserved for Head Registrars and Administrators; API returns HTTP 403).",
                "System Statuses, Activity Logs, and deleted Administrator accounts are strictly hidden from Staff.",
            ],
        },
        sections: [
            {
                title: "Restoring Deleted Records Safely",
                icon: "bi-arrow-counterclockwise",
                badge: "MAX 50 / BATCH",
                steps: [
                    {
                        title: "Locate the Trashed Record",
                        detail: "Use the Category dropdown (All or a specific module) and search bar to find the deleted student, request, strand, section, or subject.",
                    },
                    {
                        title: "Restore Parent Academic Records First",
                        detail: "If a Strand or Section was deleted along with Students, restore the Strand first, then the Section, then the Students so learners keep their original assignments.",
                    },
                    {
                        title: "Check Post-Restore Student Status",
                        detail: "If a restored student's Strand or Section is still deleted—or if their Section is already full—SmartEnroll safely sets the restored student to PENDING and notifies you in the confirmation message.",
                    },
                ],
                callouts: [
                    {
                        type: "info",
                        title: "Need Permanent Removal?",
                        text: "If duplicate or test records need to be permanently wiped from the database (or pruned after 30 days), coordinate with your Head Registrar or System Administrator.",
                    },
                ],
            },
        ],
        faqs: [
            {
                q: "Why don't I see a Permanent Delete or Prune Old button in my Recycle Bin?",
                a: "To protect school data against accidental irreversible loss, permanent Force Delete and 30-day Prune Old permissions are restricted exclusively to Head Registrars and Administrators.",
            },
        ],
    },
];

export default function StaffHelp() {
    return (
        <HelpCenterShell
            roleBadge="REGISTRAR STAFF"
            roleBadgeBg="#FFE2AF"
            roleBadgeText="text-dark"
            title="STAFF PORTAL HELP & WORKFLOW GUIDE"
            subtitle="Complete operational reference strictly tailored for Registrar Staff daily workflows."
            backPath="/staff/dashboard"
            backLabel="BACK TO DASHBOARD"
            showUserMenu={true}
            activityLogPath="/staff/activity-logs"
            checkMaintenance={true}
            defaultUser={{
                name: "Staff User",
                email: "staff@test.com",
                role: "Staff",
            }}
            quickFacts={STAFF_QUICK_FACTS}
            modules={STAFF_MODULES}
        />
    );
}
