import React, { useEffect, useState } from "react";
import axios from "axios";
import Toast from "../../utils/toast";
import Loading from "../../utils/Loading";
import RecycleBinConfirmation from "../../components/RecycleBinConfirmation";

const BULK_ACTION_LIMIT = 50;

export default function RecycleBin({ apiPrefix = "/api" }) {
    const [userRole, setUserRole] = useState("");
    const [activeCategory, setActiveCategory] = useState("all");
    const [items, setItems] = useState([]);

    // UI & Loading States
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState("LOADING TRASH...");
    const [confirmConfig, setConfirmConfig] = useState({ show: false });

    // Pagination & Search States
    const [searchTerm, setSearchTerm] = useState("");
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [totalItems, setTotalItems] = useState(0);
    const [fromItem, setFromItem] = useState(0);
    const [toItem, setToItem] = useState(0);
    const [lastPage, setLastPage] = useState(1);

    const [selectedIds, setSelectedIds] = useState([]);

    const getToken = () =>
        localStorage.getItem("token") || sessionStorage.getItem("token");

    // FETCH USER ROLE (For RBAC)
    const fetchUserRole = async () => {
        try {
            const res = await axios.get(`${apiPrefix}/user`, {
                headers: { Authorization: `Bearer ${getToken()}` },
            });
            setUserRole(res.data.role);
        } catch (error) {
            console.error("Failed to load user info");
        }
    };

    // FETCH TRASH DATA
    const fetchTrash = async () => {
        setLoadingMessage(`FETCHING DELETED DATA...`);
        setLoading(true);
        try {
            const res = await axios.get(`${apiPrefix}/recycle-bin`, {
                params: {
                    type: activeCategory,
                    search: debouncedSearchTerm,
                    page: currentPage,
                    per_page: itemsPerPage,
                },
                headers: { Authorization: `Bearer ${getToken()}` },
            });

            setItems(res.data.data || []);
            setTotalItems(res.data.total || 0);
            setFromItem(res.data.from || 0);
            setToItem(res.data.to || 0);
            setLastPage(res.data.last_page || 1);
        } catch (error) {
            Toast.fire({ icon: "error", title: "Failed to load recycle bin." });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUserRole();
    }, []);

    useEffect(() => {
        const timerId = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm);
        }, 500);
        return () => clearTimeout(timerId);
    }, [searchTerm]);

    useEffect(() => {
        fetchTrash();
    }, [activeCategory, debouncedSearchTerm, currentPage, itemsPerPage]);

    const handleCategoryChange = (e) => {
        setActiveCategory(e.target.value);
        setCurrentPage(1);
        setSearchTerm("");
        setSelectedIds([]);
    };

    const handleSelectAll = (e) => {
        if (e.target.checked) {
            const idsToSelect = items
                .slice(0, BULK_ACTION_LIMIT)
                .map((item) => item.id);
            setSelectedIds(idsToSelect);
            if (items.length > BULK_ACTION_LIMIT) {
                Toast.fire({
                    icon: "info",
                    title: `Selection limited to ${BULK_ACTION_LIMIT} items only.`,
                });
            }
        } else {
            setSelectedIds([]);
        }
    };

    const handleSelectOne = (e, id) => {
        if (e.target.checked) {
            if (selectedIds.length >= BULK_ACTION_LIMIT) {
                Toast.fire({
                    icon: "warning",
                    title: `Limit reached! Max ${BULK_ACTION_LIMIT} items.`,
                });
                return;
            }
            setSelectedIds([...selectedIds, id]);
        } else {
            setSelectedIds(selectedIds.filter((itemId) => itemId !== id));
        }
    };

    // DISPLAY HELPERS
    const getDisplayName = (item, actualCategory) => {
        if (!item) return "";
        if (actualCategory === "students" || actualCategory === "users") {
            const last = item.last_name || "";
            const first = item.first_name || item.name || "";
            return last ? `${last}, ${first}` : first;
        }
        if (actualCategory === "sections" || actualCategory === "statuses")
            return item.name;
        if (actualCategory === "requests")
            return item.type || "Document Request";
        if (actualCategory === "maintenances")
            return item.message || "Maintenance Log";

        return item.code || "Unknown";
    };

    const handleActionClick = (type, payloadId = null) => {
        const ids = payloadId ? [payloadId] : selectedIds;
        if (ids.length === 0) return;

        const isDelete = type === "delete";

        setConfirmConfig({
            show: true,
            actionType: type,
            payloadIds: ids,
            title: isDelete
                ? `PERMANENTLY DELETE ${ids.length} ITEM(S)?`
                : `RESTORE ${ids.length} ITEM(S)?`,
            message: isDelete
                ? "This action cannot be undone. Data will be removed from the database forever."
                : "The selected data will be returned to the active list.",
            confirmText: isDelete ? "YES, DELETE FOREVER" : "YES, RESTORE",
            confirmColor: isDelete ? "#F96E5B" : "#27ae60",
            iconClass: isDelete ? "bi-trash-fill" : "bi-arrow-counterclockwise",
        });
    };

    const handleConfirmAction = async () => {
        const { actionType, payloadIds } = confirmConfig;
        setConfirmConfig({ show: false });

        setActionLoading(true);
        setLoadingMessage(
            actionType === "delete" ? "DELETING DATA..." : "RESTORING DATA...",
        );

        try {
            // Group payload to support "ALL ITEMS" mixed submissions
            const selections = payloadIds.map((id) => {
                const matchedItem = items.find((i) => i.id === id);
                return { id: id, type: matchedItem.item_category };
            });

            const endpoint =
                actionType === "delete" ? "force-delete" : "restore";
            const method = actionType === "delete" ? axios.delete : axios.post;

            const config =
                actionType === "delete"
                    ? {
                          data: { selections },
                          headers: { Authorization: `Bearer ${getToken()}` },
                      }
                    : { selections };

            const res = await method(
                `${apiPrefix}/recycle-bin/${endpoint}`,
                actionType === "delete" ? config : config,
                actionType === "delete"
                    ? undefined
                    : { headers: { Authorization: `Bearer ${getToken()}` } },
            );

            Toast.fire({ icon: "success", title: res.data.message });
            setSelectedIds([]);

            if (items.length === payloadIds.length && currentPage > 1) {
                setCurrentPage((prev) => prev - 1);
            } else {
                fetchTrash();
            }
        } catch (error) {
            const errorMsg =
                error.response?.data?.message ||
                error.response?.data?.errors?.selections?.[0] ||
                "Action failed due to a server error.";
            Toast.fire({ icon: "error", title: errorMsg });
        } finally {
            setActionLoading(false);
        }
    };

    const tableActionBtnStyle = {
        width: "35px",
        height: "35px",
        transition: "all 0.2s ease-in-out",
        boxShadow: "2px 2px 0 #000",
    };

    return (
        <div className="container-fluid fade-in mb-5">
            <div
                className="d-flex justify-content-between align-items-center mb-4 pb-3"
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
                        Restore or Permanently Delete Data
                    </p>
                </div>

                <div className="d-flex gap-2">
                    {selectedIds.length > 0 && (
                        <>
                            <button
                                className="btn btn-success btn-press-retro border-2 border-dark fw-bold px-4 py-2 d-flex align-items-center justify-content-center gap-2 text-white"
                                onClick={() => handleActionClick("restore")}
                            >
                                <i className="bi bi-arrow-counterclockwise"></i>{" "}
                                RESTORE ({selectedIds.length})
                            </button>

                            {(userRole === "admin" || userRole === "head") && (
                                <button
                                    className="btn btn-danger btn-press-retro border-2 border-dark fw-bold px-4 py-2 d-flex align-items-center justify-content-center gap-2 text-white"
                                    onClick={() => handleActionClick("delete")}
                                >
                                    <i className="bi bi-trash-fill"></i> DELETE
                                    ({selectedIds.length})
                                </button>
                            )}
                        </>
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
                            style={{ maxWidth: "200px" }}
                            value={activeCategory}
                            onChange={handleCategoryChange}
                        >
                            <option value="all">ALL ITEMS</option>
                            <option value="students">STUDENTS</option>
                            <option value="users">USERS / ADMINS</option>
                            <option value="requests">REQUESTS</option>
                            <option value="sections">SECTIONS</option>
                            <option value="strands">STRANDS</option>
                            <option value="subjects">SUBJECTS</option>

                            {/* Rule 1: Admin only elements */}
                            {userRole === "admin" && (
                                <option value="statuses">STATUSES</option>
                            )}
                            {userRole === "admin" && (
                                <option value="maintenances">
                                    MAINTENANCES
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
                            placeholder="Search trash..."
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
                                            checked={
                                                selectedIds.length > 0 &&
                                                selectedIds.length ===
                                                    Math.min(
                                                        items.length,
                                                        BULK_ACTION_LIMIT,
                                                    )
                                            }
                                        />
                                    </th>
                                    <th className="py-3 font-monospace text-dark">
                                        Deleted Item Name
                                    </th>
                                    <th className="py-3 font-monospace text-dark">
                                        Details
                                    </th>
                                    <th className="py-3 font-monospace text-dark text-center">
                                        Date Deleted
                                    </th>

                                    {userRole === "admin" && (
                                        <th className="py-3 font-monospace text-dark text-center">
                                            ID
                                        </th>
                                    )}

                                    <th className="text-end pe-4 py-3 font-monospace text-dark">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.length === 0 && !loading ? (
                                    <tr>
                                        <td
                                            colSpan={
                                                userRole === "admin" ? "6" : "5"
                                            }
                                            className="text-center py-5"
                                        >
                                            <div className="d-flex flex-column align-items-center justify-content-center">
                                                <i
                                                    className="bi bi-recycle text-muted"
                                                    style={{ fontSize: "4rem" }}
                                                ></i>
                                                <h5 className="fw-bold font-monospace mt-3 text-dark text-uppercase">
                                                    RECYCLE BIN IS EMPTY
                                                </h5>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    items.map((item) => {
                                        const actualCat = item.item_category;
                                        return (
                                            <tr
                                                key={item.id}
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
                                                            item.id,
                                                        )}
                                                        onChange={(e) =>
                                                            handleSelectOne(
                                                                e,
                                                                item.id,
                                                            )
                                                        }
                                                    />
                                                </td>
                                                <td className="py-3 fw-bold font-monospace text-danger">
                                                    {getDisplayName(
                                                        item,
                                                        actualCat,
                                                    )}
                                                    {activeCategory ===
                                                        "all" && (
                                                        <span
                                                            className="badge bg-dark text-white border border-dark rounded-0 mt-1 d-block"
                                                            style={{
                                                                width: "max-content",
                                                                fontSize:
                                                                    "0.65rem",
                                                            }}
                                                        >
                                                            {actualCat.toUpperCase()}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-3 small">
                                                    {actualCat ===
                                                        "students" && (
                                                        <span className="text-muted">
                                                            LRN: {item.lrn}
                                                        </span>
                                                    )}
                                                    {actualCat === "users" && (
                                                        <span className="badge bg-light text-dark border border-dark rounded-0">
                                                            {item.role}
                                                        </span>
                                                    )}
                                                    {actualCat ===
                                                        "sections" && (
                                                        <span className="badge bg-light text-dark border border-dark rounded-0">
                                                            {item.strand
                                                                ?.code || "N/A"}
                                                        </span>
                                                    )}
                                                    {actualCat ===
                                                        "requests" && (
                                                        <span
                                                            className="text-muted fst-italic text-truncate d-inline-block"
                                                            style={{
                                                                maxWidth:
                                                                    "200px",
                                                            }}
                                                        >
                                                            {item.purpose ||
                                                                "No Purpose Provided"}
                                                        </span>
                                                    )}
                                                    {actualCat ===
                                                        "statuses" && (
                                                        <span
                                                            className="text-muted fst-italic text-truncate d-inline-block"
                                                            style={{
                                                                maxWidth:
                                                                    "200px",
                                                            }}
                                                        >
                                                            {item.description}
                                                        </span>
                                                    )}
                                                    {actualCat ===
                                                        "maintenances" && (
                                                        <span
                                                            className={`badge border border-dark rounded-0 ${item.is_enabled ? "bg-success text-white" : "bg-danger text-white"}`}
                                                        >
                                                            {item.is_enabled
                                                                ? "Enabled"
                                                                : "Disabled"}
                                                        </span>
                                                    )}
                                                    {(actualCat === "strands" ||
                                                        actualCat ===
                                                            "subjects") && (
                                                        <span
                                                            className="text-muted fst-italic text-truncate d-inline-block"
                                                            style={{
                                                                maxWidth:
                                                                    "200px",
                                                            }}
                                                        >
                                                            {item.description}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-3 small text-muted text-center font-monospace">
                                                    {new Date(
                                                        item.deleted_at,
                                                    ).toLocaleDateString()}
                                                </td>

                                                {userRole === "admin" && (
                                                    <td className="py-3 small text-muted text-center font-monospace">
                                                        #
                                                        {item.id
                                                            .toString()
                                                            .substring(0, 8)}
                                                    </td>
                                                )}

                                                <td className="text-end pe-4 py-3">
                                                    <div className="d-flex justify-content-end gap-2">
                                                        <button
                                                            className="btn btn-sm rounded-circle border-2 border-dark fw-bold btn-action-retro d-flex align-items-center justify-content-center"
                                                            style={{
                                                                ...tableActionBtnStyle,
                                                                backgroundColor:
                                                                    "#27ae60",
                                                            }}
                                                            onClick={() =>
                                                                handleActionClick(
                                                                    "restore",
                                                                    item.id,
                                                                )
                                                            }
                                                            title="Restore Item"
                                                        >
                                                            <i className="bi bi-arrow-counterclockwise text-white"></i>
                                                        </button>

                                                        {(userRole ===
                                                            "admin" ||
                                                            userRole ===
                                                                "head") && (
                                                            <button
                                                                className="btn btn-sm rounded-circle border-2 border-dark fw-bold btn-action-retro d-flex align-items-center justify-content-center"
                                                                style={{
                                                                    ...tableActionBtnStyle,
                                                                    backgroundColor:
                                                                        "#F96E5B",
                                                                }}
                                                                onClick={() =>
                                                                    handleActionClick(
                                                                        "delete",
                                                                        item.id,
                                                                    )
                                                                }
                                                                title="Permanently Delete Item"
                                                            >
                                                                <i className="bi bi-trash-fill text-white"></i>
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
                    className="card-footer bg-white py-3 px-4 d-flex justify-content-between align-items-center"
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

            <RecycleBinConfirmation
                {...confirmConfig}
                onCancel={() => setConfirmConfig({ show: false })}
                onConfirm={handleConfirmAction}
            />

            <Loading show={loading || actionLoading} message={loadingMessage} />
        </div>
    );
}
