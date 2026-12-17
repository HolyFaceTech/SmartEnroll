import React, { useEffect, useState } from "react";

export default function RetroPagination({
    currentPage = 1,
    lastPage = 1,
    total = 0,
    from = 0,
    to = 0,
    itemLabel = "items",
    onPageChange,
    disabled = false,
    variant = "footer", // "footer" | "card" | "plain"
    showSummary = true,
    compact = false,
}) {
    const safeLastPage = Math.max(1, Number(lastPage) || 1);
    const safeCurrentPage = Math.min(
        Math.max(1, Number(currentPage) || 1),
        safeLastPage,
    );

    const [jumpValue, setJumpValue] = useState(String(safeCurrentPage));

    useEffect(() => {
        setJumpValue(String(safeCurrentPage));
    }, [safeCurrentPage]);

    const goToPage = (target) => {
        if (disabled) return;
        const clamped = Math.min(Math.max(1, target), safeLastPage);
        if (clamped !== safeCurrentPage) {
            onPageChange?.(clamped);
        }
    };

    const handleJumpChange = (e) => {
        const digitsOnly = e.target.value.replace(/\D/g, "");
        setJumpValue(digitsOnly);
    };

    const handleJumpSubmit = (e) => {
        e.preventDefault();
        const parsed = parseInt(jumpValue, 10);
        if (Number.isNaN(parsed)) {
            setJumpValue(String(safeCurrentPage));
            return;
        }
        const clamped = Math.min(Math.max(1, parsed), safeLastPage);
        setJumpValue(String(clamped));
        goToPage(clamped);
    };

    const isFirst = safeCurrentPage <= 1 || disabled;
    const isLast = safeCurrentPage >= safeLastPage || disabled;
    const isPlain = variant === "plain";
    const showJumpControls = !compact && safeLastPage > 5;

    const btnClass =
        `page-link border-2 border-dark text-dark fw-bold rounded-0 font-monospace text-nowrap ${
            compact || isPlain ? "px-2 py-1" : ""
        }`.trim();

    const controlFontStyle = compact
        ? { fontSize: "0.7rem" }
        : isPlain
          ? { fontSize: "0.78rem" }
          : undefined;

    let wrapperClass =
        "card-footer bg-white py-3 px-4 d-flex flex-wrap justify-content-between align-items-center gap-2";
    let wrapperStyle = { borderTop: "2px solid black" };

    if (variant === "card") {
        wrapperClass =
            "card-retro bg-white py-3 px-4 d-flex flex-wrap justify-content-between align-items-center gap-3";
        wrapperStyle = undefined;
    } else if (isPlain) {
        wrapperClass =
            "py-3 d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2";
        wrapperStyle = { borderTop: "2px solid black" };
    } else if (compact) {
        wrapperClass =
            "card-footer bg-white py-2 px-3 d-flex flex-wrap justify-content-end align-items-center gap-2";
        wrapperStyle = { borderTop: "2px solid black" };
    }

    return (
        <div className={wrapperClass} style={wrapperStyle}>
            {showSummary && !compact && (
                <small
                    className="text-muted font-monospace text-nowrap"
                    style={isPlain ? { fontSize: "0.78rem" } : undefined}
                >
                    Showing{" "}
                    <strong>{(total > 0 ? from : 0).toLocaleString()}</strong>{" "}
                    to <strong>{(to || 0).toLocaleString()}</strong> of{" "}
                    <strong>{(total || 0).toLocaleString()}</strong> {itemLabel}
                </small>
            )}

            <div className="d-flex flex-wrap align-items-stretch gap-1">
                <nav aria-label={`${itemLabel} pagination`}>
                    <ul className="pagination pagination-sm mb-0 flex-nowrap h-100">
                        {showJumpControls && (
                            <li
                                className={`page-item ${isFirst ? "disabled" : ""}`}
                            >
                                <button
                                    type="button"
                                    className={`${btnClass} me-1 h-100`}
                                    style={controlFontStyle}
                                    disabled={isFirst}
                                    onClick={() => goToPage(1)}
                                    title="First Page"
                                    aria-label="First Page"
                                >
                                    &laquo;
                                </button>
                            </li>
                        )}

                        <li
                            className={`page-item ${isFirst ? "disabled" : ""}`}
                        >
                            <button
                                type="button"
                                className={`${btnClass} me-1 h-100`}
                                style={controlFontStyle}
                                disabled={isFirst}
                                onClick={() => goToPage(safeCurrentPage - 1)}
                            >
                                &lsaquo; PREV
                            </button>
                        </li>

                        <li className="page-item disabled">
                            <span
                                className={`${btnClass} mx-1 bg-warning h-100 d-inline-flex align-items-center`}
                                style={controlFontStyle}
                            >
                                PAGE {safeCurrentPage.toLocaleString()} OF{" "}
                                {safeLastPage.toLocaleString()}
                            </span>
                        </li>

                        <li className={`page-item ${isLast ? "disabled" : ""}`}>
                            <button
                                type="button"
                                className={`${btnClass} ms-1 h-100`}
                                style={controlFontStyle}
                                disabled={isLast}
                                onClick={() => goToPage(safeCurrentPage + 1)}
                            >
                                NEXT &rsaquo;
                            </button>
                        </li>

                        {showJumpControls && (
                            <li
                                className={`page-item ${isLast ? "disabled" : ""}`}
                            >
                                <button
                                    type="button"
                                    className={`${btnClass} ms-1 h-100`}
                                    style={controlFontStyle}
                                    disabled={isLast}
                                    onClick={() => goToPage(safeLastPage)}
                                    title="Last Page"
                                    aria-label="Last Page"
                                >
                                    &raquo;
                                </button>
                            </li>
                        )}
                    </ul>
                </nav>

                {showJumpControls && (
                    <form
                        onSubmit={handleJumpSubmit}
                        className="d-flex align-items-stretch gap-1 ms-1 font-monospace"
                    >
                        <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            value={jumpValue}
                            onChange={handleJumpChange}
                            disabled={disabled}
                            aria-label="Jump to page"
                            title={`Enter page (1-${safeLastPage.toLocaleString()})`}
                            className="border border-2 border-dark rounded-0 bg-white text-dark fw-bold text-center font-monospace px-1"
                            style={{
                                width: isPlain ? "46px" : "56px",
                                outline: "none",
                                ...(controlFontStyle || {
                                    fontSize: "0.875rem",
                                }),
                            }}
                        />
                        <button
                            type="submit"
                            disabled={disabled}
                            title="Go to page"
                            aria-label="Go to page"
                            className="btn btn-sm btn-dark border-2 border-dark rounded-0 fw-bold font-monospace px-2 d-inline-flex align-items-center justify-content-center"
                            style={controlFontStyle}
                        >
                            <i className="bi bi-arrow-return-left"></i>
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
}
