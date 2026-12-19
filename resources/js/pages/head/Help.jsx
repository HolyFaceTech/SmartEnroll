import React from "react";
import HelpCenterShell from "../../components/help/HelpCenterShell";
import { buildKeepsModule } from "../../data/help/sharedKeepsModule";
import { buildAcademicModules } from "../../data/help/sharedAcademicModules";

const academic = buildAcademicModules("head");

const HEAD_QUICK_FACTS = [
    {
        icon: "bi-award-fill",
        label: "Access Scope",
        value: "Academic Ops + Staff Oversight",
    },
    {
        icon: "bi-gear-fill",
        label: "Head Exclusive",
        value: "Enrollment Schedule Settings",
    },
    {
        icon: "bi-file-earmark-bar-graph-fill",
        label: "Reports Access",
        value: "9 Reports (Academic + Mgmt)",
    },
    {
        icon: "bi-trash-fill",
        label: "Recycle Bin",
        value: "6 Categories + Force Delete & Prune",
    },
];

const HEAD_MODULES = [
    {
        id: "dashboard",
        title: "Head Analytics Dashboard",
        shortTitle: "Dashboard",
        icon: "bi-speedometer2",
        route: "/head/dashboard",
        accessBadge: "ACADEMIC + MANAGEMENT ANALYTICS",
        tagline:
            "Monitor enrollment KPIs, intake trends, staff productivity, and live pending queues.",
        overview:
            "The Head Registrar Dashboard combines live academic operations with management-level analytics (Enrollment Intake Trend, Avg GWA & Top Feeder Schools, Head/Staff User Audit, and Staff Productivity). All metrics use Philippine Standard Time (Asia/Manila).",
        permissions: {
            allowed: [
                "View Academic Overview KPIs, Strand distribution, Status breakdown, Section utilization, and Requirements compliance.",
                "View Management Analytics (Intake Trend, Academic Profile, Head & Staff User Health, and Top 5 Staff Productivity).",
                "Track Actionable Queues (oldest-first Pending Students, Pending Document Requests, and Critical Sections at 85%+ capacity).",
                "Filter by School Year, Term, Grade Level, Strand, Custom Date Range (up to 366 days), and trigger manual Force Refresh.",
                "Jump directly to Enrollment Settings when the active enrollment window needs configuration.",
            ],
            restricted: [
                "System Governance & Health (Maintenance controls, active portal session counts, Queue Health) is exclusive to Administrators.",
                "User Audit and Staff Productivity strictly scope to Head and Staff accounts only (Admin accounts and Admin logs are excluded).",
                "If an Administrator activates Maintenance Mode, Head sessions are automatically signed out and redirected to the Maintenance screen.",
            ],
        },
        sections: [
            {
                title: "Filtering Analytics & Understanding the 90-Second Cache",
                icon: "bi-sliders",
                badge: "90-SEC CACHE",
                steps: [
                    {
                        title: "Set Academic & Date Filters",
                        detail: "Select School Year, Term (All / 1st / 2nd / 3rd), Grade Level (All / 11 / 12), Strand, and Date Range (defaults to the last 30 days). Spans of 31 days or fewer render daily intake; spans over 31 days automatically switch to weekly buckets.",
                    },
                    {
                        title: "Refresh Live Metrics",
                        detail: "Dashboard metrics refresh automatically every 90 seconds and update immediately when new Students or Document Requests are submitted. Click Refresh anytime to force a real-time recalculation.",
                    },
                    {
                        title: "Act on Queues & Recent Activity",
                        detail: "Use the Actionable Queues panel to prioritize the oldest pending applications and document requests. The Recent Activity widget shows your own latest actions.",
                    },
                ],
            },
        ],
        faqs: [
            {
                q: "Why don't I see Administrator accounts in User Audit or Staff Productivity?",
                a: "By role-based access design, Head management analytics strictly filter to Head and Staff accounts only so Administrator governance activity remains isolated.",
            },
        ],
    },
    {
        id: "users",
        title: "Staff Account Management",
        shortTitle: "Users",
        icon: "bi-people-fill",
        route: "/head/users",
        accessBadge: "STAFF-ONLY CREATE / EDIT / DELETE",
        tagline:
            "Manage Registrar Staff accounts, toggle active status, and maintain team access.",
        overview:
            "Head Registrars oversee the Registrar Staff roster. You can view Head and Staff accounts in the directory, while account creation, editing, and deletion are strictly scoped to Registrar Staff accounts.",
        permissions: {
            allowed: [
                "View and search Head and Staff accounts (by Name, Email, Role, Status, Contact Number, Birthday, or Gender).",
                "Create new Registrar Staff accounts (automatically sends a Welcome email with a 24-hour Email Verification link and a secure Set Your Password link).",
                "Edit existing Staff details, update Staff passwords, or toggle Staff status between ACTIVE and INACTIVE.",
                "Soft-delete single Staff accounts or bulk-delete up to 50 Staff accounts per batch.",
            ],
            restricted: [
                "Administrator accounts are completely hidden from the Head Users table.",
                "You CANNOT create Admin or Head accounts, promote a Staff user to Head/Admin, or edit/delete Head or Admin accounts.",
                "Bulk CSV User Import (IMPORT USERS) is restricted to Administrators only.",
                "Self-Protection Rule: You cannot edit your own role, deactivate yourself, or delete your own account.",
            ],
        },
        sections: [
            {
                title: "Creating & Updating Staff Accounts",
                icon: "bi-person-badge-fill",
                badge: "AUTO EMAIL",
                steps: [
                    {
                        title: "Create a Staff Account",
                        detail: "Enter First Name, Last Name, optional Middle Name/Suffix, unique Email, 11-digit Contact Number, Birthday, Gender, Status (active/inactive), and an initial strong password (min 8 chars with uppercase, lowercase, number, and symbol). Role is locked to Staff. For security, passwords are never sent in email—the new user receives secure links to verify their email and set their own password.",
                    },
                    {
                        title: "Edit or Deactivate Staff",
                        detail: "Leave the password field blank when editing if you do not want to change the staff member's password. Any saved change automatically sends an account update notification email (password values are always hidden for security).",
                    },
                ],
                callouts: [
                    {
                        type: "warning",
                        title: "Immediate Session Sign-Out on Security Changes",
                        text: "Setting a Staff account to INACTIVE, changing their password, updating their email, or deleting their account immediately revokes all of their active portal sessions. Changing their email also resets verification and sends a new verification link.",
                    },
                ],
            },
        ],
        faqs: [
            {
                q: "Why are the Edit, Delete, and Checkbox controls hidden on Head accounts?",
                a: "Head Registrars can view peer Head accounts for reference, but only Administrators are authorized to modify or remove Head accounts.",
            },
        ],
    },

    academic.students,
    buildKeepsModule("head"),
    academic.requests,
    academic.strands,
    academic.sections,
    academic.subjects,

    {
        id: "reports",
        title: "Reports Hub (Academic & Management)",
        shortTitle: "Reports",
        icon: "bi-file-earmark-bar-graph-fill",
        route: "/head/reports",
        accessBadge: "9 REPORTS (NO SYSTEM HEALTH)",
        tagline:
            "Generate 9 official printable PDFs and Excel-safe CSV reports covering academic operations and team oversight.",
        overview:
            "Head Registrars have access to all 6 operational/academic reports plus 3 management & audit reports (Enrollment Trend, User Accounts [Head/Staff scope], and Staff Activity [Head/Staff scope]).",
        permissions: {
            allowed: [
                "Generate Reports #1 through #9 in both formal PDF (15-minute signed URL with Report ID) and UTF-8 formula-sanitized CSV.",
                "Specify a custom Registrar / Signatory Name printed on formal PDF footers.",
            ],
            restricted: [
                "Report #10 (System Status, Maintenance & Recycle Bin) is restricted to Administrators only.",
                "Reports #8 (User Accounts) and #9 (Staff Activity) automatically exclude Administrator accounts and Admin activity logs for Head users.",
                "Generating a report with zero matching rows is blocked automatically instead of creating an empty file.",
            ],
        },
        sections: [
            {
                title: "Head Registrar Report Catalog (9 Reports)",
                icon: "bi-journal-check",
                badge: "PDF + CSV",
                table: {
                    headers: ["#", "Report Title", "Primary Scope / Filters"],
                    rows: [
                        [
                            "1",
                            "Student Statistical Summary",
                            "School Year, Report Type (Overview or specific status), Term, Grade, Strand",
                        ],
                        [
                            "2",
                            "School-Wide Masterlist",
                            "School Year, Grouped or Flat LIS-ready layout (39-col CSV + Legal Landscape PDF)",
                        ],
                        [
                            "3",
                            "Section Capacity & Slots",
                            "Live headcount vs. capacity, Full / Near Full / Open status",
                        ],
                        [
                            "4",
                            "Incomplete Requirements Audit",
                            "School Year, Digital / Hard Copy / Both check mode, missing doc filter + guardian contacts",
                        ],
                        [
                            "5",
                            "Document Requests & Issuance",
                            "Date Range, Pending/Released status, Document Type, Processing Staff",
                        ],
                        [
                            "6",
                            "Curriculum & Subject Checklist",
                            "Strand (All / Core / Specific), Grade Level, Term",
                        ],
                        [
                            "7",
                            "Enrollment Trend & Academic Profile",
                            "School Year, Date Range, Daily/Weekly grouping, Top Feeder JHS, Avg GWA",
                        ],
                        [
                            "8",
                            "User Accounts & Access Audit",
                            "Head & Staff scope only — Role, Status, Email Verification, Last Login",
                        ],
                        [
                            "9",
                            "Staff Activity & Productivity",
                            "Head & Staff scope only — Date Range, Role, Action breakdown matrix",
                        ],
                    ],
                },
            },
        ],
        faqs: [
            {
                q: "Why does the User Accounts report not show an 'Admin' role filter option?",
                a: "For role-based separation, Head Registrars can only audit Head and Staff accounts (All / Head / Staff).",
            },
        ],
    },
    {
        id: "settings",
        title: "Enrollment Schedule Settings",
        shortTitle: "Settings",
        icon: "bi-gear-fill",
        route: "/head/settings",
        accessBadge: "HEAD REGISTRAR EXCLUSIVE",
        tagline:
            "Configure the official School Year, Term, and Start/End enrollment dates controlling the public portal.",
        overview:
            "Enrollment Settings is a Head-exclusive control center. The single active schedule you configure here directly determines whether public freshmen online enrollment is OPEN, UPCOMING, or CLOSED, and updates the School Year & Term badges in the header for all portals.",
        permissions: {
            allowed: [
                "Create a new Enrollment Schedule when none exists.",
                "Update the active School Year, Term, Start Date, and End Date via UPDATE SCHEDULE.",
                "Remove/clear the current schedule via RESET SCHEDULE (immediately closes public online enrollment until a new schedule is created).",
            ],
            restricted: [
                "Only ONE active Enrollment Schedule record exists at a time (use Update when a schedule already exists).",
                "School Year must strictly match the YYYY-YYYY format (e.g., 2026-2027), and End Date must be on or after Start Date.",
                "Only Head Registrars can modify Enrollment Settings.",
            ],
        },
        sections: [
            {
                title: "Configuring & Updating the Enrollment Window",
                icon: "bi-calendar-range-fill",
                badge: "LIVE PUBLIC SYNC",
                steps: [
                    {
                        title: "Set School Year & Term",
                        detail: "Enter the official School Year in YYYY-YYYY format (e.g., 2026-2027) and select the active Term (1st, 2nd, or 3rd).",
                    },
                    {
                        title: "Set Start Date & End Date",
                        detail: "Public freshmen online enrollment is automatically OPEN whenever today's date falls inclusively between Start Date and End Date. Outside those dates, the public form automatically closes.",
                    },
                    {
                        title: "Instant Portal Header Sync",
                        detail: "Saving or resetting the schedule immediately refreshes the School Year and Term indicator in the top bar and keeps the public enrollment page synced.",
                    },
                ],
                callouts: [
                    {
                        type: "warning",
                        title: "Effect of RESET SCHEDULE",
                        text: "Clicking RESET SCHEDULE permanently removes the active schedule, immediately showing 'No Schedule' in the header and closing public online applications until you create a new schedule.",
                    },
                ],
            },
        ],
        faqs: [
            {
                q: "Does closing the Enrollment Schedule block Head or Staff from manually adding students?",
                a: "No. The Start/End date window only gates public freshmen self-enrollment. Head and Staff can still manually add, edit, or import students inside the Students module anytime.",
            },
        ],
    },
    {
        id: "activity-logs",
        title: "Personal Activity Logs",
        shortTitle: "Activity Logs",
        icon: "bi-file-earmark-text-fill",
        route: "/head/activity-logs",
        accessBadge: "READ-ONLY (OWN LOGS ONLY)",
        tagline:
            "Review your own chronological action history for personal audit and accountability.",
        overview:
            "Accessible from your Profile Dropdown, Activity Logs provides a searchable, filterable record of every action performed under your Head Registrar account.",
        permissions: {
            allowed: [
                "View all activity entries recorded by your own account (logins, logouts, creates, updates, deletes, restores, force deletes, exports, imports).",
                "Search your logs by Action, Description, or IP Address and filter by Action type.",
            ],
            restricted: [
                "You cannot view raw activity logs of other individual users here (use Reports -> Staff Activity & Productivity for aggregated Head/Staff productivity summaries).",
                "CSV Export and Bulk Delete of Activity Logs are Admin-only functions.",
            ],
        },
        sections: [
            {
                title: "Searching Your Audit Trail",
                icon: "bi-search",
                bullets: [
                    {
                        label: "Action Filter",
                        text: "Narrow your history to specific events such as creations, updates, single or bulk deletions, restores, permanent deletes, PDF/CSV/ZIP exports, or CSV imports.",
                    },
                    {
                        label: "Need Team-Wide Metrics?",
                        text: "Go to Reports -> Report #9 (Staff Activity & Productivity) to export aggregated team metrics for Head and Staff over any date range.",
                    },
                ],
            },
        ],
    },
    {
        id: "recycle-bin",
        title: "Recycle Bin & 30-Day Retention",
        shortTitle: "Recycle Bin",
        icon: "bi-trash-fill",
        route: "/head/recycle-bin",
        accessBadge: "6 CATEGORIES + FORCE DELETE & PRUNE",
        tagline:
            "Restore deleted academic/staff records, permanently remove selected items, or prune records aged 30+ days.",
        overview:
            "Head Registrars have full recovery and cleanup authority over academic and staff trash—including Restore, Permanent Force Delete (up to 50 items), and one-click 30-day PRUNE OLD.",
        permissions: {
            allowed: [
                "View and search trashed items across 6 categories: Students, Users (Head & Staff only), Sections, Strands, Subjects, and Document Requests.",
                "Restore single or mixed-category selections (up to 50 items per batch).",
                "Permanently Force Delete single or mixed-category selections (up to 50 items per batch).",
                "Run PRUNE OLD to permanently remove all trashed items aged 30 days or older across your 6 allowed categories.",
            ],
            restricted: [
                "System Statuses, Activity Logs, and trashed Administrator accounts are strictly hidden and inaccessible to Head Registrars (Admin only).",
                "Permanent Force Delete and PRUNE OLD cannot be undone—permanently deleted Students also lose their uploaded physical document folder in private server storage.",
            ],
        },
        sections: [
            {
                title: "Safe Restoration & 30-Day Retention Rules",
                icon: "bi-arrow-counterclockwise",
                badge: "MAX 50 / BATCH",
                steps: [
                    {
                        title: "Restore Parent Academic Records First",
                        detail: "If a Strand or Section was deleted along with Students, restore the Strand first, then the Section, then the Students. Otherwise, restored students whose Strand/Section is missing—or whose Section is already full—are automatically set to PENDING.",
                    },
                    {
                        title: "Permanent Force Delete (Targeted)",
                        detail: "Select up to 50 items and confirm Force Delete when you intentionally want to wipe records permanently (e.g., duplicate/test student entries).",
                    },
                    {
                        title: "PRUNE OLD (30+ Days Retention)",
                        detail: "Each trashed item tracks its age in days. When items reach 30 days or older, the PRUNE OLD button becomes available and lets you review the eligible count in the confirmation modal before purging them globally across your 6 categories.",
                    },
                ],
            },
        ],
        faqs: [
            {
                q: "Why did a restored student lose their Section or change to PENDING?",
                a: "SmartEnroll protects data integrity during restore: if the student's Strand or Section is still deleted, or if the Section is already full, the system safely sets the student to PENDING so you can re-assign them.",
            },
        ],
    },
];

export default function HeadHelp() {
    return (
        <HelpCenterShell
            roleBadge="HEAD REGISTRAR"
            roleBadgeBg="#79C9C5"
            roleBadgeText="text-dark"
            title="HEAD REGISTRAR HELP & OPERATIONS GUIDE"
            subtitle="Complete module-by-module workflow manual strictly tailored for the Head Registrar portal."
            backPath="/head/dashboard"
            backLabel="BACK TO DASHBOARD"
            showUserMenu={true}
            activityLogPath="/head/activity-logs"
            checkMaintenance={true}
            defaultUser={{
                name: "Head User",
                email: "",
                role: "Head",
            }}
            quickFacts={HEAD_QUICK_FACTS}
            modules={HEAD_MODULES}
        />
    );
}
