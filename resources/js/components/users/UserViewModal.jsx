import React from "react";

export default function UserViewModal({ show, selectedUser, onClose }) {
    if (!show || !selectedUser) return null;

    const calculateAge = (dob) => {
        if (!dob) return "";
        const birthDate = new Date(dob);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
            age--;
        }
        return age;
    };

    let formattedBirthday = "";
    let displayBirthday = "";

    if (selectedUser.birthday) {
        if (selectedUser.birthday.includes("T")) {
            const d = new Date(selectedUser.birthday);
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, "0");
            const day = String(d.getDate()).padStart(2, "0");
            formattedBirthday = `${year}-${month}-${day}`;
            displayBirthday = d.toLocaleDateString();
        } else {
            formattedBirthday = selectedUser.birthday.split(" ")[0];
            const [year, month, day] = formattedBirthday.split("-");
            displayBirthday = new Date(
                year,
                month - 1,
                day,
            ).toLocaleDateString();
        }
    }

    const computedAge = calculateAge(formattedBirthday);
    const fullName =
        `${selectedUser.first_name || ""} ${selectedUser.middle_name ? selectedUser.middle_name[0] + "." : ""} ${selectedUser.last_name || ""} ${selectedUser.suffix || ""}`.trim();

    const getStatusColor = (status) => {
        const s = status?.toLowerCase();
        if (s === "active") return "bg-success text-white";
        if (s === "inactive") return "bg-danger text-white";
        return "bg-secondary text-white";
    };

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
                <div className="modal-dialog modal-dialog-centered">
                    <div className="modal-content card-retro border-2 border-dark shadow">
                        <div
                            className="modal-header border-bottom border-dark text-white"
                            style={{ backgroundColor: "var(--color-primary)" }}
                        >
                            <h5 className="modal-title fw-bold font-monospace">
                                <i className="bi bi-person-badge-fill me-2"></i>
                                USER PROFILE
                            </h5>
                            <button
                                type="button"
                                className="btn-close btn-close-white"
                                onClick={onClose}
                            ></button>
                        </div>

                        <div className="modal-body bg-light">
                            <div className="text-center mb-4 mt-2">
                                <img
                                    src={`https://ui-avatars.com/api/?name=${fullName}&background=random&color=fff&size=128`}
                                    className="rounded-circle border border-dark border-2 mb-3 bg-white shadow-sm"
                                    style={{ width: "80px", height: "80px" }}
                                    alt="Avatar"
                                />
                                <h4
                                    className="fw-black text-dark mb-1 font-monospace text-uppercase"
                                    style={{ letterSpacing: "1px" }}
                                >
                                    {fullName}
                                </h4>
                                <div className="text-primary font-monospace fw-bold mb-3">
                                    <i className="bi bi-envelope-at-fill text-danger me-2">
                                        :
                                    </i>
                                    {selectedUser.email}
                                </div>
                                <div
                                    className={`d-inline-block px-4 py-2 border border-2 border-dark font-monospace ${getStatusColor(selectedUser.status)}`}
                                    style={{
                                        boxShadow: "4px 4px 0 rgba(0,0,0,0.2)",
                                        fontWeight: "bold",
                                        letterSpacing: "2px",
                                    }}
                                >
                                    {selectedUser.status
                                        ? selectedUser.status.toUpperCase()
                                        : "N/A"}
                                </div>
                            </div>

                            <div className="card border-2 border-dark mb-4">
                                <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                    <i className="bi bi-card-list me-2"></i>{" "}
                                    INFORMATION DETAILS
                                </div>
                                <div className="card-body p-3 bg-white">
                                    {[
                                        {
                                            label: "Role",
                                            icon: "bi-shield-lock",
                                            value: selectedUser.role.toUpperCase(),
                                            color: "text-primary",
                                        },
                                        {
                                            label: "Contact",
                                            icon: "bi-telephone",
                                            value: selectedUser.contact_number,
                                        },
                                        {
                                            label: "Birthday",
                                            icon: "bi-calendar-event",
                                            value: displayBirthday,
                                        },
                                        {
                                            label: "Age",
                                            icon: "bi-hourglass-split",
                                            value: computedAge
                                                ? `${computedAge} years old`
                                                : "",
                                        },
                                        {
                                            label: "Gender",
                                            icon: "bi-gender-ambiguous",
                                            value: selectedUser.gender,
                                        },
                                    ].map((row, idx, arr) => (
                                        <div
                                            key={row.label}
                                            className={`d-flex justify-content-between align-items-center py-3 ${idx !== arr.length - 1 ? "border-bottom border-dark border-1" : ""}`}
                                            style={
                                                idx !== arr.length - 1
                                                    ? {
                                                          borderBottomStyle:
                                                              "dashed",
                                                      }
                                                    : {}
                                            }
                                        >
                                            <span className="fw-bold text-dark small text-uppercase font-monospace">
                                                <i
                                                    className={`bi ${row.icon} me-2`}
                                                ></i>
                                                {row.label}:
                                            </span>
                                            <span
                                                className={`fw-bolder text-uppercase text-end font-monospace ${row.color || "text-dark"}`}
                                                style={{
                                                    maxWidth: "60%",
                                                    wordBreak: "break-word",
                                                }}
                                            >
                                                {row.value}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="text-center mt-3">
                                <p className="small text-muted mb-3 fst-italic font-monospace">
                                    * This is a system-generated user record
                                </p>
                            </div>

                            <div className="d-flex justify-content-end gap-2 pt-3 border-top border-dark">
                                <button
                                    type="button"
                                    className="btn btn-dark fw-bold px-4 btn-press-retro font-monospace"
                                    onClick={onClose}
                                >
                                    CLOSE
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
