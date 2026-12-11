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
            "Keeps is the centralized digital storage browser for student requirement uploads stored under storage/app/public/students/{lrn}. You can inspect individual folders, filter files, export bundled ZIP archives, and clean up corrupted or invalid uploads.",
        permissions: {
            allowed: [
                "Search student folders by First/Middle/Last Name, Suffix, LRN, or Student Number.",
                "Inspect up to 6 digital requirement files inside each student folder and filter by category or filename.",
                "Select one or multiple files and download them as a bundled ZIP archive ({lrn}_files_{timestamp}.zip).",
                "Delete single or multiple physical files from a student folder (also clears the database file reference).",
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
                        "Category Label",
                        "DB Slot Key",
                        "Accepted Format",
                    ],
                    rows: [
                        ["PSA", "psa", "PDF, JPG, JPEG, PNG"],
                        ["FORM 137", "form_137", "PDF, JPG, JPEG, PNG"],
                        ["GOOD MORAL", "good_moral", "PDF, JPG, JPEG, PNG"],
                        ["DIPLOMA", "diploma", "PDF, JPG, JPEG, PNG"],
                        ["FORM 138", "form_138", "PDF, JPG, JPEG, PNG"],
                        ["PHOTO 2X2", "photo_2x2", "JPG, JPEG, PNG"],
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
                        detail: "Select the files you need and click Download ZIP. SmartEnroll strips internal timestamp prefixes from filenames, packages the archive, logs an export_zip activity, and deletes the temporary server ZIP after download.",
                    },
                    {
                        title: "Delete Physical Files",
                        detail: "Select erroneous or obsolete files and confirm deletion. This unlinks the physical file from disk, resets its student_requirements column to null, and records a delete or bulk_delete entry in Activity Logs.",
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
