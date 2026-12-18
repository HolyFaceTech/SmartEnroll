import React from "react";
import PortalLayout from "./PortalLayout";

const adminLinks = [
    { path: "/admin/dashboard", icon: "bi-speedometer2", label: "Dashboard" },
    { path: "/admin/users", icon: "bi-people-fill", label: "Users" },
    { path: "/admin/keeps", icon: "bi-archive-fill", label: "Keeps" },
    {
        path: "/admin/reports",
        icon: "bi-file-earmark-bar-graph-fill",
        label: "Reports",
    },
    {
        path: "/admin/backup",
        icon: "bi-cloud-arrow-down-fill",
        label: "Back up",
        indicatorKey: "backup",
    },
    {
        path: "/admin/system-status",
        icon: "bi-cpu-fill",
        label: "System Status",
        indicatorKey: "system_status",
    },
    {
        path: "/admin/recycle-bin",
        icon: "bi-trash-fill",
        label: "Recycle Bin",
        indicatorKey: "recycle_bin",
    },
];

export default function AdminLayout() {
    return (
        <PortalLayout
            portalTitle="Admin Portal"
            homePath="/admin/dashboard"
            navLinks={adminLinks}
            activityLogPath="/admin/activity-logs"
            activityLogIndicatorKey="activity_logs"
            helpPath="/admin/help"
            defaultUser={{
                name: "Admin User",
                email: "admin@test.com",
                role: "Administrator",
            }}
            checkMaintenance={false}
        />
    );
}
