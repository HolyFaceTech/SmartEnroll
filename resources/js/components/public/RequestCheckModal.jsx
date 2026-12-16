import React, { useState } from "react";
import axios from "axios";
import Toast from "../../utils/toast";
import Loading from "../../utils/Loading";

export default function RequestCheckModal({ show, onClose, onProceed }) {
    const [loading, setLoading] = useState(false);
    const [lrn, setLrn] = useState("");
    const [dob, setDob] = useState("");

    const handleVerify = async (e) => {
        e.preventDefault();
        if (lrn.length !== 12) {
            return Toast.fire({
                icon: "warning",
                title: "LRN must be exactly 12 digits.",
            });
        }
        if (!dob) {
            return Toast.fire({
                icon: "warning",
                title: "Please enter your Date of Birth.",
            });
        }

        setLoading(true);
        try {
            const res = await axios.post("/api/public/verify-request", {
                lrn: lrn,
                date_of_birth: dob,
            });

            const verifiedData = { ...res.data, lrn };
            setLrn("");
            setDob("");

            if (onProceed) {
                onProceed(verifiedData);
            }
        } catch (error) {
            const msg =
                error.response?.status === 429
                    ? error.response?.data?.message ||
                      "Too many attempts. Please try again in a minute."
                    : error.response?.data?.message ||
                      "Record not found. Please visit the Registrar's Office.";

            Toast.fire({
                icon: "error",
                title: msg,
            });
        } finally {
            setLoading(false);
        }
    };

    const resetAndClose = () => {
        setLrn("");
        setDob("");
        onClose();
    };

    if (!show) return null;

    const headerBgColor = "#F4D03F";

    return (
        <>
            <div
                className="modal-backdrop fade show"
                style={{ zIndex: 1045 }}
            ></div>
            <div
                className="modal fade show d-block"
                tabIndex="-1"
                style={{ zIndex: 1050, overflowY: "auto" }}
            >
                <div className="modal-dialog modal-dialog-centered modal-lg">
                    <div className="modal-content card-retro border-2 border-dark shadow">
                        <div
                            className="modal-header border-bottom border-dark text-dark"
                            style={{ backgroundColor: headerBgColor }}
                        >
                            <h5 className="modal-title fw-bold font-monospace">
                                <i className="bi bi-folder-fill me-2"></i>
                                DOCUMENT REQUEST
                            </h5>
                            <button
                                type="button"
                                className="btn-close"
                                onClick={resetAndClose}
                                disabled={loading}
                            ></button>
                        </div>

                        <div className="modal-body bg-light">
                            <form onSubmit={handleVerify}>
                                <div className="card border-2 border-dark mb-4">
                                    <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                        <i className="bi bi-shield-lock-fill me-2"></i>{" "}
                                        SECURITY VERIFICATION
                                    </div>
                                    <div className="card-body row g-3">
                                        <div className="col-12">
                                            <p className="small text-muted font-monospace fst-italic mb-1">
                                                Please enter your details to
                                                verify your identity and access
                                                the request form.
                                            </p>
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label small fw-bold font-monospace">
                                                <i className="bi bi-upc-scan me-1"></i>{" "}
                                                LEARNER REFERENCE NO. (LRN){" "}
                                                <span className="text-danger">
                                                    *
                                                </span>
                                            </label>
                                            <input
                                                type="text"
                                                className="form-control border-dark fw-bold font-monospace text-center"
                                                placeholder="12-digit LRN"
                                                value={lrn}
                                                onChange={(e) =>
                                                    setLrn(
                                                        e.target.value
                                                            .replace(/\D/g, "")
                                                            .slice(0, 12),
                                                    )
                                                }
                                                required
                                                disabled={loading}
                                            />
                                        </div>
                                        <div className="col-md-6">
                                            <label className="form-label small fw-bold font-monospace">
                                                <i className="bi bi-calendar-event-fill me-1"></i>{" "}
                                                DATE OF BIRTH{" "}
                                                <span className="text-danger">
                                                    *
                                                </span>
                                            </label>
                                            <input
                                                type="date"
                                                className="form-control border-dark fw-bold font-monospace text-center"
                                                value={dob}
                                                onChange={(e) =>
                                                    setDob(e.target.value)
                                                }
                                                required
                                                disabled={loading}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top border-dark">
                                    <button
                                        type="button"
                                        className="btn btn-dark fw-bold px-4 btn-press-retro font-monospace"
                                        onClick={resetAndClose}
                                        disabled={loading}
                                    >
                                        CANCEL
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn border-2 border-dark fw-bold px-4 btn-press-retro text-dark font-monospace"
                                        style={{
                                            backgroundColor: headerBgColor,
                                        }}
                                        disabled={loading}
                                    >
                                        VERIFY
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>

            <Loading show={loading} message="VERIFYING IDENTITY..." />
        </>
    );
}
