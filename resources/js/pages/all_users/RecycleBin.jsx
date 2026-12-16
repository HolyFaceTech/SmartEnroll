import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import Toast from "../../utils/toast";
import Loading from "../../utils/Loading";
import ConfirmationModal from "../../components/shared/ConfirmationModal";

const BULK_ACTION_LIMIT = 50;
const DEFAULT_RETENTION_DAYS = 30;

const TABLE_ACTION_BTN_STYLE = {
    width: "35px",
    height: "35px",
    transition: "all 0.2s ease-in-out",
    boxShadow: "2px 2px 0 #000",
};

const CATEGORY_LABELS = {
    students: "STUDENTS",
    users: "USERS",
    requests: "REQUESTS",
    sections: "SECTIONS",
    strands: "STRANDS",
    subjects: "SUBJECTS",
    statuses: "STATUSES",
    activity_logs: "ACTIVITY LOGS",
};

const getStoredUserRole = () => {
    try {
        const rawUser =
            localStorage.getItem("user") || sessionStorage.getItem("user");
        if (!rawUser) return "";
        const parsed = JSON.parse(rawUser);
        return (parsed?.role || "").toLowerCase();
    } catch {
        return "";
    }
};

const getItemKey = (item) => `${item.item_category}:${item.id}`;

const formatFullName = (record) => {
    if (!record) return "";
    const cleanMiddle = record.middle_name
        ? String(record.middle_name).replace(/\.+$/, "").trim()
        : "";
    const middleInitial = cleanMiddle
        ? `${cleanMiddle.charAt(0).toUpperCase()}.`
        : "";

    const fullName = [
        record.first_name,
        middleInitial,
        record.last_name,
        record.suffix,
    ]
        .map((part) => (part ? String(part).trim() : ""))
        .filter(Boolean)
        .join(" ");

    return fullName || record.name || "";
};

const formatDateTime = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return "N/A";

    return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
    }).format(date);
};

const formatDisplayId = (id) => {
    if (id === null || id === undefined) return "N/A";
    const str = String(id);
    return str.length > 8 ? `#${str.slice(-8)}000` : `#${str}`;
};

const extractErrorMessage = (error, fallbackMessage) => {
    const status = error.response?.status;
    if (status === 429) {
        return (
            error.response?.data?.message ||
            "Too many requests. Please wait a moment and try again."
        );
    }
    if (status === 422 && error.response?.data?.errors) {
        return Object.values(error.response.data.errors).flat().join("\n");
    }
    return error.response?.data?.message || fallbackMessage;
};

export default function RecycleBin({ apiPrefix = "/api" }) {
    const [userRole, setUserRole] = useState(getStoredUserRole);
    const [activeCategory, setActiveCategory] = useState("all");
    const [items, setItems] = useState([]);
    const [summary, setSummary] = useState({
        retention_days: DEFAULT_RETENTION_DAYS,
        total_trashed: 0,
        prunable_count: 0,
        cutoff_date: null,
    });

    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState("LOADING TRASH...");
    const [confirmConfig, setConfirmConfig] = useState({ show: false });

    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [totalItems, setTotalItems] = useState(0);
    const [fromItem, setFromItem] = useState(0);
    const [toItem, setToItem] = useState(0);
    const [lastPage, setLastPage] = useState(1);

    const [selectedKeys, setSelectedKeys] = useState([]);

    const isFirstFetchRef = useRef(true);
    const abortControllerRef = useRef(null);

    const isAdmin = userRole === "admin";
    const canForceDelete = userRole === "admin" || userRole === "head";
    const retentionDays = summary.retention_days || DEFAULT_RETENTION_DAYS;
    const canPrune = canForceDelete && summary.prunable_count > 0;

    useEffect(() => {
        let isMounted = true;

        const syncUserRole = async () => {
            try {
                const res = await axios.get(`${apiPrefix}/user`);
                if (isMounted && res.data?.role) {
                    setUserRole(String(res.data.role).toLowerCase());
                }
            } catch {}
        };

        syncUserRole();

        return () => {
            isMounted = false;
        };
    }, [apiPrefix]);

    const fetchTrash = useCallback(async () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
        const controller = new AbortController();
        abortControllerRef.current = controller;

        setLoadingMessage("FETCHING DELETED DATA...");
        setLoading(true);
        try {
            const res = await axios.get(`${apiPrefix}/recycle-bin`, {
                params: {
                    type: activeCategory,
                    search: searchTerm,
                    page: currentPage,
                    per_page: itemsPerPage,
                },
                signal: controller.signal,
            });

            setItems(res.data.data || []);
            setTotalItems(res.data.total || 0);
            setFromItem(res.data.from || 0);
            setToItem(res.data.to || 0);
            setLastPage(res.data.last_page || 1);

            if (res.data.summary) {
                setSummary(res.data.summary);
            }
        } catch (error) {
            if (axios.isCancel(error) || error.code === "ERR_CANCELED") {
                return;
            }
            Toast.fire({
                icon: "error",
                title: extractErrorMessage(
                    error,
                    "Failed to load recycle bin.",
                ),
            });
        } finally {
            if (!controller.signal.aborted) {
                setLoading(false);
            }
        }
    }, [apiPrefix, activeCategory, searchTerm, currentPage, itemsPerPage]);

    useEffect(() => {
        setSelectedKeys([]);

        if (isFirstFetchRef.current) {
            isFirstFetchRef.current = false;
            fetchTrash();
            return;
        }

        const timerId = setTimeout(() => {
            fetchTrash();
        }, 400);

        return () => clearTimeout(timerId);
    }, [fetchTrash]);

    useEffect(() => {
        return () => {
            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
            }
        };
    }, []);

    const handleCategoryChange = (e) => {
        setActiveCategory(e.target.value);
        setCurrentPage(1);
        setSearchTerm("");
        setSelectedKeys([]);
    };

    const handleSelectAll = (e) => {
        if (e.target.checked) {
            const keysToSelect = items
                .slice(0, BULK_ACTION_LIMIT)
                .map(getItemKey);
            setSelectedKeys(keysToSelect);
            if (items.length > BULK_ACTION_LIMIT) {
                Toast.fire({
                    icon: "info",
                    title: `Selection limited to ${BULK_ACTION_LIMIT} items only for bulk.`,
                });
            }
        } else {
            setSelectedKeys([]);
        }
    };

    const handleSelectOne = (e, itemKey) => {
        if (e.target.checked) {
            if (selectedKeys.length >= BULK_ACTION_LIMIT) {
                Toast.fire({
                    icon: "warning",
                    title: `Limit reached! Max ${BULK_ACTION_LIMIT} items.`,
                });
                return;
            }
            setSelectedKeys([...selectedKeys, itemKey]);
        } else {
            setSelectedKeys(selectedKeys.filter((key) => key !== itemKey));
        }
    };

    const getDisplayName = (item, actualCategory) => {
        if (!item) return "";
        if (actualCategory === "students" || actualCategory === "users") {
            return formatFullName(item) || "Unknown";
        }
        if (actualCategory === "sections" || actualCategory === "statuses") {
            return item.name || "Unknown";
        }
        if (actualCategory === "requests") {
            return item.type || "Document Request";
        }
        if (actualCategory === "activity_logs") {
            return item.user_full_name || "Deleted User";
        }

        return item.code || "Unknown";
    };

    const handleActionClick = (actionType, singleItem = null) => {
        if (actionType === "prune") {
            if (!canPrune) return;

            const itemText = summary.prunable_count > 1 ? "ITEMS" : "ITEM";

            setConfirmConfig({
                show: true,
                actionType: "prune",
                payloadSelections: [],
                title: `PRUNE ${summary.prunable_count} OLD ${itemText}?`,
                message: (
                    <>
                        Permanently delete{" "}
                        <strong>{summary.prunable_count}</strong> trashed{" "}
                        {summary.prunable_count > 1 ? "items" : "item"} that{" "}
                        {summary.prunable_count > 1 ? "are" : "is"}{" "}
                        <strong>{retentionDays} days or older</strong> across
                        all allowed categories?
                        <div className="small text-muted mt-3 border-top border-dark pt-2">
                            Items deleted less than {retentionDays} days ago
                            will remain safely in the Recycle Bin. This action
                            cannot be undone.
                        </div>
                    </>
                ),
                confirmText: "YES, PRUNE OLD",
                confirmColor: "#F4D03F",
                iconClass: "bi-stars",
            });
            return;
        }

        const selections = singleItem
            ? [{ id: singleItem.id, type: singleItem.item_category }]
            : selectedKeys
                  .map((key) => {
                      const matched = items.find(
                          (item) => getItemKey(item) === key,
                      );
                      return matched
                          ? { id: matched.id, type: matched.item_category }
                          : null;
                  })
                  .filter(Boolean);

        if (selections.length === 0) return;

        const isDelete = actionType === "delete";
        const isBulk = selections.length > 1;
        const itemText = isBulk ? "ITEMS" : "ITEM";

        setConfirmConfig({
            show: true,
            actionType,
            payloadSelections: selections,
            title: isDelete
                ? `PERMANENTLY DELETE ${selections.length} ${itemText}?`
                : `RESTORE ${selections.length} ${itemText}?`,
            message: isDelete
                ? "This action cannot be undone. Selected records (and any attached student files) will be permanently removed."
                : "The selected records will be returned to their active lists.",
            confirmText: isDelete
                ? isBulk
                    ? "YES, DELETE THEM"
                    : "YES, DELETE IT"
                : isBulk
                  ? "YES, RESTORE THEM"
                  : "YES, RESTORE IT",
            confirmColor: isDelete ? "#F96E5B" : "#27ae60",
            iconClass: isDelete ? "bi-trash-fill" : "bi-arrow-counterclockwise",
        });
    };

    const handleConfirmAction = async () => {
        const { actionType, payloadSelections = [] } = confirmConfig;
        setConfirmConfig({ show: false });

        setActionLoading(true);
        if (actionType === "prune") {
            setLoadingMessage("PRUNING OLD TRASH...");
        } else if (actionType === "delete") {
            setLoadingMessage("DELETING DATA...");
        } else {
            setLoadingMessage("RESTORING DATA...");
        }

        try {
            let res;

            if (actionType === "prune") {
                res = await axios.post(`${apiPrefix}/recycle-bin/prune`);
            } else if (actionType === "delete") {
                res = await axios.delete(
                    `${apiPrefix}/recycle-bin/force-delete`,
                    {
                        data: { selections: payloadSelections },
                    },
                );
            } else {
                res = await axios.post(`${apiPrefix}/recycle-bin/restore`, {
                    selections: payloadSelections,
                });
            }

            Toast.fire({
                icon: "success",
                title: res.data?.message || "Action completed successfully.",
            });
            setSelectedKeys([]);

            if (actionType === "prune") {
                if (currentPage !== 1) {
                    setCurrentPage(1);
                } else {
                    await fetchTrash();
                }
            } else if (
                items.length === payloadSelections.length &&
                currentPage > 1
            ) {
                setCurrentPage((prev) => prev - 1);
            } else {
                await fetchTrash();
            }
        } catch (error) {
            Toast.fire({
                icon: "error",
                title: extractErrorMessage(
                    error,
                    "Action failed due to a server error.",
                ),
            });
        } finally {
            setActionLoading(false);
        }
    };

    const colCount = isAdmin ? 7 : 6;

    return (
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
                        RECYCLE BIN
                    </h2>
                    <p className="text-muted small mb-0 font-monospace">
                        Restore or Permanently Delete Data and 30-Day Retention
                        Policy
                    </p>
                </div>

                <div className="d-flex flex-wrap gap-2">
                    {selectedKeys.length > 0 && (
                        <>
                            {canForceDelete && (
                                <button
                                    className="btn btn-danger btn-press-retro border-2 border-dark fw-bold px-4 py-2 d-flex align-items-center justify-content-center gap-2 text-dark font-monospace"
                                    style={{ backgroundColor: "#F96E5B" }}
                                    onClick={() => handleActionClick("delete")}
                                    disabled={actionLoading}
                                    title="Permanently Delete Item"
                                >
                                    <i className="bi bi-trash-fill"></i> DELETE
                                    ({selectedKeys.length})
                                </button>
                            )}
                            <button
                                className="btn btn-success btn-press-retro border-2 border-dark fw-bold px-4 py-2 d-flex align-items-center justify-content-center gap-2 text-dark font-monospace"
                                onClick={() => handleActionClick("restore")}
                                disabled={actionLoading}
                                title="Restore Item"
                            >
                                <i className="bi bi-arrow-counterclockwise"></i>{" "}
                                RESTORE ({selectedKeys.length})
                            </button>
                        </>
                    )}

                    {canPrune && (
                        <button
                            className="btn btn-press-retro border-2 border-dark fw-bold px-4 py-2 d-flex align-items-center justify-content-center gap-2 text-dark font-monospace"
                            style={{ backgroundColor: "#F4D03F" }}
                            onClick={() => handleActionClick("prune")}
                            disabled={actionLoading}
                            title={`Permanently delete trashed items aged ${retentionDays}+ days`}
                        >
                            <i className="bi bi-stars"></i> PRUNE OLD (
                            {summary.prunable_count})
                        </button>
                    )}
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
                            style={{ maxWidth: "220px" }}
                            value={activeCategory}
                            onChange={handleCategoryChange}
                            aria-label="Filter recycle bin category"
                        >
                            <option value="all">ALL ITEMS</option>
                            <option value="students">STUDENTS</option>
                            <option value="users">
                                {isAdmin ? "USERS / ADMINS" : "USERS"}
                            </option>
                            <option value="requests">REQUESTS</option>
                            <option value="sections">SECTIONS</option>
                            <option value="strands">STRANDS</option>
                            <option value="subjects">SUBJECTS</option>

                            {isAdmin && (
                                <option value="statuses">STATUSES</option>
                            )}
                            {isAdmin && (
                                <option value="activity_logs">
                                    ACTIVITY LOGS
                                </option>
                            )}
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
                            placeholder="Search trashed item..."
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
                                    backgroundColor: "var(--color-secondary)",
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
                                            disabled={items.length === 0}
                                            checked={
                                                items.length > 0 &&
                                                selectedKeys.length > 0 &&
                                                selectedKeys.length ===
                                                    Math.min(
                                                        items.length,
                                                        BULK_ACTION_LIMIT,
                                                    )
                                            }
                                        />
                                    </th>
                                    <th className="py-3 font-monospace text-dark">
                                        <i className="bi bi-trash3-fill me-1"></i>{" "}
                                        Deleted Item Name
                                    </th>
                                    <th className="py-3 font-monospace text-dark">
                                        <i className="bi bi-card-text me-1"></i>{" "}
                                        Details
                                    </th>
                                    <th className="py-3 font-monospace text-dark text-center">
                                        <i className="bi bi-calendar-x-fill me-1"></i>{" "}
                                        Date Deleted
                                    </th>
                                    <th className="py-3 font-monospace text-dark text-center">
                                        <i className="bi bi-hourglass-split me-1"></i>{" "}
                                        Retention
                                    </th>

                                    {isAdmin && (
                                        <th className="py-3 font-monospace text-dark text-center">
                                            <i className="bi bi-hash me-1"></i>{" "}
                                            ID
                                        </th>
                                    )}

                                    <th className="text-end pe-4 py-3 font-monospace text-dark">
                                        <i className="bi bi-gear-fill me-1"></i>{" "}
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.length === 0 && !loading ? (
                                    <tr>
                                        <td
                                            colSpan={colCount}
                                            className="text-center py-5"
                                        >
                                            <div className="d-flex flex-column align-items-center justify-content-center">
                                                <i
                                                    className="bi bi-folder-x text-muted"
                                                    style={{ fontSize: "4rem" }}
                                                ></i>
                                                <h5 className="fw-bold font-monospace mt-3 text-dark text-uppercase">
                                                    RECYCLE BIN IS EMPTY
                                                </h5>
                                                <p className="text-muted small mb-0 font-monospace">
                                                    We couldn't find any records
                                                    matching your criteria in
                                                    the database.
                                                </p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    items.map((item) => {
                                        const actualCat = item.item_category;
                                        const itemKey = getItemKey(item);
                                        const displayName = getDisplayName(
                                            item,
                                            actualCat,
                                        );
                                        const daysInTrash = Number(
                                            item.days_in_trash ?? 0,
                                        );
                                        const isPrunable = Boolean(
                                            item.is_prunable,
                                        );
                                        const daysLeft = Math.max(
                                            0,
                                            retentionDays - daysInTrash,
                                        );

                                        return (
                                            <tr
                                                key={itemKey}
                                                style={{
                                                    borderBottom:
                                                        "1px solid #000",
                                                }}
                                            >
                                                <td className="ps-4 py-3">
                                                    <input
                                                        type="checkbox"
                                                        className="form-check-input border-dark border-2 cursor-pointer"
                                                        checked={selectedKeys.includes(
                                                            itemKey,
                                                        )}
                                                        onChange={(e) =>
                                                            handleSelectOne(
                                                                e,
                                                                itemKey,
                                                            )
                                                        }
                                                    />
                                                </td>

                                                <td className="py-3 fw-bold font-monospace text-danger">
                                                    <div
                                                        className="fw-bold font-monospace"
                                                        style={{
                                                            maxWidth: "220px",
                                                            cursor: "help",
                                                        }}
                                                        title={displayName}
                                                    >
                                                        {displayName}
                                                    </div>
                                                    {activeCategory ===
                                                        "all" && (
                                                        <div className="small text-muted font-monospace">
                                                            TYPE:{" "}
                                                            {CATEGORY_LABELS[
                                                                actualCat
                                                            ] ||
                                                                actualCat.toUpperCase()}
                                                        </div>
                                                    )}
                                                </td>

                                                <td className="py-3 align-middle">
                                                    {actualCat ===
                                                        "students" && (
                                                        <span className="small text-muted font-monospace text-truncate fst-italic">
                                                            LRN: {item.lrn}
                                                        </span>
                                                    )}

                                                    {actualCat === "users" && (
                                                        <span className="badge bg-light text-dark border border-dark rounded-0 text-uppercase btn-action-retro font-monospace">
                                                            {item.role}
                                                        </span>
                                                    )}

                                                    {actualCat ===
                                                        "sections" && (
                                                        <span
                                                            className="small text-muted font-monospace text-truncate fst-italic d-inline-block"
                                                            style={{
                                                                maxWidth:
                                                                    "220px",
                                                                cursor: "help",
                                                            }}
                                                            title={
                                                                item.strand
                                                                    ?.description
                                                            }
                                                        >
                                                            {
                                                                item.strand
                                                                    ?.description
                                                            }
                                                        </span>
                                                    )}

                                                    {actualCat ===
                                                        "requests" && (
                                                        <span
                                                            className="small text-muted font-monospace text-truncate fst-italic d-inline-block"
                                                            style={{
                                                                maxWidth:
                                                                    "220px",
                                                                cursor: "help",
                                                            }}
                                                            title={item.purpose}
                                                        >
                                                            {item.purpose}
                                                        </span>
                                                    )}

                                                    {actualCat ===
                                                        "statuses" && (
                                                        <span
                                                            className="small text-muted font-monospace text-truncate fst-italic d-inline-block"
                                                            style={{
                                                                maxWidth:
                                                                    "220px",
                                                                cursor: "help",
                                                            }}
                                                            title={
                                                                item.description
                                                            }
                                                        >
                                                            {item.description}
                                                        </span>
                                                    )}

                                                    {actualCat ===
                                                        "activity_logs" && (
                                                        <div className="d-flex align-items-center gap-2">
                                                            <span className="badge bg-light text-dark border border-dark rounded-0 text-uppercase btn-action-retro font-monospace">
                                                                {item.action}
                                                            </span>
                                                            :
                                                            <span
                                                                className="small text-muted font-monospace text-truncate fst-italic d-inline-block"
                                                                style={{
                                                                    maxWidth:
                                                                        "220px",
                                                                    cursor: "help",
                                                                }}
                                                                title={
                                                                    item.description
                                                                }
                                                            >
                                                                {
                                                                    item.description
                                                                }
                                                            </span>
                                                        </div>
                                                    )}

                                                    {(actualCat === "strands" ||
                                                        actualCat ===
                                                            "subjects") && (
                                                        <span
                                                            className="small text-muted font-monospace text-truncate fst-italic d-inline-block"
                                                            style={{
                                                                maxWidth:
                                                                    "220px",
                                                                cursor: "help",
                                                            }}
                                                            title={
                                                                item.description
                                                            }
                                                        >
                                                            {item.description}
                                                        </span>
                                                    )}
                                                </td>

                                                <td className="py-3 small text-danger fw-bold text-center font-monospace">
                                                    {formatDateTime(
                                                        item.deleted_at,
                                                    )}
                                                </td>

                                                <td className="py-3 text-center font-monospace">
                                                    {isPrunable ? (
                                                        <span
                                                            className="badge rounded-0 border border-dark text-white px-2 py-1 btn-action-retro"
                                                            style={{
                                                                backgroundColor:
                                                                    "#F96E5B",
                                                            }}
                                                            title={`Deleted ${daysInTrash} ${
                                                                daysInTrash > 1
                                                                    ? "Days"
                                                                    : "Day"
                                                            } ago — eligible for Prune Old`}
                                                        >
                                                            {daysInTrash}{" "}
                                                            {daysInTrash > 1
                                                                ? "Days"
                                                                : "Day"}{" "}
                                                            Prunable
                                                        </span>
                                                    ) : (
                                                        <span
                                                            className="badge rounded-0 border border-dark bg-primary text-white px-2 py-1 btn-action-retro font-monospace"
                                                            title={`Deleted ${daysInTrash} ${
                                                                daysInTrash > 1
                                                                    ? "Days"
                                                                    : "Day"
                                                            } ago — ${daysLeft} ${
                                                                daysLeft > 1
                                                                    ? "Days"
                                                                    : "Day"
                                                            } before eligible for Prune Old`}
                                                        >
                                                            {daysInTrash}{" "}
                                                            {daysInTrash > 1
                                                                ? "Days"
                                                                : "Day"}{" "}
                                                            * {daysLeft}{" "}
                                                            {daysLeft > 1
                                                                ? "Days"
                                                                : "Day"}{" "}
                                                            left
                                                        </span>
                                                    )}
                                                </td>

                                                {isAdmin && (
                                                    <td
                                                        className="py-3 small text-dark fw-bold text-center font-monospace"
                                                        title={String(item.id)}
                                                    >
                                                        {formatDisplayId(
                                                            item.id,
                                                        )}
                                                    </td>
                                                )}

                                                <td className="text-end pe-4 py-3">
                                                    <div className="d-flex justify-content-end gap-2">
                                                        <button
                                                            className="btn btn-sm rounded-circle border-2 border-dark fw-bold btn-action-retro d-flex align-items-center justify-content-center"
                                                            style={{
                                                                ...TABLE_ACTION_BTN_STYLE,
                                                                backgroundColor:
                                                                    "#27ae60",
                                                            }}
                                                            onClick={() =>
                                                                handleActionClick(
                                                                    "restore",
                                                                    item,
                                                                )
                                                            }
                                                            disabled={
                                                                actionLoading
                                                            }
                                                            title="Restore Item"
                                                        >
                                                            <i className="bi bi-arrow-counterclockwise text-dark"></i>
                                                        </button>

                                                        {canForceDelete && (
                                                            <button
                                                                className="btn btn-sm rounded-circle border-2 border-dark fw-bold btn-action-retro d-flex align-items-center justify-content-center"
                                                                style={{
                                                                    ...TABLE_ACTION_BTN_STYLE,
                                                                    backgroundColor:
                                                                        "#F96E5B",
                                                                }}
                                                                onClick={() =>
                                                                    handleActionClick(
                                                                        "delete",
                                                                        item,
                                                                    )
                                                                }
                                                                disabled={
                                                                    actionLoading
                                                                }
                                                                title="Permanently Delete Item"
                                                            >
                                                                <i className="bi bi-trash-fill text-dark"></i>
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div
                    className="card-footer bg-white py-3 px-4 d-flex justify-content-between align-items-center flex-wrap gap-2"
                    style={{ borderTop: "2px solid black" }}
                >
                    <small className="text-muted font-monospace">
                        Showing <strong>{totalItems > 0 ? fromItem : 0}</strong>{" "}
                        to <strong>{toItem}</strong> of{" "}
                        <strong>{totalItems}</strong> trashed items
                    </small>

                    <nav>
                        <ul className="pagination pagination-sm mb-0">
                            <li
                                className={`page-item ${currentPage <= 1 ? "disabled" : ""}`}
                            >
                                <button
                                    className="page-link border-2 border-dark text-dark fw-bold rounded-0 me-1"
                                    disabled={currentPage <= 1}
                                    onClick={() =>
                                        setCurrentPage((prev) =>
                                            Math.max(prev - 1, 1),
                                        )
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
                                    disabled={currentPage >= lastPage}
                                    onClick={() =>
                                        setCurrentPage((prev) =>
                                            Math.min(prev + 1, lastPage),
                                        )
                                    }
                                >
                                    NEXT &raquo;
                                </button>
                            </li>
                        </ul>
                    </nav>
                </div>
            </div>

            <ConfirmationModal
                {...confirmConfig}
                disabled={actionLoading}
                onCancel={() => setConfirmConfig({ show: false })}
                onConfirm={handleConfirmAction}
            />

            <Loading show={loading || actionLoading} message={loadingMessage} />
        </div>
    );
}
