import React, { useEffect, useState, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import Toast from "../../utils/toast";
import BackupModal from "../../components/system/BackupModal";
import BackupViewModal from "../../components/system/BackupViewModal";
import ConfirmationModal from "../../components/shared/ConfirmationModal";
import Loading from "../../utils/Loading";

const BULK_DELETE_LIMIT = 50;
const PRUNE_KEEP_LATEST = 5;
const BACKUP_REQUEST_TIMEOUT = 300000;

const TABLE_ACTION_BTN_STYLE = {
    width: "35px",
    height: "35px",
    transition: "all 0.2s ease-in-out",
    boxShadow: "2px 2px 0 #000",
};

const formatBytes = (bytes) => {
    const num = Number(bytes || 0);
    if (num <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const power = Math.min(
        Math.floor(Math.log(num) / Math.log(1024)),
        units.length - 1,
    );
    return `${(num / 1024 ** power).toFixed(power === 0 ? 0 : 2)} ${units[power]}`;
};

const formatFullName = (user) => {
    if (!user) return "Deleted User";

    const first = user.first_name ? String(user.first_name).trim() : "";
    const middleRaw = user.middle_name ? String(user.middle_name).trim() : "";
    const middleInitial = middleRaw ? `${middleRaw[0].toUpperCase()}.` : "";
    const last = user.last_name ? String(user.last_name).trim() : "";
    const suffix = user.suffix ? String(user.suffix).trim() : "";

    const fullName = [first, middleInitial, last, suffix]
        .filter(Boolean)
        .join(" ");

    return fullName || "Deleted User";
};

const getTypeBadgeClass = (type) => {
    switch (type?.toLowerCase()) {
        case "full":
            return "bg-primary text-white";
        case "database":
            return "bg-danger text-white";
        case "files":
            return "bg-warning text-dark";
        default:
            return "bg-secondary text-white";
    }
};

export default function Backup() {
    const [backups, setBackups] = useState([]);
    const [summary, setSummary] = useState({
        total_backups: 0,
        full_count: 0,
        database_count: 0,
        files_count: 0,
        total_size_bytes: 0,
        last_backup_at: null,
        latest_backup: null,
    });
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [typeFilter, setTypeFilter] = useState("");

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [totalBackups, setTotalBackups] = useState(0);
    const [fromItem, setFromItem] = useState(0);
    const [toItem, setToItem] = useState(0);
    const [lastPage, setLastPage] = useState(1);

    const [showCreateModal, setShowCreateModal] = useState(false);
    const [viewModalState, setViewModalState] = useState({
        show: false,
        data: null,
    });

    const [confirmConfig, setConfirmConfig] = useState({ show: false });
    const [selectedIds, setSelectedIds] = useState([]);

    const [actionLoading, setActionLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState("FETCHING BACKUPS...");

    const isFirstFetchRef = useRef(true);
    const abortControllerRef = useRef(null);

    const fetchBackups = useCallback(async () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
        const controller = new AbortController();
        abortControllerRef.current = controller;

        setLoadingMessage("FETCHING BACKUPS...");
        setLoading(true);
        try {
            const res = await axios.get("/api/backups", {
                params: {
                    search: searchTerm,
                    type: typeFilter || undefined,
                    page: currentPage,
                    per_page: itemsPerPage,
                },
                signal: controller.signal,
            });
            setBackups(res.data.data || []);
            setTotalBackups(res.data.total || 0);
            setFromItem(res.data.from || 0);
            setToItem(res.data.to || 0);
            setLastPage(res.data.last_page || 1);

            if (res.data.summary) {
                setSummary(res.data.summary);
            }
        } catch (error) {
            if (axios.isCancel(error) || error.code === "ERR_CANCELED") return;
            Toast.fire({
                icon: "error",
                title:
                    error.response?.data?.message ||
                    "Failed to load system backups.",
            });
        } finally {
            if (!controller.signal.aborted) {
                setLoading(false);
            }
        }
    }, [searchTerm, typeFilter, currentPage, itemsPerPage]);

    useEffect(() => {
        setSelectedIds([]);

        if (isFirstFetchRef.current) {
            isFirstFetchRef.current = false;
            fetchBackups();
            return;
        }

        const delayDebounceFn = setTimeout(() => {
            fetchBackups();
        }, 400);

        return () => clearTimeout(delayDebounceFn);
    }, [fetchBackups]);

    useEffect(() => {
        return () => {
            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
            }
        };
    }, []);

    const handleTypeFilterChange = (e) => {
        setTypeFilter(e.target.value);
        setCurrentPage(1);
        setSelectedIds([]);
    };

    const handleDownload = async (backupRecord) => {
        if (!backupRecord.file_exists) {
            Toast.fire({
                icon: "warning",
                title: "Backup file is missing from server storage.",
            });
            return;
        }

        setActionLoading(true);
        setLoadingMessage("PREPARING DOWNLOAD...");
        try {
            const res = await axios.post(
                `/api/backups/${backupRecord.id}/download-url`,
            );
            const downloadUrl = res.data?.url;

            if (!downloadUrl) {
                throw new Error("Missing download URL.");
            }

            const link = document.createElement("a");
            link.href = downloadUrl;
            link.setAttribute(
                "download",
                res.data.filename || backupRecord.filename,
            );
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            Toast.fire({
                icon: "success",
                title: "Backup download started.",
            });
        } catch (error) {
            Toast.fire({
                icon: "error",
                title:
                    error.response?.data?.message ||
                    "Failed to prepare backup download.",
            });
        } finally {
            setActionLoading(false);
        }
    };

    const handleRequestCreate = ({ type, notes }) => {
        setShowCreateModal(false);
        const scopeLabel =
            type === "full"
                ? "FULL BACKUP (DB + FILES)"
                : type === "database"
                  ? "DATABASE ONLY"
                  : "STORED FILES ONLY";

        setConfirmConfig({
            show: true,
            type: "create_backup",
            payload: { type, notes },
            title: "CREATE SYSTEM BACKUP?",
            message: (
                <>
                    Generate a new{" "}
                    <strong className="text-uppercase border-bottom border-dark pb-1">
                        {scopeLabel}
                    </strong>{" "}
                    archive now?
                    <div className="small text-muted mt-3 border-top border-dark pt-2">
                        Please keep this page open until the archive finishes
                        generating.
                    </div>
                </>
            ),
            confirmText: "YES, CREATE BACKUP",
            confirmColor: "#79C9C5",
            iconClass: "bi-cloud-arrow-down-fill",
        });
    };

    const handleActionClick = (actionType, backupData = null) => {
        if (actionType === "delete_single") {
            setConfirmConfig({
                show: true,
                type: "single_delete",
                payload: backupData.id,
                title: "DELETE BACKUP?",
                message: (
                    <>
                        This will permanently remove the archive file from the
                        server. Delete <br />
                        <strong className="text-break">
                            {backupData.filename}
                        </strong>
                        ?
                    </>
                ),
                confirmText: "YES, DELETE IT",
                confirmColor: "#F96E5B",
                iconClass: "bi-trash-fill",
            });
        } else if (actionType === "delete_bulk") {
            const recordText = selectedIds.length > 1 ? "BACKUPS" : "BACKUP";
            setConfirmConfig({
                show: true,
                type: "bulk_delete",
                payload: selectedIds,
                title: `DELETE ${selectedIds.length} ${recordText}?`,
                message:
                    "Selected backup archives will be permanently deleted from server storage. Proceed?",
                confirmText: "YES, DELETE THEM",
                confirmColor: "#F96E5B",
                iconClass: "bi-trash-fill",
            });
        } else if (actionType === "prune") {
            setConfirmConfig({
                show: true,
                type: "prune_backups",
                payload: { keep_latest: PRUNE_KEEP_LATEST },
                title: "PRUNE OLDER BACKUPS?",
                message: (
                    <>
                        Keep only the latest{" "}
                        <strong>{PRUNE_KEEP_LATEST}</strong> backups and
                        permanently delete all older archive files from disk?
                    </>
                ),
                confirmText: "YES, PRUNE OLD",
                confirmColor: "#F4D03F",
                iconClass: "bi-stars",
            });
        } else if (actionType === "download") {
            if (!backupData?.file_exists) {
                Toast.fire({
                    icon: "warning",
                    title: "Backup file is missing from server storage.",
                });
                return;
            }

            setConfirmConfig({
                show: true,
                type: "download_backup",
                payload: backupData,
                title: "DOWNLOAD BACKUP?",
                message: (
                    <>
                        Are you sure you want to download <br />
                        <strong className="text-break">
                            {backupData.filename}
                        </strong>{" "}
                        (
                        <strong>
                            {backupData.formatted_size ||
                                formatBytes(backupData.size_bytes)}
                        </strong>
                        )?
                        <div className="small text-muted mt-3 border-top border-dark pt-2">
                            This archive contains sensitive system data. Store
                            it in a secure location.
                        </div>
                    </>
                ),
                confirmText: "YES, DOWNLOAD IT",
                confirmColor: "#79C9C5",
                iconClass: "bi-download",
            });
        }
    };

    const handleConfirmAction = async () => {
        const { type, payload } = confirmConfig;
        setConfirmConfig({ show: false });
        if (type === "download_backup") {
            await handleDownload(payload);
            return;
        }

        setActionLoading(true);
        if (type === "create_backup") {
            setLoadingMessage("GENERATING SYSTEM BACKUP...");
        } else if (type === "single_delete") {
            setLoadingMessage("DELETING BACKUP...");
        } else if (type === "bulk_delete") {
            setLoadingMessage("DELETING SELECTED BACKUPS...");
        } else if (type === "prune_backups") {
            setLoadingMessage("PRUNING OLDER BACKUPS...");
        }

        try {
            if (type === "create_backup") {
                const res = await axios.post("/api/backups", payload, {
                    timeout: BACKUP_REQUEST_TIMEOUT,
                });
                Toast.fire({
                    icon: "success",
                    title:
                        res.data?.message ||
                        "System backup created successfully!",
                });
                setCurrentPage(1);
            } else if (type === "single_delete") {
                const res = await axios.delete(`/api/backups/${payload}`);
                Toast.fire({
                    icon: "success",
                    title:
                        res.data?.message ||
                        "System backup deleted successfully.",
                });
            } else if (type === "bulk_delete") {
                const res = await axios.post("/api/backups/bulk-delete", {
                    ids: payload,
                });
                setSelectedIds([]);
                Toast.fire({ icon: "success", title: res.data.message });
            } else if (type === "prune_backups") {
                const res = await axios.post("/api/backups/prune", payload);
                setSelectedIds([]);
                Toast.fire({ icon: "success", title: res.data.message });
            }

            await fetchBackups();
        } catch (error) {
            const status = error.response?.status;
            const serverMsg = error.response?.data?.message;

            if (error.code === "ECONNABORTED") {
                Toast.fire({
                    icon: "warning",
                    title: "Backup request timed out. Refresh the list to verify if the archive completed.",
                });
            } else if (status === 409) {
                Toast.fire({
                    icon: "warning",
                    title:
                        serverMsg ||
                        "Another backup is currently running. Please wait.",
                });
            } else if (status === 422 && error.response?.data?.errors) {
                const firstErr = Object.values(
                    error.response.data.errors,
                )[0]?.[0];
                Toast.fire({
                    icon: "warning",
                    title: firstErr || serverMsg || "Invalid input provided.",
                });
            } else if (status === 429) {
                Toast.fire({
                    icon: "warning",
                    title:
                        serverMsg ||
                        "Too many requests. Please wait a moment before trying again.",
                });
            } else {
                Toast.fire({
                    icon: "error",
                    title: serverMsg || "Action failed. Please try again.",
                });
            }
        } finally {
            setActionLoading(false);
        }
    };

    const handleSelectAll = (e) => {
        if (e.target.checked) {
            const idsToSelect = backups
                .slice(0, BULK_DELETE_LIMIT)
                .map((b) => b.id);
            setSelectedIds(idsToSelect);
            if (backups.length > BULK_DELETE_LIMIT) {
                Toast.fire({
                    icon: "info",
                    title: `Selection limited to ${BULK_DELETE_LIMIT} backups only for bulk delete.`,
                });
            }
        } else {
            setSelectedIds([]);
        }
    };

    const handleSelectOne = (e, id) => {
        if (e.target.checked) {
            if (selectedIds.length >= BULK_DELETE_LIMIT) {
                Toast.fire({
                    icon: "warning",
                    title: `Limit reached! You can only select up to ${BULK_DELETE_LIMIT} backups at a time.`,
                });
                return;
            }
            setSelectedIds([...selectedIds, id]);
        } else {
            setSelectedIds(selectedIds.filter((itemId) => itemId !== id));
        }
    };

    const canPrune = summary.total_backups > PRUNE_KEEP_LATEST;
    const avgArchiveBytes =
        summary.total_backups > 0
            ? Math.round(summary.total_size_bytes / summary.total_backups)
            : 0;
    const latestBackup = summary.latest_backup;

    return (
        <>
            <div className="container-fluid fade-in mb-5">
                <div
                    className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4 pb-3"
                    style={{ borderBottom: "2px solid black" }}
                >
                    <div>
                        <h2
                            className="fw-bold text-dark mb-0 font-monospace text-uppercase"
                            style={{ textShadow: "2px 2px 0 #fff" }}
                        >
                            SYSTEM BACKUPS
                        </h2>
                        <p className="text-muted small mb-0 font-monospace">
                            Create, inspect, download &amp; manage on-demand
                            database and file archives
                        </p>
                    </div>

                    <div className="d-flex flex-wrap gap-2">
                        {selectedIds.length > 0 && (
                            <button
                                className="btn btn-danger btn-press-retro border-2 border-dark fw-bold px-4 py-2 d-flex align-items-center justify-content-center gap-2 text-dark font-monospace"
                                style={{ backgroundColor: "#F96E5B" }}
                                onClick={() => handleActionClick("delete_bulk")}
                                disabled={actionLoading}
                                title="Delete Backup"
                            >
                                <i className="bi bi-trash-fill"></i> DELETE (
                                {selectedIds.length})
                            </button>
                        )}

                        {canPrune && (
                            <button
                                className="btn btn-press-retro border-2 border-dark fw-bold px-4 py-2 d-flex align-items-center justify-content-center gap-2 text-dark font-monospace"
                                style={{ backgroundColor: "#F4D03F" }}
                                onClick={() => handleActionClick("prune")}
                                disabled={actionLoading}
                                title={`Keep latest ${PRUNE_KEEP_LATEST} backups and delete older archives`}
                            >
                                <i className="bi bi-stars"></i> PRUNE OLD
                            </button>
                        )}

                        <button
                            className="btn btn-retro btn-press-retro border-2 border-dark fw-bold px-4 py-2 d-flex align-items-center justify-content-center gap-2 text-dark font-monospace"
                            onClick={() => setShowCreateModal(true)}
                            disabled={actionLoading}
                            title="Add Backup"
                        >
                            <i className="bi bi-cloud-plus-fill"></i> NEW BACKUP
                        </button>
                    </div>
                </div>

                <div className="row g-3 mb-4">
                    <div className="col-md-4">
                        <div className="card-retro bg-white p-3 h-100 d-flex flex-column justify-content-between font-monospace">
                            <div className="d-flex justify-content-between align-items-start gap-2">
                                <div className="min-w-0">
                                    <span
                                        className="small text-muted fw-bold text-uppercase d-block"
                                        style={{ letterSpacing: "0.5px" }}
                                    >
                                        Total Archives
                                    </span>
                                    <div className="fs-2 fw-bold text-dark lh-sm my-1">
                                        {summary.total_backups}
                                    </div>
                                    <div className="small text-muted">
                                        Full: {summary.full_count} &bull; DB:{" "}
                                        {summary.database_count} &bull; Files:{" "}
                                        {summary.files_count}
                                    </div>
                                </div>
                                <span
                                    className="d-inline-flex align-items-center justify-content-center border border-2 border-dark text-white flex-shrink-0"
                                    style={{
                                        width: "46px",
                                        height: "46px",
                                        borderRadius: "8px",
                                        backgroundColor: "#3F9AAE",
                                        boxShadow: "2px 2px 0 #000",
                                    }}
                                >
                                    <i className="bi bi-archive-fill fs-5"></i>
                                </span>
                            </div>

                            <hr className="border-dark opacity-100 my-3" />

                            <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
                                <span
                                    className="badge rounded-0 border border-dark text-dark fw-bold px-2 py-1 btn-action-retro"
                                    style={{
                                        backgroundColor: "#E0F4F8",
                                        fontSize: "0.72rem",
                                    }}
                                >
                                    {summary.total_backups > 0
                                        ? "PRIVATE DISK READY"
                                        : "NO ARCHIVES YET"}
                                </span>
                                <button
                                    type="button"
                                    className="btn btn-link p-0 text-decoration-none fw-bold small font-monospace"
                                    style={{ color: "#3F9AAE" }}
                                    onClick={() => setShowCreateModal(true)}
                                    disabled={actionLoading}
                                >
                                    NEW BACKUP &rarr;
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="col-md-4">
                        <div className="card-retro bg-white p-3 h-100 d-flex flex-column justify-content-between font-monospace">
                            <div className="d-flex justify-content-between align-items-start gap-2">
                                <div className="min-w-0">
                                    <span
                                        className="small text-muted fw-bold text-uppercase d-block"
                                        style={{ letterSpacing: "0.5px" }}
                                    >
                                        Storage Used
                                    </span>
                                    <div className="fs-2 fw-bold text-dark lh-sm my-1">
                                        {formatBytes(summary.total_size_bytes)}
                                    </div>
                                    <div className="small text-muted">
                                        Avg: {formatBytes(avgArchiveBytes)} /
                                        archive
                                    </div>
                                </div>
                                <span
                                    className="d-inline-flex align-items-center justify-content-center border border-2 border-dark text-dark flex-shrink-0"
                                    style={{
                                        width: "46px",
                                        height: "46px",
                                        borderRadius: "8px",
                                        backgroundColor: "#F4D03F",
                                        boxShadow: "2px 2px 0 #000",
                                    }}
                                >
                                    <i className="bi bi-hdd-fill fs-5"></i>
                                </span>
                            </div>

                            <hr className="border-dark opacity-100 my-3" />

                            <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
                                <span
                                    className="badge rounded-0 border border-dark text-dark fw-bold px-2 py-1 btn-action-retro"
                                    style={{
                                        backgroundColor: "#F4D03F",
                                        fontSize: "0.72rem",
                                    }}
                                >
                                    {canPrune
                                        ? "PRUNE AVAILABLE"
                                        : `KEEP LATEST ${PRUNE_KEEP_LATEST}`}
                                </span>
                                {canPrune ? (
                                    <button
                                        type="button"
                                        className="btn btn-link p-0 text-decoration-none fw-bold small font-monospace"
                                        style={{ color: "#3F9AAE" }}
                                        onClick={() =>
                                            handleActionClick("prune")
                                        }
                                        disabled={actionLoading}
                                    >
                                        PRUNE OLD &rarr;
                                    </button>
                                ) : (
                                    <Link
                                        to="/admin/activity-logs"
                                        className="btn btn-link p-0 text-decoration-none fw-bold small font-monospace"
                                        style={{ color: "#3F9AAE" }}
                                    >
                                        ACTIVITY LOGS &rarr;
                                    </Link>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="col-md-4">
                        <div className="card-retro bg-white p-3 h-100 d-flex flex-column justify-content-between font-monospace">
                            <div className="d-flex justify-content-between align-items-start gap-2">
                                <div className="min-w-0">
                                    <span
                                        className="small text-muted fw-bold text-uppercase d-block"
                                        style={{ letterSpacing: "0.5px" }}
                                    >
                                        Latest Backup
                                    </span>
                                    <div className="fs-3 fw-bold text-dark lh-sm my-1 text-truncate">
                                        {summary.last_backup_at
                                            ? new Date(
                                                  summary.last_backup_at,
                                              ).toLocaleDateString("en-US", {
                                                  month: "short",
                                                  day: "numeric",
                                                  year: "numeric",
                                              })
                                            : "None Yet"}
                                    </div>
                                    <div className="small text-muted text-truncate">
                                        {summary.last_backup_at
                                            ? `${new Date(
                                                  summary.last_backup_at,
                                              ).toLocaleTimeString("en-US", {
                                                  hour: "numeric",
                                                  minute: "2-digit",
                                              })} • ${(
                                                  latestBackup?.type || "FULL"
                                              ).toUpperCase()}`
                                            : "Create your first archive"}
                                    </div>
                                </div>
                                <span
                                    className="d-inline-flex align-items-center justify-content-center border border-2 border-dark text-white flex-shrink-0"
                                    style={{
                                        width: "46px",
                                        height: "46px",
                                        borderRadius: "8px",
                                        backgroundColor: "#8E44AD",
                                        boxShadow: "2px 2px 0 #000",
                                    }}
                                >
                                    <i className="bi bi-clock-history fs-5"></i>
                                </span>
                            </div>

                            <hr className="border-dark opacity-100 my-3" />

                            <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
                                <span
                                    className="badge rounded-0 border border-dark text-dark fw-bold px-2 py-1 btn-action-retro"
                                    style={{
                                        backgroundColor: "#F3E5F5",
                                        fontSize: "0.72rem",
                                    }}
                                >
                                    {latestBackup
                                        ? latestBackup.file_exists
                                            ? "ARCHIVE INTACT"
                                            : "FILE MISSING"
                                        : "STATUS: PENDING"}
                                </span>
                                {latestBackup ? (
                                    <button
                                        type="button"
                                        className="btn btn-link p-0 text-decoration-none fw-bold small font-monospace"
                                        style={{ color: "#3F9AAE" }}
                                        onClick={() =>
                                            setViewModalState({
                                                show: true,
                                                data: latestBackup,
                                            })
                                        }
                                    >
                                        VIEW LATEST &rarr;
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        className="btn btn-link p-0 text-decoration-none fw-bold small font-monospace"
                                        style={{ color: "#3F9AAE" }}
                                        onClick={() => setShowCreateModal(true)}
                                        disabled={actionLoading}
                                    >
                                        CREATE NOW &rarr;
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="card-retro">
                    <div
                        className="card-header bg-white py-3 px-4 d-flex justify-content-between align-items-center flex-wrap gap-3"
                        style={{ borderBottom: "2px solid black" }}
                    >
                        <div className="d-flex align-items-center gap-2">
                            <span className="small fw-bold font-monospace">
                                Show:
                            </span>
                            <select
                                className="form-control form-control-sm font-monospace fw-bold text-center hide-arrow bg-light cursor-pointer"
                                style={{
                                    width: "60px",
                                    border: "2px solid black",
                                    padding: "0",
                                }}
                                value={itemsPerPage}
                                onChange={(e) => {
                                    setItemsPerPage(Number(e.target.value));
                                    setCurrentPage(1);
                                }}
                            >
                                <option value="10">10</option>
                                <option value="25">25</option>
                                <option value="50">50</option>
                                <option value="100">100</option>
                            </select>
                            <span className="small fw-bold font-monospace">
                                Entries
                            </span>
                        </div>

                        <div className="d-flex justify-content-center align-items-center gap-2 flex-wrap flex-grow-1">
                            <select
                                className="form-control form-control-sm border-dark border-2 font-monospace fw-bold text-center cursor-pointer"
                                style={{ maxWidth: "200px" }}
                                value={typeFilter}
                                onChange={handleTypeFilterChange}
                                aria-label="Filter backup type"
                            >
                                <option value="">ALL BACKUPS</option>
                                <option value="full">FULL BACKUP</option>
                                <option value="database">DATABASE ONLY</option>
                                <option value="files">FILES ONLY</option>
                            </select>
                        </div>

                        <div
                            className="input-group"
                            style={{ maxWidth: "300px", minWidth: "200px" }}
                        >
                            <span className="input-group-text bg-white border-dark border-2 border-end-0">
                                <i className="bi bi-search"></i>
                            </span>
                            <input
                                type="text"
                                className="form-control border-dark border-2 border-start-0 ps-2 font-monospace"
                                placeholder="Search backup..."
                                value={searchTerm}
                                onChange={(e) => {
                                    setSearchTerm(e.target.value);
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                    </div>

                    <div className="card-body p-0">
                        <div className="table-responsive">
                            <table className="table table-hover align-middle mb-0 text-nowrap">
                                <thead
                                    style={{
                                        backgroundColor:
                                            "var(--color-secondary)",
                                        borderBottom: "2px solid black",
                                    }}
                                >
                                    <tr className="text-uppercase small fw-bold">
                                        <th
                                            className="ps-4 py-3"
                                            style={{ width: "40px" }}
                                        >
                                            <input
                                                type="checkbox"
                                                className="form-check-input border-dark border-2 cursor-pointer"
                                                onChange={handleSelectAll}
                                                checked={
                                                    selectedIds.length > 0 &&
                                                    selectedIds.length ===
                                                        Math.min(
                                                            backups.length,
                                                            BULK_DELETE_LIMIT,
                                                        )
                                                }
                                            />
                                        </th>
                                        <th className="py-3 font-monospace text-dark">
                                            <i className="bi bi-file-earmark-zip-fill me-1"></i>{" "}
                                            Archive &amp; Label
                                        </th>
                                        <th className="py-3 font-monospace text-dark text-center">
                                            <i className="bi bi-layers-fill me-1"></i>{" "}
                                            Type
                                        </th>
                                        <th className="py-3 font-monospace text-dark text-center">
                                            <i className="bi bi-hdd-fill me-1"></i>{" "}
                                            Size
                                        </th>
                                        <th className="py-3 font-monospace text-dark">
                                            <i className="bi bi-person-fill me-1"></i>{" "}
                                            Created By
                                        </th>
                                        <th className="py-3 font-monospace text-dark text-center">
                                            <i className="bi bi-calendar-plus-fill me-1"></i>{" "}
                                            Created At
                                        </th>
                                        <th className="text-end pe-4 py-3 font-monospace text-dark">
                                            <i className="bi bi-gear-fill me-1"></i>{" "}
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {backups.length === 0 && !loading ? (
                                        <tr>
                                            <td
                                                colSpan="7"
                                                className="text-center py-5"
                                            >
                                                <div className="d-flex flex-column align-items-center justify-content-center">
                                                    <i
                                                        className="bi bi-folder-x text-muted"
                                                        style={{
                                                            fontSize: "4rem",
                                                        }}
                                                    ></i>
                                                    <h5 className="fw-bold font-monospace mt-3 text-dark">
                                                        NO BACKUPS FOUND
                                                    </h5>
                                                    <p className="text-muted small mb-4 font-monospace">
                                                        We couldn&apos;t find
                                                        any records matching
                                                        your criteria in the
                                                        database.
                                                    </p>
                                                    <button
                                                        className="btn btn-retro border-2 border-dark fw-bold btn-press-retro px-4 py-2 font-monospace text-dark"
                                                        onClick={() =>
                                                            setShowCreateModal(
                                                                true,
                                                            )
                                                        }
                                                        title="Add Backup"
                                                    >
                                                        <i className="bi bi-plus-lg me-2"></i>{" "}
                                                        ADD NEW BACKUP
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : backups.length > 0 ? (
                                        backups.map((backupRecord) => {
                                            const creatorName = formatFullName(
                                                backupRecord.user,
                                            );

                                            return (
                                                <tr
                                                    key={backupRecord.id}
                                                    style={{
                                                        borderBottom:
                                                            "1px solid #000",
                                                    }}
                                                >
                                                    <td className="ps-4 py-3">
                                                        <input
                                                            type="checkbox"
                                                            className="form-check-input border-dark border-2 cursor-pointer"
                                                            checked={selectedIds.includes(
                                                                backupRecord.id,
                                                            )}
                                                            onChange={(e) =>
                                                                handleSelectOne(
                                                                    e,
                                                                    backupRecord.id,
                                                                )
                                                            }
                                                        />
                                                    </td>
                                                    <td className="py-3 align-middle">
                                                        <div className="d-flex align-items-center gap-2">
                                                            <span className="fw-bold text-dark font-monospace">
                                                                {
                                                                    backupRecord.filename
                                                                }
                                                            </span>
                                                            {!backupRecord.file_exists && (
                                                                <span className="badge rounded-0 border border-dark bg-danger text-white font-monospace">
                                                                    MISSING
                                                                </span>
                                                            )}
                                                        </div>
                                                        {backupRecord.notes && (
                                                            <div
                                                                className="small text-muted font-monospace text-truncate fst-italic"
                                                                style={{
                                                                    maxWidth:
                                                                        "280px",
                                                                }}
                                                                title={
                                                                    backupRecord.notes
                                                                }
                                                            >
                                                                {
                                                                    backupRecord.notes
                                                                }
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="py-3 text-center">
                                                        <span
                                                            className={`badge rounded-0 border border-dark px-3 py-2 btn-action-retro btn btn-link p-0 text-decoration-none fw-bold small font-monospace ${getTypeBadgeClass(backupRecord.type)}`}
                                                            style={{
                                                                display:
                                                                    "inline-block",
                                                            }}
                                                        >
                                                            {backupRecord.type.toUpperCase()}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 font-monospace small fw-bold text-primary text-center">
                                                        {backupRecord.formatted_size ||
                                                            formatBytes(
                                                                backupRecord.size_bytes,
                                                            )}
                                                    </td>
                                                    <td className="py-3 font-monospace small fw-bold text-dark">
                                                        {creatorName ||
                                                            "Deleted User"}
                                                    </td>
                                                    <td className="py-3 font-monospace small text-secondary fw-bold text-center">
                                                        {backupRecord.created_at
                                                            ? new Date(
                                                                  backupRecord.created_at,
                                                              ).toLocaleString(
                                                                  "en-US",
                                                                  {
                                                                      month: "short",
                                                                      day: "numeric",
                                                                      year: "numeric",
                                                                      hour: "numeric",
                                                                      minute: "2-digit",
                                                                  },
                                                              )
                                                            : ""}
                                                    </td>
                                                    <td className="text-end pe-4 py-3">
                                                        <div className="d-flex justify-content-end gap-2">
                                                            <button
                                                                className="btn btn-sm rounded-circle border-2 border-dark fw-bold bg-white btn-action-retro d-flex align-items-center justify-content-center"
                                                                style={
                                                                    TABLE_ACTION_BTN_STYLE
                                                                }
                                                                onClick={() =>
                                                                    setViewModalState(
                                                                        {
                                                                            show: true,
                                                                            data: backupRecord,
                                                                        },
                                                                    )
                                                                }
                                                                title="View Details"
                                                            >
                                                                <i className="bi bi-eye-fill text-dark"></i>
                                                            </button>
                                                            <button
                                                                className="btn btn-sm rounded-circle border-2 border-dark fw-bold btn-action-retro d-flex align-items-center justify-content-center"
                                                                style={{
                                                                    ...TABLE_ACTION_BTN_STYLE,
                                                                    backgroundColor:
                                                                        backupRecord.file_exists
                                                                            ? "#79C9C5"
                                                                            : "#dcdde1",
                                                                    opacity:
                                                                        backupRecord.file_exists
                                                                            ? 1
                                                                            : 0.6,
                                                                }}
                                                                onClick={() =>
                                                                    handleActionClick(
                                                                        "download",
                                                                        backupRecord,
                                                                    )
                                                                }
                                                                disabled={
                                                                    actionLoading ||
                                                                    !backupRecord.file_exists
                                                                }
                                                                title={
                                                                    backupRecord.file_exists
                                                                        ? "Download ZIP"
                                                                        : "File missing from server"
                                                                }
                                                            >
                                                                <i className="bi bi-download text-dark"></i>
                                                            </button>
                                                            <button
                                                                className="btn btn-sm rounded-circle border-2 border-dark fw-bold btn-action-retro d-flex align-items-center justify-content-center"
                                                                style={{
                                                                    ...TABLE_ACTION_BTN_STYLE,
                                                                    backgroundColor:
                                                                        "#F96E5B",
                                                                }}
                                                                onClick={() =>
                                                                    handleActionClick(
                                                                        "delete_single",
                                                                        backupRecord,
                                                                    )
                                                                }
                                                                disabled={
                                                                    actionLoading
                                                                }
                                                                title="Delete Backup"
                                                            >
                                                                <i className="bi bi-trash-fill text-dark"></i>
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td
                                                colSpan="7"
                                                className="text-center py-5"
                                            ></td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div
                        className="card-footer bg-white py-3 px-4 d-flex justify-content-between align-items-center"
                        style={{ borderTop: "2px solid black" }}
                    >
                        <small className="text-muted font-monospace">
                            Showing{" "}
                            <strong>{totalBackups > 0 ? fromItem : 0}</strong>{" "}
                            to <strong>{toItem}</strong> of{" "}
                            <strong>{totalBackups}</strong> backups
                        </small>
                        <nav>
                            <ul className="pagination pagination-sm mb-0">
                                <li
                                    className={`page-item ${currentPage === 1 ? "disabled" : ""}`}
                                >
                                    <button
                                        className="page-link border-2 border-dark text-dark fw-bold rounded-0 me-1"
                                        onClick={() =>
                                            setCurrentPage((prev) => prev - 1)
                                        }
                                    >
                                        &laquo; PREV
                                    </button>
                                </li>
                                <li className="page-item disabled">
                                    <span className="page-link border-2 border-dark text-dark fw-bold rounded-0 mx-1 bg-warning">
                                        PAGE {currentPage} OF {lastPage || 1}
                                    </span>
                                </li>
                                <li
                                    className={`page-item ${currentPage >= lastPage ? "disabled" : ""}`}
                                >
                                    <button
                                        className="page-link border-2 border-dark text-dark fw-bold rounded-0 ms-1"
                                        onClick={() =>
                                            setCurrentPage((prev) => prev + 1)
                                        }
                                    >
                                        NEXT &raquo;
                                    </button>
                                </li>
                            </ul>
                        </nav>
                    </div>
                </div>
            </div>

            <BackupModal
                show={showCreateModal}
                onClose={() => setShowCreateModal(false)}
                onSubmit={handleRequestCreate}
                submitting={actionLoading}
            />

            <BackupViewModal
                show={viewModalState.show}
                selectedBackup={viewModalState.data}
                onClose={() => setViewModalState({ show: false, data: null })}
                onDownload={handleDownload}
                disabled={actionLoading}
            />

            <ConfirmationModal
                {...confirmConfig}
                disabled={actionLoading}
                onCancel={() => setConfirmConfig({ show: false })}
                onConfirm={handleConfirmAction}
            />

            <Loading show={loading || actionLoading} message={loadingMessage} />
        </>
    );
}
