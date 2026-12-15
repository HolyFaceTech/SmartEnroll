import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import axios from "axios";
import Toast from "../../utils/toast";
import Loading from "../../utils/Loading";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DashboardFilterBar, {
    getPresetRange,
} from "../../components/dashboard/DashboardFilterBar";
import KpiCardGrid from "../../components/dashboard/KpiCardGrid";
import {
    DashboardEmptyNotice,
    DashboardErrorBanner,
} from "../../components/dashboard/DashboardEmptyErrorState";
import SharedChartsRow from "../../components/dashboard/SharedChartsRow";
import ManagementAnalyticsSection from "../../components/dashboard/ManagementAnalyticsSection";
import UserProductivitySection from "../../components/dashboard/UserProductivitySection";
import SystemGovernanceSection from "../../components/dashboard/SystemGovernanceSection";
import ActionableQueuesCard from "../../components/dashboard/ActionableQueuesCard";
import RecentActivityFeed from "../../components/dashboard/RecentActivityFeed";
import ConfirmationModal from "../../components/shared/ConfirmationModal";

const getStoredRole = () => {
    try {
        const raw =
            localStorage.getItem("user") || sessionStorage.getItem("user");
        return raw ? String(JSON.parse(raw)?.role || "").toLowerCase() : "";
    } catch {
        return "";
    }
};

export default function Dashboard({ title = "Analytics Dashboard" }) {
    const storedRole = useMemo(() => getStoredRole(), []);

    const [meta, setMeta] = useState(null);
    const [overview, setOverview] = useState(null);
    const [metaLoading, setMetaLoading] = useState(true);
    const [overviewLoading, setOverviewLoading] = useState(false);
    const [error, setError] = useState(null);
    const [datePreset, setDatePreset] = useState("30d");
    const [showResetConfirm, setShowResetConfirm] = useState(false);

    const defaultRange = useMemo(() => getPresetRange("30d"), []);
    const [filters, setFilters] = useState({
        school_year: "",
        term: "all",
        grade_level: "all",
        strand_id: "all",
        start_date: defaultRange.start_date,
        end_date: defaultRange.end_date,
    });

    const abortRef = useRef(null);

    const activeRole = overview?.meta?.role || meta?.role || storedRole;
    const capabilities = meta?.capabilities || {};

    const fetchMeta = useCallback(async () => {
        setMetaLoading(true);
        setError(null);
        try {
            const res = await axios.get("/api/dashboard/meta");
            setMeta(res.data);

            setFilters((prev) => ({
                ...prev,
                school_year:
                    prev.school_year || res.data.default_school_year || "",
            }));
        } catch (err) {
            const msg =
                err.response?.data?.message ||
                "Failed to load dashboard metadata.";
            setError(msg);
            Toast.error("Dashboard Error", msg);
        } finally {
            setMetaLoading(false);
        }
    }, []);

    const fetchOverview = useCallback(
        async (targetFilters, forceRefresh = false) => {
            if (!targetFilters.school_year) return;

            if (abortRef.current) {
                abortRef.current.abort();
            }
            const controller = new AbortController();
            abortRef.current = controller;

            setOverviewLoading(true);
            setError(null);

            try {
                const params = {
                    school_year: targetFilters.school_year,
                    term: targetFilters.term,
                    grade_level: targetFilters.grade_level,
                    ...(targetFilters.strand_id &&
                    targetFilters.strand_id !== "all"
                        ? { strand_id: targetFilters.strand_id }
                        : {}),
                    start_date: targetFilters.start_date,
                    end_date: targetFilters.end_date,
                    ...(forceRefresh ? { force_refresh: 1 } : {}),
                };

                const res = await axios.get("/api/dashboard/overview", {
                    params,
                    signal: controller.signal,
                });

                setOverview(res.data);

                if (forceRefresh) {
                    Toast.info("Dashboard data refreshed.");
                }
            } catch (err) {
                if (axios.isCancel(err) || err.code === "ERR_CANCELED") {
                    return;
                }
                const msg =
                    err.response?.data?.message ||
                    "Failed to load dashboard analytics.";
                setError(msg);
                Toast.error("Analytics Error", msg);
            } finally {
                if (!controller.signal.aborted) {
                    setOverviewLoading(false);
                }
            }
        },
        [],
    );

    useEffect(() => {
        fetchMeta();

        const handleSettingsUpdated = () => {
            fetchMeta();
        };
        window.addEventListener("settings-updated", handleSettingsUpdated);
        return () => {
            window.removeEventListener(
                "settings-updated",
                handleSettingsUpdated,
            );
            if (abortRef.current) {
                abortRef.current.abort();
            }
        };
    }, [fetchMeta]);

    useEffect(() => {
        if (!meta || !filters.school_year) return;
        fetchOverview(filters, false);
    }, [meta, filters, fetchOverview]);

    const handleFilterChange = (key, value) => {
        setFilters((prev) => ({ ...prev, [key]: value }));
    };

    const handlePresetChange = (preset, range = null) => {
        setDatePreset(preset);
        if (range) {
            setFilters((prev) => ({
                ...prev,
                start_date: range.start_date,
                end_date: range.end_date,
            }));
        }
    };

    const handleCustomDateApply = (range) => {
        setFilters((prev) => ({
            ...prev,
            start_date: range.start_date,
            end_date: range.end_date,
        }));
    };

    const handleResetFilters = () => {
        setShowResetConfirm(true);
    };

    const executeResetFilters = () => {
        setShowResetConfirm(false);
        const freshRange = getPresetRange("30d", meta?.active_setting);
        setDatePreset("30d");
        setFilters({
            school_year: meta?.default_school_year || "",
            term: "all",
            grade_level: "all",
            strand_id: "all",
            start_date: freshRange.start_date,
            end_date: freshRange.end_date,
        });
        Toast.info("Dashboard filters reset to default.");
    };

    const handleRefresh = () => {
        if (!meta) {
            fetchMeta();
            return;
        }
        fetchOverview(filters, true);
    };

    const totalInScope = overview?.shared?.kpis?.total_students_in_scope ?? 0;

    return (
        <div className="container-fluid fade-in mb-5">
            <DashboardHeader
                title={title}
                role={activeRole}
                enrollmentWindow={overview?.meta?.enrollment_window}
                generatedAt={overview?.meta?.generated_at}
                isRefreshing={overviewLoading}
                canManageSettings={Boolean(capabilities.can_manage_settings)}
                onRefresh={handleRefresh}
            />

            {meta && (
                <DashboardFilterBar
                    meta={meta}
                    filters={filters}
                    datePreset={datePreset}
                    onFilterChange={handleFilterChange}
                    onPresetChange={handlePresetChange}
                    onCustomDateApply={handleCustomDateApply}
                    onReset={handleResetFilters}
                />
            )}

            {error && (
                <DashboardErrorBanner message={error} onRetry={handleRefresh} />
            )}

            {overview && (
                <div>
                    {totalInScope === 0 && (
                        <DashboardEmptyNotice
                            schoolYear={
                                overview.meta?.filters_applied?.school_year
                            }
                            onResetFilters={handleResetFilters}
                        />
                    )}

                    {/* Shared KPI Cards (Admin, Head, Staff) */}
                    <KpiCardGrid
                        kpis={overview.shared?.kpis}
                        role={activeRole}
                        capabilities={capabilities}
                    />

                    {/* Shared Charts (Admin, Head, Staff) */}
                    <SharedChartsRow
                        charts={overview.shared?.charts}
                        schoolYear={overview.meta?.filters_applied?.school_year}
                    />

                    {/* Executive & Academic Profile Charts (Admin & Head Only) */}
                    {Boolean(capabilities.can_view_management) &&
                        overview.management && (
                            <ManagementAnalyticsSection
                                management={overview.management}
                                dateRange={{
                                    start_date:
                                        overview.meta?.filters_applied
                                            ?.start_date,
                                    end_date:
                                        overview.meta?.filters_applied
                                            ?.end_date,
                                }}
                            />
                        )}

                    {/* Personnel Audit & Productivity (Admin & Head Only) */}
                    {Boolean(capabilities.can_view_management) &&
                        overview.management && (
                            <UserProductivitySection
                                management={overview.management}
                                role={activeRole}
                                dateRange={{
                                    start_date:
                                        overview.meta?.filters_applied
                                            ?.start_date,
                                    end_date:
                                        overview.meta?.filters_applied
                                            ?.end_date,
                                }}
                            />
                        )}

                    {/* System Governance, Infrastructure & Recycle Bin (Admin Only) */}
                    {Boolean(capabilities.can_view_governance) &&
                        overview.system_governance && (
                            <SystemGovernanceSection
                                governance={overview.system_governance}
                            />
                        )}

                    {/* Actionable Operational Queues + Recent Activity Feed (All Roles) */}
                    <section
                        className="mb-2"
                        aria-label="Operational Queues and Recent Activity"
                    >
                        <div className="row g-4">
                            <div className="col-12 col-xl-7">
                                <ActionableQueuesCard
                                    queues={overview.shared?.queues}
                                    role={activeRole}
                                    capabilities={capabilities}
                                />
                            </div>
                            <div className="col-12 col-xl-5">
                                <RecentActivityFeed
                                    activities={
                                        overview.shared?.recent_activity
                                    }
                                    role={activeRole}
                                />
                            </div>
                        </div>
                    </section>
                </div>
            )}

            <ConfirmationModal
                show={showResetConfirm}
                title="RESET DASHBOARD FILTERS?"
                message="Are you sure you want to reset all global filters and date range back to default?"
                confirmText="YES, RESET FILTERS"
                confirmColor="#3F9AAE"
                iconClass="bi-arrow-counterclockwise"
                onCancel={() => setShowResetConfirm(false)}
                onConfirm={executeResetFilters}
            />

            <Loading
                show={metaLoading || overviewLoading}
                message="LOADING DASHBOARD..."
            />
        </div>
    );
}
