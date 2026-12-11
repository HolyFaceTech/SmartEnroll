import React from "react";
import HelpCenterShell from "../../components/help/HelpCenterShell";
import { buildKeepsModule } from "../../data/help/sharedKeepsModule";

const ADMIN_QUICK_FACTS = [
    {
        icon: "bi-shield-fill-check",
        label: "Access Scope",
        value: "Full System Governance",
    },
    {
        icon: "bi-file-earmark-bar-graph-fill",
        label: "Reports Access",
        value: "All 10 Reports (PDF + CSV)",
    },
    {
        icon: "bi-trash-fill",
        label: "Recycle Bin",
        value: "8 Categories + 30-Day Prune",
    },
    {
        icon: "bi-cloud-arrow-down-fill",
        label: "Backup & Maintenance",
        value: "Admin Exclusive Control",
    },
];

const ADMIN_MODULES = [
    {
        id: "dashboard",
        title: "Admin Analytics Dashboard",
        shortTitle: "Dashboard",
        icon: "bi-speedometer2",
        route: "/admin/dashboard",
        accessBadge: "ALL 3 LAYERS (ACADEMIC + MANAGEMENT + GOVERNANCE)",
        tagline:
            "Real-time enrollment KPIs, executive trends, staff productivity, and live infrastructure health.",
        overview:
            "The Admin Dashboard consolidates academic performance, management analytics, and exclusive system governance metrics in a single view. All timestamps and date filters follow Philippine Standard Time (Asia/Manila).",
        permissions: {
            allowed: [
                "View Academic Overview KPIs, Strand distribution, Status breakdown, and Section utilization.",
                "View Management Analytics (Enrollment Intake Trend, Avg GWA & Top 5 Feeder JHS, Global User Audit, and Top 5 Staff Productivity across all roles).",
                "View Admin-exclusive System Governance & Health (Maintenance status, active Sanctum sessions by role, pending/failed email queue jobs, and global Recycle Bin counts).",
                "Filter by School Year, Term, Grade Level, Strand, and Custom Date Range (up to 366 days) and trigger manual Force Refresh.",
            ],
            restricted: [
                "Dashboard is read-only for operational queues; direct Student/Request/Section editing is restricted to Head and Staff portals.",
                "Enrollment Schedule editing is managed exclusively by the Head Registrar in Settings.",
            ],
        },
        sections: [
            {
                title: "Using Dashboard Filters & Cache Controls",
                icon: "bi-sliders",
                badge: "90-SEC CACHE",
                summary:
                    "Dashboard snapshots are cached for 90 seconds per filter combination and automatically invalidate whenever new Activity Logs, Students, or Document Requests are created.",
                steps: [
                    {
                        title: "Select Academic Scope",
                        detail: "Use the filter bar to switch School Year, Term (All / 1st / 2nd / 3rd), Grade Level (All / 11 / 12), or a specific Strand.",
                    },
                    {
                        title: "Set Custom Date Range",
                        detail: "Default window is the last 30 days. Date ranges of 31 days or less group the Intake Trend daily; ranges over 31 days automatically switch to weekly buckets (maximum allowed span is 366 days).",
                    },
                    {
                        title: "Force Refresh or Reset",
                        detail: "Click the Refresh button to bypass the 90-second cache immediately, or click RESET FILTERS to return to the active School Year defaults.",
                    },
                ],
            },
            {
                title: "Admin-Exclusive Governance & Health Section",
                icon: "bi-cpu-fill",
                badge: "ADMIN ONLY",
                table: {
                    headers: [
                        "Widget",
                        "What It Monitors",
                        "Actionable Signal",
                    ],
                    rows: [
                        [
                            "Maintenance & Active Statuses",
                            "Live Maintenance Mode flag (ON/OFF), activation time, and up to 5 oldest 'processing' notices.",
                            "Verify all tasks are marked DONE before turning OFF Maintenance Mode.",
                        ],
                        [
                            "Active Sanctum Sessions",
                            "Count of unexpired API login tokens broken down by Admin, Head, and Staff.",
                            "When Maintenance Mode is enabled, Head and Staff active tokens drop to 0.",
                        ],
                        [
                            "Queue Health (Jobs)",
                            "Counts of pending jobs and failed_jobs (queued emails for credentials, updates, resets).",
                            "Non-zero failed_jobs indicates SMTP/mail worker issues requiring server inspection.",
                        ],
                        [
                            "Recycle Bin Snapshot",
                            "Live soft-deleted record count across all 8 modules (including Statuses and Activity Logs).",
                            "Navigate to Recycle Bin to restore needed items or run 30-day Prune Old.",
                        ],
                    ],
                },
            },
        ],
        faqs: [
            {
                q: "Why does the Enrollment Window badge show 'Unconfigured', 'Upcoming', or 'Closed'?",
                a: "The Enrollment Window reads the active Enrollment Setting configured by the Head Registrar. If no schedule exists, it displays Unconfigured; if today (Asia/Manila) is before the start date it shows Upcoming; if past the end date it shows Closed.",
            },
            {
                q: "Why did my dashboard numbers not change immediately after editing a section capacity?",
                a: "The dashboard caches analytics for 90 seconds to keep queries fast. Click the Refresh button on the dashboard header to force a live recalculation.",
            },
        ],
    },
    {
        id: "users",
        title: "User Account Management",
        shortTitle: "Users",
        icon: "bi-people-fill",
        route: "/admin/users",
        accessBadge: "FULL RBAC + CSV IMPORT (ADMIN ONLY)",
        tagline:
            "Create, audit, update, bulk-import, and manage Administrator, Head Registrar, and Staff accounts.",
        overview:
            "As System Administrator, you have full authority over all portal accounts (Admin, Head, and Staff), including bulk CSV onboarding and automated session revocation when security-sensitive account details change.",
        permissions: {
            allowed: [
                "View, search, create, update, and soft-delete Admin, Head, and Staff accounts.",
                "Bulk delete up to 50 selected users at a time (soft-deleted into Recycle Bin).",
                "Import up to 100 user accounts per upload via IMPORT USERS (CSV).",
                "Toggle account status between ACTIVE and INACTIVE.",
            ],
            restricted: [
                "Self-Protection Rule: You cannot change your own role, set your own status to Inactive, or delete your currently logged-in account.",
                "Duplicate emails are strictly blocked across both manual creation and CSV imports.",
            ],
        },
        sections: [
            {
                title: "Creating & Editing Accounts",
                icon: "bi-person-plus-fill",
                badge: "AUTO EMAIL",
                steps: [
                    {
                        title: "Fill Personal & Access Fields",
                        detail: "Provide First Name, Last Name, optional Middle Name/Suffix, unique Email, 11-digit Contact Number, Birthday, Gender (Male/Female), Role (admin / head / staff), and Status (active / inactive).",
                    },
                    {
                        title: "Password Strength Requirement",
                        detail: "Passwords must be at least 8 characters and include uppercase, lowercase, a number, and a special symbol. When editing an existing user, leave the password blank to keep their current password.",
                    },
                    {
                        title: "Automated Credential & Verification Email",
                        detail: "Upon creation, SmartEnroll queues a Welcome email containing the user's login credentials and a 24-hour signed email verification link.",
                    },
                ],
                callouts: [
                    {
                        type: "danger",
                        title: "Automatic Session Revocation (Token Invalidation)",
                        text: "Updating a user's status to INACTIVE, changing their password, changing their role, or changing their email address immediately revokes ALL of their active Sanctum login tokens. If the email address is changed, their email verification is reset and a new verification link is automatically sent.",
                    },
                ],
            },
            {
                title: "Bulk CSV User Import (Admin Exclusive)",
                icon: "bi-file-earmark-spreadsheet-fill",
                badge: "MAX 100 ROWS / 2MB",
                summary:
                    "Use IMPORT USERS to onboard multiple accounts in one atomic transaction. If even one row fails validation, the entire batch rolls back with the exact row number and error message.",
                bullets: [
                    {
                        label: "File Requirements",
                        text: "Strictly .csv format, maximum file size 2MB, and maximum 100 data rows per file.",
                    },
                    {
                        label: "Required Exact Columns (10)",
                        text: "first_name, last_name, middle_name, suffix, email, role, status, contact_number, birthday, gender.",
                    },
                    {
                        label: "Allowed Values",
                        text: "role: admin, head, or staff | status: active or inactive | contact_number: exactly 11 digits | gender: Male or Female.",
                    },
                    {
                        label: "Auto-Generated Strong Passwords",
                        text: "You do not supply passwords in the CSV. SmartEnroll automatically generates a strong random password for each imported user and queues their Welcome Credentials + 24-hour Verification Email.",
                    },
                ],
            },
            {
                title: "Single & Bulk Deletion",
                icon: "bi-trash3-fill",
                badge: "MAX 50 / BATCH",
                bullets: [
                    {
                        label: "Session Termination",
                        text: "Deleting a user immediately revokes their active login tokens so they are logged out right away.",
                    },
                    {
                        label: "Soft Delete Safety",
                        text: "Deleted accounts are moved to the Recycle Bin (retained for 30 days before Prune Old eligibility) and preserve historical Activity Log attribution.",
                    },
                    {
                        label: "Bulk Limit",
                        text: "You can select and delete up to 50 accounts per batch. Your own account is automatically excluded from selection.",
                    },
                ],
            },
        ],
        faqs: [
            {
                q: "Why didn't an imported user receive their login password email?",
                a: "User credential emails are dispatched via Laravel Queues (ShouldQueue with 3 retries). Check the Dashboard's Queue Health widget for pending or failed jobs, and ensure your queue worker (php artisan queue:work) and mail credentials are running.",
            },
            {
                q: "A user changed their email and can no longer log in—why?",
                a: "Changing a user's email clears email_verified_at, revokes existing tokens, and sends a fresh verification link to the new address. They must click that verification link before signing in again.",
            },
        ],
    },

    // Shared Single Source of Truth: Keeps
    buildKeepsModule("admin"),

    {
        id: "reports",
        title: "System Reports Hub",
        shortTitle: "Reports",
        icon: "bi-file-earmark-bar-graph-fill",
        route: "/admin/reports",
        accessBadge: "ALL 10 REPORTS (INCLUDING SYSTEM HEALTH)",
        tagline:
            "Generate official formal PDFs and Excel-safe CSV exports across Academic, Operational, and Governance datasets.",
        overview:
            "Administrators have unrestricted access to all 10 official reports in the Reports Hub, including the Admin-exclusive System Status, Maintenance & Recycle Bin Report. Every report supports both formal printable PDF (via 15-minute signed links) and formula-sanitized CSV exports.",
        permissions: {
            allowed: [
                "Generate all 6 Academic & Operational reports, all 3 Management & Audit reports, and the Admin-exclusive Report #10 (System Health).",
                "Filter User Accounts & Staff Activity reports across ALL roles (Admin, Head, and Staff).",
                "Include a custom Signatory / Registrar Name printed on formal PDF footers.",
            ],
            restricted: [
                "Reports cannot be generated if zero records match your selected filters (returns a 422 empty-dataset notice without polluting Activity Logs).",
                "PDF download links expire automatically after 15 minutes for security.",
            ],
        },
        sections: [
            {
                title: "Complete Admin Report Catalog (10 Reports)",
                icon: "bi-journal-text",
                badge: "PDF + CSV",
                table: {
                    headers: [
                        "#",
                        "Report Title",
                        "Key Filters",
                        "Paper / Format",
                    ],
                    rows: [
                        [
                            "1",
                            "Student Statistical Summary",
                            "School Year, Report Type (Overview or specific status), Term, Grade, Strand",
                            "A4 Portrait PDF + CSV",
                        ],
                        [
                            "2",
                            "School-Wide Masterlist",
                            "School Year, Layout (Grouped / Flat LIS-ready), Term, Grade, Strand, Status, Modality",
                            "Legal Landscape PDF + 39-Col CSV",
                        ],
                        [
                            "3",
                            "Section Capacity & Slots",
                            "Grade Level, Strand, Slot Status (All / Full / Near Full / Open)",
                            "A4 Portrait PDF + CSV",
                        ],
                        [
                            "4",
                            "Incomplete Requirements Audit",
                            "School Year, Check Mode (Digital / Hard Copy / Both), Grade, Strand, Section, Status, Missing Doc",
                            "A4 Landscape PDF + CSV",
                        ],
                        [
                            "5",
                            "Document Requests & Issuance",
                            "Start & End Date, Status (Pending/Released), Document Type, Processing Staff",
                            "A4 Landscape PDF + CSV",
                        ],
                        [
                            "6",
                            "Curriculum & Subject Checklist",
                            "Strand (All / Core / Specific), Grade Level, Term",
                            "A4 Portrait PDF + CSV",
                        ],
                        [
                            "7",
                            "Enrollment Trend & Academic Profile",
                            "School Year, Start & End Date, Grouping (Daily / Weekly), Grade, Strand",
                            "A4 Portrait PDF + CSV",
                        ],
                        [
                            "8",
                            "User Accounts & Access Audit",
                            "Role (All / Admin / Head / Staff), Status (Active/Inactive), Verification",
                            "A4 Landscape PDF + CSV",
                        ],
                        [
                            "9",
                            "Staff Activity & Productivity",
                            "Start & End Date, Role (All / Admin / Head / Staff), Action Type",
                            "A4 Landscape PDF + CSV",
                        ],
                        [
                            "10",
                            "System Status, Maintenance & Recycle Bin (Admin Only)",
                            "Start & End Date, System Status (All / Processing / Done)",
                            "A4 Portrait PDF + CSV",
                        ],
                    ],
                },
            },
            {
                title: "How to Configure & Export Reports",
                icon: "bi-printer-fill",
                steps: [
                    {
                        title: "Choose Category & Report Card",
                        detail: "Filter by Academic, Operations, or Governance tabs, then click CONFIGURE & GENERATE on your chosen report.",
                    },
                    {
                        title: "Apply Required Filters",
                        detail: "Provide the required School Year and/or Date Range, plus optional refinements and the Registrar/Signatory Name for formal PDF signature lines.",
                    },
                    {
                        title: "Export PDF or CSV",
                        detail: "PDF generation creates a secure 15-minute signed URL with an official Report ID (RPT-XXXXXXXX) and school header. CSV exports include UTF-8 BOM (safe for Ñ/ñ in Excel) and neutralize formula-injection characters (=, +, -, @).",
                    },
                ],
            },
        ],
        faqs: [
            {
                q: "Why did my PDF download link say 'Invalid or expired download link'?",
                a: "Signed report links expire after 15 minutes (and their cached payload expires at the same time). Re-open the report modal and click Generate PDF again.",
            },
        ],
    },
    {
        id: "backup",
        title: "System Backups & Archive Integrity",
        shortTitle: "Back up",
        icon: "bi-cloud-arrow-down-fill",
        route: "/admin/backup",
        accessBadge: "ADMIN EXCLUSIVE",
        tagline:
            "Create on-demand Full, Database, or Files ZIP snapshots with SHA-256 checksums, signed downloads, and pruning.",
        overview:
            "The System Backups module protects school data by packaging MySQL/MariaDB SQL dumps and/or public student file uploads into verified ZIP archives stored privately on the server (local disk).",
        permissions: {
            allowed: [
                "Create Full, Database-only, or Files-only ZIP backups on demand (up to 10 requests/minute).",
                "Inspect detailed archive manifests (table counts, row counts, SQL SHA-256, ZIP SHA-256, file count, PHP/Laravel versions).",
                "Download archives via 5-minute temporary signed URLs.",
                "Single delete, bulk delete (up to 50 per batch), or PRUNE OLD backups (keeps latest 5 by default).",
            ],
            restricted: [
                "Only one backup job can run at a time (protected by a 300-second / 5-minute concurrency lock; concurrent attempts return HTTP 409).",
                "Backup deletions are permanent and remove both the database record and the physical ZIP file (backups do NOT go to the Recycle Bin).",
            ],
        },
        sections: [
            {
                title: "Backup Types & Archive Contents",
                icon: "bi-box-seam-fill",
                table: {
                    headers: [
                        "Backup Type",
                        "Included Contents",
                        "Best Used For",
                    ],
                    rows: [
                        [
                            "FULL",
                            "database/database.sql + files/public/* (all student documents) + manifest.json",
                            "Pre-deployment snapshots, end-of-term archiving, full disaster recovery.",
                        ],
                        [
                            "DATABASE",
                            "database/database.sql + manifest.json",
                            "Fast daily/weekly snapshots of records without duplicating large document uploads.",
                        ],
                        [
                            "FILES",
                            "files/public/* (student requirement uploads) + manifest.json",
                            "Backing up student PDFs and 2x2 photos before bulk Keeps cleanup.",
                        ],
                    ],
                },
                callouts: [
                    {
                        type: "info",
                        title: "Schema-Only Ephemeral Tables",
                        text: "To keep SQL dumps lean and safe, ephemeral tables (backups, cache, cache_locks, jobs, failed_jobs, job_batches, password_reset_tokens, personal_access_tokens, and sessions) are exported as table structure only (0 rows), while all core school tables export full data in batched INSERT statements.",
                    },
                ],
            },
            {
                title: "Creating, Verifying, Downloading & Pruning Backups",
                icon: "bi-shield-lock-fill",
                badge: "SHA-256 + PRUNE",
                steps: [
                    {
                        title: "Create a New Backup",
                        detail: "Click ADD NEW BACKUP, select Full, Database, or Files, and enter a mandatory descriptive Note/Label (max 150 characters, e.g., 'Pre-SY2026-2027 Rollover').",
                    },
                    {
                        title: "Inspect Manifest & Checksum",
                        detail: "Click View Details on any backup row to open BackupViewModal. Verify the File Exists indicator, total rows/files, and SHA-256 hash to confirm archive integrity.",
                    },
                    {
                        title: "Secure Download",
                        detail: "Click Download and confirm. SmartEnroll generates a 5-minute temporary signed URL and logs a download entry in Activity Logs.",
                    },
                    {
                        title: "Manage Disk Space with PRUNE OLD",
                        detail: "Once total backups exceed 5, the PRUNE OLD button activates. Clicking it keeps the 5 most recent archives and permanently deletes all older archives from both disk and database.",
                    },
                ],
            },
        ],
        faqs: [
            {
                q: "Why did I receive 'Another backup is currently running' (HTTP 409)?",
                a: "SmartEnroll uses a 5-minute atomic lock (smartenroll_backup_lock) to prevent overlapping dumps from exhausting server memory or corrupting archives. Wait for the active job to finish and retry.",
            },
            {
                q: "What if a backup shows 'File Missing' on server storage?",
                a: "The database metadata exists, but the .zip file was removed manually from storage/app/private/backups. You cannot download it; delete the orphaned record and create a fresh backup.",
            },
        ],
    },
    {
        id: "system-status",
        title: "System Status & Maintenance Mode",
        shortTitle: "System Status",
        icon: "bi-cpu-fill",
        route: "/admin/system-status",
        accessBadge: "ADMIN EXCLUSIVE",
        tagline:
            "Publish live maintenance notices and control system-wide Maintenance Mode with instant session lockout.",
        overview:
            "This module serves two tightly coupled governance functions: tracking active system incidents/tasks (System Statuses) and toggling Maintenance Mode to safely isolate the portal during updates or repairs.",
        permissions: {
            allowed: [
                "Create, edit, view, update status (PROCESSING / DONE / RESET), and soft-delete System Status notices (single or bulk up to 50).",
                "Toggle System Maintenance Mode ON or OFF.",
                "Stay logged in and use all Admin Portal modules normally while Maintenance Mode is active.",
            ],
            restricted: [
                "Guardrail: You CANNOT turn ON Maintenance Mode unless at least one System Status record is currently set to PROCESSING.",
                "Non-admin accounts (Head and Staff) and public enrollment/document request forms are strictly blocked during Maintenance Mode.",
            ],
        },
        sections: [
            {
                title: "Managing System Status Notices",
                icon: "bi-card-checklist",
                steps: [
                    {
                        title: "Add a Status Notice",
                        detail: "Click ADD NEW STATUS and provide a clear Name and Description. New records default to PROCESSING so they are immediately visible on the public /maintenance page.",
                    },
                    {
                        title: "Update Lifecycle Status",
                        detail: "Use the Actions dropdown on a row to mark a task DONE (automatically timestamps done_at), revert it to PROCESSING (clears done_at), or RESET to its previous_status.",
                    },
                    {
                        title: "Clean Up Old Notices",
                        detail: "Delete single notices or bulk-delete up to 50 notices at once. Deleted statuses move to the Admin Recycle Bin.",
                    },
                ],
            },
            {
                title: "Maintenance Mode Activation Workflow & Impact",
                icon: "bi-cone-striped",
                badge: "FORCE LOGOUT",
                steps: [
                    {
                        title: "Ensure an Active 'PROCESSING' Status Exists",
                        detail: "If zero statuses are in PROCESSING, the ON MAINTENANCE button stays disabled (and the API enforces HTTP 422) so users always see a clear reason on the Maintenance screen.",
                    },
                    {
                        title: "Activate Maintenance Mode",
                        detail: "Click ON MAINTENANCE and confirm YES, TURN ON. SmartEnroll updates the singleton maintenance state, syncs the 5-minute cache immediately, and logs a maintenance audit entry with the count of revoked sessions.",
                    },
                    {
                        title: "Deactivate When Finished",
                        detail: "Mark your System Status task(s) as DONE, then click OFF MAINTENANCE and confirm YES, TURN OFF to restore public, Head, and Staff access immediately.",
                    },
                ],
                callouts: [
                    {
                        type: "danger",
                        title: "Immediate System-Wide Effects When Maintenance Is ON",
                        text: "1) All active Head and Staff Sanctum login tokens are IMMEDIATELY revoked and they are redirected to /maintenance. 2) Only Admin accounts can log in via /login. 3) Public endpoints for LRN checks, status checks, enrollment submissions, and document requests return HTTP 503. 4) The /maintenance page displays a server-synced elapsed timer and oldest-first PROCESSING notices.",
                    },
                ],
            },
        ],
        faqs: [
            {
                q: "Why is the 'ON MAINTENANCE' button disabled?",
                a: "By design, SmartEnroll requires at least one System Status notice with status = PROCESSING before Maintenance Mode can be enabled. Create a new status notice first.",
            },
            {
                q: "Will I get logged out when I turn ON Maintenance Mode?",
                a: "No. CheckMaintenanceMode explicitly exempts Admin tokens and Admin logins so you can run backups, inspect logs, and turn Maintenance Mode back OFF safely.",
            },
        ],
    },
    {
        id: "activity-logs",
        title: "System Activity Logs",
        shortTitle: "Activity Logs",
        icon: "bi-file-earmark-text-fill",
        route: "/admin/activity-logs",
        accessBadge: "GLOBAL AUDIT + EXPORT & BULK DELETE",
        tagline:
            "Audit every user action across Admin, Head, and Staff portals with CSV export and date-range cleanup.",
        overview:
            "Accessible from the Profile Dropdown, the Admin Activity Logs view exposes the complete chronological audit trail across the entire system—including logins, logouts, creations, updates, deletions, restores, exports, imports, and maintenance toggles.",
        permissions: {
            allowed: [
                "View logs generated by ALL users (Admin, Head, Staff, and even Deleted Users).",
                "Filter logs by Role, Action Type, and keyword search (Name, Email, Action, Description, IP Address, or typing 'Deleted User').",
                "Export date-range logs to UTF-8 formula-sanitized CSV via EXPORT LOGS.",
                "Bulk soft-delete logs within a date range via DELETE LOGS (recoverable in Admin Recycle Bin).",
            ],
            restricted: [
                "Export and Delete actions require a valid Start Date and End Date (End Date must be on or after Start Date) and will abort with HTTP 422 if no logs fall inside that range.",
            ],
        },
        sections: [
            {
                title: "Filtering, Exporting & Pruning Activity Logs",
                icon: "bi-funnel-fill",
                badge: "SOFT DELETE",
                steps: [
                    {
                        title: "Search & Filter Audit Trail",
                        detail: "Combine the search bar (supports full name, email, IP, action, description, or 'Deleted User') with the Role filter (Admin / Head / Staff) and Action filter (login, logout, create, update, delete, bulk_delete, restore, force_delete, maintenance, export_pdf, export_csv, export_zip, import_csv, download, verify_email).",
                    },
                    {
                        title: "Export Logs to CSV",
                        detail: "Click EXPORT LOGS, choose Start Date and End Date, and submit. The downloaded CSV includes Name, Email, Action, Description, IP Address, and Timestamp in 500-row chunks with formula-injection protection.",
                    },
                    {
                        title: "Delete Old Logs by Date Range",
                        detail: "Click DELETE LOGS, choose Start Date and End Date, and confirm. Deleted logs are soft-deleted and sent to the Admin Recycle Bin under the ACTIVITY LOGS category (they are NOT permanently destroyed until Force Deleted or Pruned after 30 days).",
                    },
                ],
                callouts: [
                    {
                        type: "success",
                        title: "Audit Compliance Tip",
                        text: "Always run EXPORT LOGS for a date range and save the CSV archive before running DELETE LOGS on that same period.",
                    },
                ],
            },
        ],
        faqs: [
            {
                q: "Why do some logs say 'Deleted User'?",
                a: "When a user account is permanently force-deleted, their historical Activity Logs remain intact with a fallback label of 'Deleted User' to preserve audit continuity. Soft-deleted users still show their real name.",
            },
        ],
    },
    {
        id: "recycle-bin",
        title: "Recycle Bin & 30-Day Retention",
        shortTitle: "Recycle Bin",
        icon: "bi-trash-fill",
        route: "/admin/recycle-bin",
        accessBadge: "ALL 8 CATEGORIES + FORCE DELETE + PRUNE",
        tagline:
            "Recover accidentally deleted records, permanently purge selected items, or prune records aged 30+ days.",
        overview:
            "SmartEnroll uses soft deletes across major tables so mistakes can be reversed safely. As Admin, you have full visibility across all 8 trash categories—including System Statuses and Activity Logs—plus permanent deletion and 30-day retention pruning.",
        permissions: {
            allowed: [
                "View and search trashed items across all 8 categories: Students, Users (all roles including Admin), Sections, Strands, Subjects, Document Requests, System Statuses, and Activity Logs.",
                "Restore single or mixed-category batches (up to 50 items per action).",
                "Permanently Force Delete single or mixed-category batches (up to 50 items per action).",
                "Execute PRUNE OLD to permanently delete all trashed records aged 30 days or older across all 8 categories in one click.",
            ],
            restricted: [
                "Bulk Restore and Bulk Force Delete are capped at 50 items per request to keep transactions safe.",
                "Force Delete and Prune Old are IRREVERSIBLE—records and permanently deleted student document folders cannot be recovered without a System Backup.",
            ],
        },
        sections: [
            {
                title: "Admin Recycle Bin Categories (8 Modules)",
                icon: "bi-layers-fill",
                table: {
                    headers: [
                        "Category",
                        "Visible to Admin",
                        "Special Behavior on Restore / Force Delete",
                    ],
                    rows: [
                        [
                            "STUDENTS",
                            "Yes",
                            "Restore checks Strand/Section existence & capacity (demotes to PENDING if orphaned or full). Force Delete also permanently wipes storage/app/public/students/{lrn}.",
                        ],
                        [
                            "USERS",
                            "Yes (All Roles)",
                            "Admin is the ONLY role able to view, restore, or permanently delete trashed Admin accounts.",
                        ],
                        [
                            "STRANDS",
                            "Yes",
                            "Restore and Force Delete automatically flush the public_strands cache.",
                        ],
                        [
                            "SECTIONS & SUBJECTS",
                            "Yes",
                            "Restores academic records with their linked Strand relationship.",
                        ],
                        [
                            "REQUESTS",
                            "Yes",
                            "Restores student document request records with original status and claim metadata.",
                        ],
                        [
                            "STATUSES (Admin Only)",
                            "Yes (Exclusive)",
                            "Restores deleted System Status maintenance notices.",
                        ],
                        [
                            "ACTIVITY LOGS (Admin Only)",
                            "Yes (Exclusive)",
                            "Restores logs removed via Activity Logs date-range deletion.",
                        ],
                    ],
                },
            },
            {
                title: "Restoring, Force Deleting & 30-Day Pruning",
                icon: "bi-arrow-counterclockwise",
                badge: "30-DAY RETENTION",
                steps: [
                    {
                        title: "Filter & Inspect Retention Age",
                        detail: "Use the Category dropdown (All or a specific module) and search bar. Each row displays how many days the item has been in trash and whether it is eligible for Prune Old (30+ days).",
                    },
                    {
                        title: "Restore Records",
                        detail: "Click Restore on a single row or select up to 50 items (even across mixed categories) and click bulk Restore. If restoring a deleted Strand + its Students, restore the Strand and Section FIRST so students are not demoted to PENDING.",
                    },
                    {
                        title: "Permanent Force Delete or PRUNE OLD",
                        detail: "Use Force Delete for targeted permanent removal (max 50), or click PRUNE OLD (visible whenever eligible 30+ day items exist) to purge all expired trash globally across all 8 modules.",
                    },
                ],
                callouts: [
                    {
                        type: "danger",
                        title: "Restore Order Matters for Students",
                        text: "If a Strand or Section was deleted alongside Students, always restore the Strand first, then the Section, then the Students. Otherwise, Student Restore will clear the missing Strand/Section reference and set the student's status to PENDING.",
                    },
                ],
            },
        ],
        faqs: [
            {
                q: "Does SmartEnroll automatically delete items after 30 days?",
                a: "No—SmartEnroll flags items aged 30+ days as 'eligible for Prune Old' so an Admin or Head can intentionally review and trigger the PRUNE OLD button without unexpected data loss.",
            },
            {
                q: "Why did a restored student's status change from ENROLLED to PENDING?",
                a: "During restore, RecycleBinController locks the student's assigned section and verifies capacity. If the section is already at full capacity—or if the section/strand is still deleted—the student is safely demoted to PENDING to prevent overbooking.",
            },
        ],
    },
];

export default function AdminHelp() {
    return (
        <HelpCenterShell
            roleBadge="SYSTEM ADMINISTRATOR"
            roleBadgeBg="#F4D03F"
            roleBadgeText="text-dark"
            title="ADMIN PORTAL HELP & GOVERNANCE GUIDE"
            subtitle="Complete module-by-module operational manual strictly tailored for System Administrators."
            backPath="/admin/dashboard"
            backLabel="BACK TO DASHBOARD"
            showUserMenu={true}
            activityLogPath="/admin/activity-logs"
            checkMaintenance={false}
            defaultUser={{
                name: "Admin User",
                email: "admin@test.com",
                role: "Administrator",
            }}
            quickFacts={ADMIN_QUICK_FACTS}
            modules={ADMIN_MODULES}
        />
    );
}
