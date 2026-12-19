export function buildKeepsModule(role) {
    const isAdmin = role === "admin";
    const uploadNote = isAdmin
        ? "Uploading new student requirement files or checking physical hard-copy boxes is done in the Students module (Head/Staff portals)."
        : "Uploading new files or checking physical hard-copy checkboxes is performed inside the Students module (Edit Student -> Requirements).";

    const backupTip = isAdmin
        ? "Create a Files or Full System Backup first before bulk cleanup."
        : "Removed files cannot be restored from the Recycle Bin—coordinate with an Administrator for Files/Full Backup recovery or re-upload the file via the Students module.";

    return {
        id: "keeps",
        title: "Keeps (Student Digital File Vault)",
        shortTitle: "Keeps",
        icon: "bi-archive-fill",
        route: `/${role}/keeps`,
        accessBadge: "VIEW, ZIP DOWNLOAD & FILE DELETE",
        tagline:
            "Browse per-student requirement folders, download bundled ZIP archives, and remove obsolete uploads.",
        overview:
            "Keeps is the centralized digital storage browser for student requirement uploads kept in private server storage. Files are accessed through temporary signed links so you can safely inspect individual folders, filter files, export bundled ZIP archives, and clean up corrupted or invalid uploads.",
        permissions: {
            allowed: [
                "Search student folders by First/Middle/Last Name, Suffix, LRN, or Student Number.",
                "Inspect up to 6 digital requirement files inside each student folder and filter by category or filename.",
                "Select one or multiple files and download them as a bundled ZIP archive.",
                "Delete single or multiple physical files from a student folder (also clears the linked requirement slot).",
            ],
            restricted: [
                uploadNote,
                "Deleting files in Keeps is immediate and permanent—deleted files do NOT go to the Recycle Bin.",
            ],
        },
        sections: [
            {
                title: "Supported Requirement File Slots",
                icon: "bi-folder2-open",
                badge: "6 FILE SLOTS",
                table: {
                    headers: [
                        "Requirement Category",
                        "Accepted Format",
                        "Max File Size",
                    ],
                    rows: [
                        [
                            "PSA Birth Certificate",
                            "PDF, JPG, JPEG, PNG",
                            "2 MB",
                        ],
                        ["Form 137 / SF10", "PDF, JPG, JPEG, PNG", "2 MB"],
                        [
                            "Certificate of Good Moral",
                            "PDF, JPG, JPEG, PNG",
                            "2 MB",
                        ],
                        [
                            "Grade 10 Diploma / Completion",
                            "PDF, JPG, JPEG, PNG",
                            "2 MB",
                        ],
                        [
                            "Report Card (Form 138)",
                            "PDF, JPG, JPEG, PNG",
                            "2 MB",
                        ],
                        ["2x2 Photo", "JPG, JPEG, PNG", "2 MB"],
                    ],
                },
            },
            {
                title: "Downloading ZIP Archives & Deleting Files",
                icon: "bi-file-earmark-zip-fill",
                steps: [
                    {
                        title: "Open a Student Folder",
                        detail: "Search for the student by name, LRN, or student number and click OPEN FOLDER.",
                    },
                    {
                        title: "Download as ZIP",
                        detail: "Select the files you need and click Download ZIP. SmartEnroll packages clean filenames into a single archive, logs the export in Activity Logs, and removes temporary staging files after download.",
                    },
                    {
                        title: "Delete Physical Files",
                        detail: "Select erroneous or obsolete files and confirm deletion. This permanently removes the file from private storage, clears the student's digital upload slot, and records the action in Activity Logs.",
                    },
                ],
                callouts: [
                    {
                        type: "warning",
                        title: "Permanent File Removal",
                        text: `Unlike soft-deleted student records, deleting files inside Keeps immediately removes the physical file from server storage. ${backupTip}`,
                    },
                ],
            },
        ],
        faqs: [
            {
                q: "Why does a student folder show 'NO FILES FOUND'?",
                a: "Either the student has not uploaded digital copies yet (only hard copies submitted), or their files were previously removed from Keeps or Student Edit.",
            },
            ...(!isAdmin
                ? [
                      {
                          q: "Where do I upload a missing PSA or 2x2 Photo if a student's Keeps folder is empty?",
                          a: "Open the Students module, locate the learner, click Edit Student, upload the file (max 2MB) under Requirements, and save—it will immediately appear in Keeps.",
                      },
                  ]
                : []),
        ],
    };
}
