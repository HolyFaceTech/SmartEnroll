import React from "react";
import PortalLayout from "./PortalLayout";
import AdminHelpModal from "../components/help/AdminHelpModal";

const headLinks = [
    { path: "/head/dashboard", icon: "bi-speedometer2", label: "Dashboard" },
    { path: "/head/users", icon: "bi-people-fill", label: "Users" },
    { path: "/head/students", icon: "bi-mortarboard-fill", label: "Students" },
    { path: "/head/keeps", icon: "bi-archive-fill", label: "Keeps" },
    {
        path: "/head/requests",
        icon: "bi-envelope-paper-fill",
        label: "Requests",
    },
    { path: "/head/strands", icon: "bi-diagram-3-fill", label: "Strands" },
    { path: "/head/sections", icon: "bi-grid-3x3-gap-fill", label: "Sections" },
    { path: "/head/subjects", icon: "bi-book-fill", label: "Subjects" },
    {
        path: "/head/reports",
        icon: "bi-file-earmark-bar-graph-fill",
        label: "Reports",
    },
    { path: "/head/settings", icon: "bi-gear-fill", label: "Settings" },
    {
        path: "/head/recycle-bin",
        icon: "bi-trash-fill",
        label: "Recycle Bin",
    },
];

export default function HeadLayout() {
    return (
        <PortalLayout
            portalTitle="Head Portal"
            homePath="/head/dashboard"
            navLinks={headLinks}
            activityLogPath="/head/activity-logs"
            defaultUser={{
                name: "Head User",
                email: "head@test.com",
                role: "Head",
            }}
            checkMaintenance={true}
            HelpModalComponent={AdminHelpModal}
        />
    );
}
