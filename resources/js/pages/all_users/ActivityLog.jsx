import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import Toast from "../../utils/toast";
import Loading from "../../utils/Loading";
import ActivityLogModal from "../../components/system/ActivityLogModal";

const ACTION_OPTIONS = [
    { value: "login", label: "Login" },
    { value: "logout", label: "Logout" },
    { value: "verify_email", label: "Verify Email" },
    { value: "resend_verification", label: "Resend Verification" },
    { value: "forgot_password", label: "Forgot Password" },
    { value: "reset_password", label: "Reset Password" },
    { value: "create", label: "Create" },
    { value: "update", label: "Update" },
    { value: "delete", label: "Delete" },
    { value: "bulk_delete", label: "Bulk Delete" },
    { value: "restore", label: "Restore" },
    { value: "force_delete", label: "Force Delete" },
    { value: "maintenance", label: "Maintenance" },
    { value: "download", label: "Download" },
    { value: "import_csv", label: "Import CSV" },
    { value: "export_csv", label: "Export CSV" },
    { value: "export_pdf", label: "Export PDF" },
    { value: "export_zip", label: "Export ZIP" },
];

const ACTION_BADGE_MAP = {
    logout: "bg-danger text-white",
    delete: "bg-danger text-white",
    bulk_delete: "bg-danger text-white",
    force_delete: "bg-danger text-white",
    export_pdf: "bg-danger text-white",
    login: "bg-primary text-white",
    forgot_password: "bg-warning text-dark",
    update: "bg-warning text-dark",
    maintenance: "bg-warning text-dark",
    reset_password: "bg-info text-dark",
    create: "bg-info text-dark",
    download: "bg-info text-dark",
    export_zip: "bg-info text-dark",
    verify_email: "bg-success text-white",
    resend_verification: "bg-success text-white",
    restore: "bg-success text-white",
    import_csv: "bg-success text-white",
    export_csv: "bg-success text-white",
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

const getActionBadgeClass = (action) => {
    const normalized = (action || "").toLowerCase();
    return ACTION_BADGE_MAP[normalized] || "bg-secondary text-white";
};

export default function ActivityLog({ apiPrefix = "/api" }) {
    const [logs, setLogs] = useState([]);

    const [loading, setLoading] = useState(true);
    const [loadingMessage, setLoadingMessage] = useState(
        "FETCHING ACTIVITY LOGS...",
    );

    const [searchTerm, setSearchTerm] = useState("");
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
    const [filterAction, setFilterAction] = useState("");
    const [filterRole, setFilterRole] = useState("");

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [totalLogs, setTotalLogs] = useState(0);
    const [fromItem, setFromItem] = useState(0);
    const [toItem, setToItem] = useState(0);
    const [lastPage, setLastPage] = useState(1);

    const [showModal, setShowModal] = useState(false);
    const [modalType, setModalType] = useState("export");

    const userRole = useMemo(() => {
        try {
            const rawUser =
                localStorage.getItem("user") || sessionStorage.getItem("user");
            if (!rawUser) return "";
            const parsed = JSON.parse(rawUser);
            return (parsed?.role || "").toLowerCase();
        } catch {
            return "";
        }
    }, []);

    const isAdmin = userRole === "admin";

    const getToken = () =>
        localStorage.getItem("token") || sessionStorage.getItem("token");

    const extractErrorMessage = (error, fallbackMessage) => {
        const status = error.response?.status;
        if (status === 429) {
            return "Too many requests. Please wait a moment and try again.";
        }
        if (status === 422 && error.response?.data?.errors) {
            return Object.values(error.response.data.errors).flat().join("\n");
        }
        if (error.response?.data?.message) {
            return error.response.data.message;
        }
        return fallbackMessage;
    };

    const fetchLogs = async (signal = null) => {
        setLoadingMessage("FETCHING ACTIVITY LOGS...");
        setLoading(true);
        try {
            const res = await axios.get(`${apiPrefix}/activity-logs`, {
                params: {
                    search: debouncedSearchTerm,
                    action: filterAction,
                    ...(isAdmin ? { role: filterRole } : {}),
                    page: currentPage,
                    per_page: itemsPerPage,
                },
                headers: { Authorization: `Bearer ${getToken()}` },
                ...(signal ? { signal } : {}),
            });

            if (Array.isArray(res.data?.data)) {
                setLogs(res.data.data);
                setTotalLogs(res.data.total || 0);
                setFromItem(res.data.from || 0);
                setToItem(res.data.to || 0);
                setLastPage(res.data.last_page || 1);
            } else {
                setLogs([]);
                setTotalLogs(0);
                setFromItem(0);
                setToItem(0);
                setLastPage(1);
            }
        } catch (error) {
            if (axios.isCancel(error) || error.code === "ERR_CANCELED") {
                return;
            }
            Toast.fire({
                icon: "error",
                title: extractErrorMessage(
                    error,
                    "Failed to load activity logs.",
                ),
            });
        } finally {
            if (!signal?.aborted) {
                setLoading(false);
            }
        }
    };

    useEffect(() => {
        const timerId = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm);
            setCurrentPage(1);
        }, 500);
        return () => clearTimeout(timerId);
    }, [searchTerm]);

    useEffect(() => {
        const controller = new AbortController();
        fetchLogs(controller.signal);

        return () => controller.abort();
    }, [
        debouncedSearchTerm,
        filterAction,
        filterRole,
        currentPage,
        itemsPerPage,
    ]);

    const handleOpenModal = (type) => {
        setModalType(type);
        setShowModal(true);
    };

    const handleModalSuccess = () => {
        if (modalType === "delete" && currentPage !== 1) {
            setCurrentPage(1);
        } else {
            fetchLogs();
        }
    };

    return (
        <div className="container-fluid fade-in mb-5">
            <div
                className="d-flex justify-content-between align-items-center mb-4 pb-3 flex-wrap gap-3"
                style={{ borderBottom: "2px solid black" }}
            >
                <div>
                    <h2
                        className="fw-bold text-dark mb-0 font-monospace"
                        style={{ textShadow: "2px 2px 0 #fff" }}
                    >
                        ACTIVITY LOGS
                    </h2>
                    <p className="text-muted small mb-0 font-monospace">
                        {isAdmin
                            ? "System Audit Trail & All User Activities"
                            : "Your Personal Account Activity History"}
                    </p>
                </div>

                {isAdmin && (
                    <div className="d-flex gap-2">
                        <button
                            className="btn btn-danger btn-press-retro border-2 border-dark fw-bold px-4 py-2 d-flex align-items-center justify-content-center gap-2 text-white"
                            style={{ backgroundColor: "#F96E5B" }}
                            onClick={() => handleOpenModal("delete")}
                            title="Delete Logs"
                        >
                            <i className="bi bi-trash-fill"></i> DELETE LOGS
                        </button>

                        <button
                            className="btn btn-info btn-press-retro border-2 border-dark fw-bold px-4 py-2 d-flex align-items-center justify-content-center gap-2"
                            style={{ backgroundColor: "#55efc4" }}
                            onClick={() => handleOpenModal("export")}
                            title="Export CSV"
                        >
                            <i className="bi bi-file-earmark-spreadsheet-fill text-dark"></i>{" "}
                            EXPORT LOGS
                        </button>
                    </div>
                )}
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
                        {isAdmin && (
                            <select
                                className="form-control form-control-sm border-dark border-2 font-monospace fw-bold text-center cursor-pointer text-uppercase"
                                style={{ maxWidth: "150px" }}
                                value={filterRole}
                                onChange={(e) => {
                                    setFilterRole(e.target.value);
                                    setCurrentPage(1);
                                }}
                            >
                                <option value="">ALL ROLES</option>
                                <option value="admin">Admin</option>
                                <option value="head">Head</option>
                                <option value="staff">Staff</option>
                            </select>
                        )}

                        <select
                            className="form-control form-control-sm border-dark border-2 font-monospace fw-bold text-center cursor-pointer text-uppercase"
                            style={{ maxWidth: "200px" }}
                            value={filterAction}
                            onChange={(e) => {
                                setFilterAction(e.target.value);
                                setCurrentPage(1);
                            }}
                        >
                            <option value="">ALL ACTIONS</option>
                            {ACTION_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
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
                            placeholder="Search logs..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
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
                                    <th className="ps-4 py-3 font-monospace text-dark">
                                        <i className="bi bi-person-badge-fill me-1"></i>{" "}
                                        User Details
                                    </th>
                                    <th className="py-3 font-monospace text-dark text-center">
                                        <i className="bi bi-lightning-charge-fill me-1"></i>{" "}
                                        Action
                                    </th>
                                    <th className="py-3 font-monospace text-dark">
                                        <i className="bi bi-text-paragraph me-1"></i>{" "}
                                        Description
                                    </th>
                                    <th className="py-3 font-monospace text-dark text-center">
                                        <i className="bi bi-globe me-1"></i> IP
                                        Address
                                    </th>
                                    <th className="text-end pe-4 py-3 font-monospace text-dark">
                                        <i className="bi bi-clock-history me-1"></i>{" "}
                                        Created At
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {logs.length === 0 && !loading ? (
                                    <tr>
                                        <td
                                            colSpan={5}
                                            className="text-center py-5"
                                        >
                                            <div className="d-flex flex-column align-items-center justify-content-center">
                                                <i
                                                    className="bi bi-folder-x text-muted"
                                                    style={{ fontSize: "4rem" }}
                                                ></i>
                                                <h5 className="fw-bold font-monospace mt-3 text-dark">
                                                    NO ACTIVITY LOGS FOUND
                                                </h5>
                                                <p className="text-muted small mb-0">
                                                    We couldn't find any records
                                                    matching your criteria in
                                                    the database.
                                                </p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : logs.length > 0 ? (
                                    logs.map((log) => {
                                        const fullName =
                                            log.user_full_name ||
                                            "Deleted User";

                                        return (
                                            <tr
                                                key={log.id}
                                                style={{
                                                    borderBottom:
                                                        "1px solid #000",
                                                }}
                                            >
                                                <td className="ps-4 py-3">
                                                    <div className="d-flex align-items-center">
                                                        <img
                                                            src={`https://ui-avatars.com/api/?name=${encodeURIComponent(fullName)}&background=random&color=fff`}
                                                            className="rounded-circle me-3 border border-2 border-dark shadow-sm"
                                                            width="45"
                                                            height="45"
                                                            alt="Avatar"
                                                        />
                                                        <div>
                                                            <div className="fw-bold text-dark">
                                                                {fullName}
                                                            </div>
                                                            <div className="small text-muted font-monospace">
                                                                {log.user_email}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="py-3 text-center">
                                                    <span
                                                        className={`badge rounded-0 border border-dark px-3 py-2 btn-action-retro ${getActionBadgeClass(
                                                            log.action,
                                                        )}`}
                                                    >
                                                        {log.action.toUpperCase()}
                                                    </span>
                                                </td>
                                                <td
                                                    className="py-3"
                                                    style={{
                                                        maxWidth: "300px",
                                                    }}
                                                >
                                                    <div
                                                        className="text-truncate fst-italic"
                                                        title={log.description}
                                                        style={{
                                                            cursor: "help",
                                                        }}
                                                    >
                                                        {log.description}
                                                    </div>
                                                </td>
                                                <td className="py-3 text-center font-monospace small fw-bold">
                                                    <span className="badge rounded-0 border border-dark text-white px-3 py-2 btn-action-retro bg-dark">
                                                        {log.ip_address}
                                                    </span>
                                                </td>
                                                <td className="text-end pe-4 py-3 font-monospace small fw-bold">
                                                    {formatDateTime(
                                                        log.created_at,
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td
                                            colSpan={5}
                                            className="text-center py-5"
                                        ></td>
                                    </tr>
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
                        Showing <strong>{totalLogs > 0 ? fromItem : 0}</strong>{" "}
                        to <strong>{toItem}</strong> of{" "}
                        <strong>{totalLogs}</strong> logs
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

            {isAdmin && (
                <ActivityLogModal
                    show={showModal}
                    type={modalType}
                    onClose={() => setShowModal(false)}
                    onSuccess={handleModalSuccess}
                    apiPrefix={apiPrefix}
                />
            )}

            <Loading show={loading} message={loadingMessage} />
        </div>
    );
}
