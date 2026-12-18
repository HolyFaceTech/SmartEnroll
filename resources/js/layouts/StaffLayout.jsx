import React from "react";
import PortalLayout from "./PortalLayout";

const staffLinks = [
    { path: "/staff/dashboard", icon: "bi-speedometer2", label: "Dashboard" },
    {
        path: "/staff/students",
        icon: "bi-mortarboard-fill",
        label: "Students",
        indicatorKey: "students",
    },
    { path: "/staff/keeps", icon: "bi-archive-fill", label: "Keeps" },
    {
        path: "/staff/requests",
        icon: "bi-envelope-paper-fill",
        label: "Requests",
        indicatorKey: "requests",
    },
    { path: "/staff/strands", icon: "bi-diagram-3-fill", label: "Strands" },
    {
        path: "/staff/sections",
        icon: "bi-grid-3x3-gap-fill",
        label: "Sections",
    },
    { path: "/staff/subjects", icon: "bi-book-fill", label: "Subjects" },
    {
        path: "/staff/reports",
        icon: "bi-file-earmark-bar-graph-fill",
        label: "Reports",
    },
    {
        path: "/staff/recycle-bin",
        icon: "bi-trash-fill",
        label: "Recycle Bin",
    },
];

export default function StaffLayout() {
    return (
        <PortalLayout
            portalTitle="Staff Portal"
            homePath="/staff/dashboard"
            navLinks={staffLinks}
            activityLogPath="/staff/activity-logs"
            helpPath="/staff/help"
            defaultUser={{
                name: "Staff User",
                email: "staff@test.com",
                role: "Staff",
            }}
            checkMaintenance={true}
        />
    );
}
