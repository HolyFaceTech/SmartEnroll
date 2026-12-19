export function buildAcademicModules(role) {
    const isHead = role === "head";
    const deleteNote = isHead
        ? "Deleted records move to your Recycle Bin (6 categories) where you can Restore, Force Delete, or Prune after 30 days."
        : "Deleted records move to your Recycle Bin where you can Restore them (permanent Force Delete is reserved for Head Registrars and Administrators).";

    return {
        students: {
            id: "students",
            title: "Student Records, Status Lifecycle & COR",
            shortTitle: "Students",
            icon: "bi-mortarboard-fill",
            route: `/${role}/students`,
            accessBadge: "FULL LIFECYCLE + COR + CSV IMPORT",
            tagline:
                "Register students, verify digital & hard-copy requirements, process enrollment & term promotion, import CSVs, and print official CORs.",
            overview:
                "The Students module manages the entire Senior High School learner lifecycle—from pending public applications and walk-in registrations through enrollment, term-by-term clearance, graduation, or document release.",
            permissions: {
                allowed: [
                    "Search students by First/Middle/Last Name, Suffix, LRN, Student Number, or Email.",
                    "Create (NEW STUDENT) and edit full records across Profile, Academic, Family, and Requirements tabs.",
                    "Upload/replace/remove up to 6 digital requirement files (max 2MB each) and check physical hard-copy checkboxes (including SAF Annex E & F for G11/G12).",
                    "Update statuses (pending, enrolled, on hold, graduate, drop out, released, cleared, reset).",
                    "Generate and print official Legal-size Certificate of Registration (COR) PDFs.",
                    "Import bulk students via IMPORT STUDENTS (CSV) and soft-delete single or bulk records (up to 50 per batch).",
                ],
                restricted: [
                    "Cannot set a student to ENROLLED without an assigned Section, or if the assigned Section is already at full capacity.",
                    "Cannot set a student to GRADUATE unless their Grade Level is 12 AND Term is 3rd.",
                    "LRN (exact 12 digits), Email, and Student Number must be unique across active student records.",
                    deleteNote,
                ],
            },
            sections: [
                {
                    title: "Registration, Requirements & Auto Student Number",
                    icon: "bi-person-vcard-fill",
                    badge: "2MB FILE LIMIT",
                    bullets: [
                        {
                            label: "Auto Student Number (YY-NNNNN)",
                            text: "Leave Student Number blank during intake—SmartEnroll automatically generates a unique sequential number (e.g., 26-00001) once the student's status becomes ENROLLED.",
                        },
                        {
                            label: "Digital Uploads (Max 2MB per file)",
                            text: "PSA, Form 137, Good Moral, Diploma, and Report Card/Form 138 accept PDF/JPG/JPEG/PNG; 2x2 Photo accepts JPG/JPEG/PNG. Files are stored securely in private server storage accessed via temporary signed links, and editing a student's LRN keeps their folder synced automatically.",
                        },
                        {
                            label: "Hard-Copy Verification Checkboxes",
                            text: "Tracks physical submission of PSA, Form 137, Good Moral, Diploma, Report Card, 2x2 Photo, SAF Annex E & F (G11), and SAF Annex E & F (G12—audited for Grade 12 learners).",
                        },
                        {
                            label: "Automated Student Emails",
                            text: "Creating a student sends an application confirmation email; editing details or changing status (except Reset) sends a record update notification email listing old-vs-new changes.",
                        },
                    ],
                },
                {
                    title: "Student Statuses & 'CLEARED' Auto-Promotion Logic",
                    icon: "bi-arrow-repeat",
                    badge: "LIFECYCLE RULES",
                    table: {
                        headers: [
                            "Action / Status",
                            "System Behavior & Validation",
                        ],
                        rows: [
                            [
                                "PENDING",
                                "Default state for new public applications or learners awaiting section assignment.",
                            ],
                            [
                                "ENROLLED",
                                "Requires an assigned Section with open capacity (checked safely during save to prevent overbooking). Auto-generates Student Number if blank.",
                            ],
                            [
                                "ON HOLD / DROP OUT",
                                "Flags learners with pending issues or official withdrawal from the term.",
                            ],
                            [
                                "CLEARED (Auto-Promote)",
                                "Promotes automatically: G11 1st->2nd (Enrolled) | G11 2nd->3rd (Enrolled) | G11 3rd->G12 1st (Section cleared & set to PENDING for G12 sectioning) | G12 1st->2nd (Enrolled) | G12 2nd->3rd (Enrolled) | G12 3rd->GRADUATE.",
                            ],
                            [
                                "GRADUATE",
                                "Allowed strictly when Grade Level = 12 and Term = 3rd.",
                            ],
                            [
                                "RELEASED",
                                "Marks transferred-out/released learners and records your name and release timestamp.",
                            ],
                            [
                                "RESET",
                                "Reverts to the previous status without sending an email notification (clears release details if reverting from Released).",
                            ],
                        ],
                    },
                },
                {
                    title: "Certificate of Registration (COR) Printing",
                    icon: "bi-file-earmark-pdf-fill",
                    badge: "5-MIN SIGNED LINK",
                    steps: [
                        {
                            title: "Open COR Modal",
                            detail: "Click More Actions -> Print COR on a student row. Subjects matching the student's Strand (plus Core subjects), Grade Level, and Term preload alongside their 2x2 photo and default Assessment No. (HF-{YY}{Grade}{Term}{Last5Digits}).",
                        },
                        {
                            title: "Grade 12 — 3rd Term Exit Track Requirement",
                            detail: "For Grade 12 (3rd Term) students, you MUST select an Exit Category (Pursuing Higher Education, Pursuing Advance TVL, Work or Employment, or Start a Business). Selecting 'Pursuing Higher Education' also requires the Course field.",
                        },
                        {
                            title: "Generate Legal Portrait PDF",
                            detail: "Adjust subjects or fees if needed and click PRINT COR. SmartEnroll generates a temporary 5-minute signed Legal-size portrait PDF and logs the PDF export in Activity Logs.",
                        },
                    ],
                },
                {
                    title: "Bulk CSV Student Import",
                    icon: "bi-upload",
                    badge: "36 EXACT COLUMNS",
                    summary:
                        "Click IMPORT STUDENTS to upload a strictly .csv file (max 2MB). Imports run in a single atomic batch—if any row fails validation, the whole upload rolls back cleanly with the exact row number.",
                    bullets: [
                        {
                            label: "Required Exact Columns (36)",
                            text: "student_number, lrn, first_name, last_name, middle_name, suffix, email, contact_number, status, date_of_birth, gender, place_of_birth, citizenship, civil_status, religion, home_address, provincial_address, current_school_attended, strand_code, section_name, grade_level, term, school_year, learning_modality, general_average, employer_name, employer_contact, father_name, father_occupation, father_contact, mother_name, mother_occupation, mother_contact, guardian_name, guardian_occupation, guardian_contact.",
                        },
                        {
                            label: "Relational Cross-Checks",
                            text: "strand_code must exist in Strands. Any provided section_name must exist AND match both the row's grade_level and strand_code. Rows marked enrolled MUST include a valid section_name.",
                        },
                    ],
                },
            ],
            faqs: [
                {
                    q: "Why did marking a Grade 11 (3rd Term) student as CLEARED change their status to PENDING?",
                    a: "Moving to Grade 12 (1st Term) intentionally clears the old Grade 11 section so you can assign a valid Grade 12 section before setting the student to ENROLLED.",
                },
                {
                    q: "My COR link expired before I could print it—what should I do?",
                    a: "COR signed PDF links expire after 5 minutes for privacy. Re-open the student's COR Modal and click PRINT COR to generate a fresh link.",
                },
            ],
        },

        requests: {
            id: "requests",
            title: "Document Requests Management",
            shortTitle: "Requests",
            icon: "bi-envelope-paper-fill",
            route: `/${role}/requests`,
            accessBadge: "PROCESS, CLAIM/RELEASE & DELETE",
            tagline:
                "Evaluate incoming public document requests, record claimant details upon release, and send automatic email updates.",
            overview:
                "All document requests filed by verified students on the public website arrive here as PENDING for evaluation, release, and claimant tracking.",
            permissions: {
                allowed: [
                    "Search requests by Student Name, LRN, Student Number, Document Type, Purpose, Status, or Claimed By.",
                    "Inspect full request and learner metadata via View Request.",
                    "Update status to RELEASED (recording Claimed By), revert to PENDING, or RESET to previous status.",
                    "Soft-delete single requests or bulk-delete up to 50 requests per batch.",
                ],
                restricted: [
                    "Document requests are submitted by verified students on the public portal.",
                    "Bulk delete is capped at 50 requests per batch.",
                ],
            },
            sections: [
                {
                    title: "Processing & Releasing Document Requests",
                    icon: "bi-check2-square",
                    badge: "AUTO EMAIL",
                    steps: [
                        {
                            title: "Verify Request Details",
                            detail: "Click View Request to confirm the student's LRN, Strand, requested document type, and stated purpose.",
                        },
                        {
                            title: "Mark as Released & Record Claimant",
                            detail: "Open Actions -> Released, enter the Claimed By name (student or authorized representative) in the Claim modal, and click CONFIRM. SmartEnroll records the release and claim timestamps along with your account as processor, and sends an email update to the student.",
                        },
                        {
                            title: "Revert to Pending or Reset",
                            detail: "Setting back to Pending or using Reset clears the release, claim, and processor details. Reset restores the previous status without sending an email.",
                        },
                    ],
                },
            ],
            faqs: [
                {
                    q: "Does the student receive an email when I release their document?",
                    a: "Yes—Pending and Released updates automatically send a status notification email to the student (Reset does not send an email).",
                },
            ],
        },

        strands: {
            id: "strands",
            title: "Strand Management & Masterlists",
            shortTitle: "Strands",
            icon: "bi-diagram-3-fill",
            route: `/${role}/strands`,
            accessBadge: "CRUD + CSV & SIGNED PDF MASTERLIST",
            tagline:
                "Define Senior High School academic/TVL strands and export strand-wide enrolled masterlists.",
            overview:
                "Strands represent the SHS tracks offered by HFJLSJI (e.g., STEM, ABM, HUMSS, ICT). Creating, updating, or deleting a strand automatically refreshes the public strand list so the public website stays synced.",
            permissions: {
                allowed: [
                    "Search, create (NEW STRAND), edit, and soft-delete Strands (single or bulk up to 50).",
                    "Monitor live officially enrolled student counts per Strand card.",
                    "Export Enrolled Strand Masterlists as 32-column Excel-safe CSV (grouped by Section & Gender) or 30-minute signed PDF.",
                ],
                restricted: [
                    "Strand Code must be unique and at most 20 characters.",
                    "Masterlist exports include officially ENROLLED students only (blocked if no enrolled learners match).",
                ],
            },
            sections: [
                {
                    title: "Managing Strands & Exporting Masterlists",
                    icon: "bi-card-list",
                    steps: [
                        {
                            title: "Add or Edit a Strand",
                            detail: "Click NEW STRAND, provide a unique Code (max 20 chars) and full Description, and save.",
                        },
                        {
                            title: "Export Official Strand Roster",
                            detail: "Open a Strand's Masterlist modal to preview enrolled learners grouped by Section and Gender, then download the UTF-8 formula-sanitized CSV or 30-minute signed PDF.",
                        },
                    ],
                },
            ],
        },

        sections: {
            id: "sections",
            title: "Section Management & Capacity Tracking",
            shortTitle: "Sections",
            icon: "bi-grid-3x3-gap-fill",
            route: `/${role}/sections`,
            accessBadge: "CRUD + CAPACITY + MASTERLIST",
            tagline:
                "Maintain class sections, enforce slot capacities, and export official class rosters.",
            overview:
                "Each Section belongs to a specific Strand and Grade Level (11 or 12) with a strict slot capacity enforced automatically whenever students are marked ENROLLED.",
            permissions: {
                allowed: [
                    "Search, create (NEW SECTION), edit, and soft-delete Sections (single or bulk up to 50).",
                    "Monitor real-time enrolled headcount vs. capacity on every Section card.",
                    "Export Enrolled Section Masterlists in 32-column CSV (Male/Female split) or 30-minute signed PDF.",
                ],
                restricted: [
                    "Section Name must be unique (max 50 characters) with Capacity >= 1.",
                    "Only students with status = ENROLLED consume section slots; full sections block additional enrollments.",
                ],
            },
            sections: [
                {
                    title: "Capacity Rules & Class Masterlists",
                    icon: "bi-people-fill",
                    steps: [
                        {
                            title: "Create or Adjust Capacity",
                            detail: "Click NEW SECTION, set Section Name, Strand, Grade Level (11/12), and Capacity. Adjust Capacity later via EDIT if needed.",
                        },
                        {
                            title: "Export Class Roster",
                            detail: "Open the Section Masterlist modal to verify enrolled learners sorted by Gender and Last Name, then download CSV or 30-minute signed PDF.",
                        },
                    ],
                },
            ],
        },

        subjects: {
            id: "subjects",
            title: "Subject & Curriculum Management",
            shortTitle: "Subjects",
            icon: "bi-book-fill",
            route: `/${role}/subjects`,
            accessBadge: "CRUD + CSV IMPORT (MAX 2MB)",
            tagline:
                "Maintain SHS subject offerings per Strand, Grade Level, and Term—powering automatic COR subject suggestions.",
            overview:
                "Subjects configured here automatically populate the suggested subject list whenever you generate a student's Certificate of Registration (COR) for a matching Strand, Grade Level, and Term.",
            permissions: {
                allowed: [
                    "Search subjects by Code or Description and filter by Strand, Grade Level (11/12), and Term (1st/2nd/3rd).",
                    "Create (NEW SUBJECT), edit, and soft-delete subjects (single or bulk up to 50).",
                    "Bulk-import subjects via Import CSV (strictly .csv, max 2MB).",
                ],
                restricted: [
                    "Subject Code must be unique (max 20 characters).",
                    "CSV imports require exact headers: code, description, grade_level, term, strand_code—any invalid row rolls back the entire batch with the exact row number.",
                ],
            },
            sections: [
                {
                    title: "Manual Entry & Bulk CSV Import",
                    icon: "bi-file-earmark-spreadsheet-fill",
                    badge: "5 EXACT COLUMNS",
                    steps: [
                        {
                            title: "Add a Subject Manually",
                            detail: "Click NEW SUBJECT and fill in Code, Description, Strand, Grade Level (11 or 12), and Term (1st, 2nd, or 3rd).",
                        },
                        {
                            title: "Import Subjects via CSV",
                            detail: "Upload a .csv file (max 2MB) with columns code, description, grade_level, term, strand_code. Ensure every strand_code exists in Strands first.",
                        },
                    ],
                },
            ],
            faqs: [
                {
                    q: "Why didn't a subject appear automatically in a student's COR?",
                    a: "The COR generator matches subjects by the student's Strand (plus Core subjects shared across strands), Grade Level, and Term. Confirm all three fields match.",
                },
            ],
        },
    };
}
