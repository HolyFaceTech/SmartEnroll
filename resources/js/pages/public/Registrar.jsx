import React from "react";

export default function Registrar() {
    const staffMembers = [
        {
            name: "Jose Sixto González Dantes III",
            position: "Chief Registrar",
            role: "head",
            image: "/images/1.jpg",
        },
        {
            name: "Maria Altheyah Sofia Olivar Ablan",
            position: "Assistant Registrar",
            role: "staff",
            image: "/images/2.jpg",
        },
        {
            name: "Jason Joseph Francis Carlos Diaz Ejercito",
            position: "Records Officer",
            role: "staff",
            image: "/images/3.jpg",
        },
    ];

    const head = staffMembers.find((s) => s.role === "head");
    const staff = staffMembers.filter((s) => s.role === "staff");

    const StaffCard = ({ person }) => (
        <div
            className="card-retro h-100 border-3 border-dark bg-white"
            onMouseEnter={(e) =>
                (e.currentTarget.style.transform = "translate(-4px, -4px)")
            }
            onMouseLeave={(e) =>
                (e.currentTarget.style.transform = "translate(0, 0)")
            }
        >
            <div className="card-body text-center p-4">
                <div
                    className="mb-4 mx-auto border border-3 border-dark rounded-circle overflow-hidden bg-light"
                    style={{ width: "120px", height: "120px" }}
                >
                    <img
                        src={person.image}
                        alt={person.name}
                        className="w-100 h-100 object-fit-cover"
                        onError={(e) => {
                            e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                person.name,
                            )}&background=3F9AAE&color=fff&size=120&bold=true`;
                        }}
                    />
                </div>

                <h5 className="fw-black text-uppercase mb-1">{person.name}</h5>
                <span
                    className={`badge border border-dark rounded-0 px-3 py-2 shadow-sm btn-action-retro ${
                        person.role === "head"
                            ? "bg-warning text-dark"
                            : "bg-dark text-white"
                    }`}
                >
                    {person.position}
                </span>
            </div>
        </div>
    );

    return (
        <div className="container py-5 font-monospace">
            <div className="text-center mb-5">
                <h1
                    className="fw-black text-uppercase mb-2"
                    style={{ textShadow: "2px 2px 0px #F4D03F" }}
                >
                    <i className="bi bi-people-fill me-3"></i>Our Registrar Team
                </h1>
                <p className="text-muted fw-bold">
                    Dedicated professionals ready to assist with your academic
                    records.
                </p>
            </div>

            {head && (
                <div className="row justify-content-center gx-4 gy-0">
                    <div className="col-md-4 col-sm-8">
                        <StaffCard person={head} />
                    </div>
                </div>
            )}

            {head && staff.length > 0 && (
                <div className="d-none d-sm-flex justify-content-center">
                    <div
                        style={{
                            width: "3px",
                            height: "32px",
                            backgroundColor: "#000",
                        }}
                    />
                </div>
            )}

            <div className="row justify-content-center gx-4 gy-0">
                {staff.map((person, idx) => {
                    const isFirst = idx === 0;
                    const isLast = idx === staff.length - 1;
                    const isOnly = staff.length === 1;

                    return (
                        <div
                            className={`col-md-4 col-sm-6 d-flex flex-column ${
                                idx > 0 ? "mt-4 mt-sm-0" : ""
                            }`}
                            key={idx}
                        >
                            <div
                                className="d-none d-sm-block position-relative flex-shrink-0"
                                style={{ height: "42px" }}
                            >
                                {!isOnly && (
                                    <div
                                        style={{
                                            position: "absolute",
                                            top: 0,
                                            left: isFirst
                                                ? "calc(50% - 1.5px)"
                                                : "-0.75rem",
                                            right: isLast
                                                ? "calc(50% - 1.5px)"
                                                : "-0.75rem",
                                            height: "3px",
                                            backgroundColor: "#000",
                                            borderRadius: "2px",
                                        }}
                                    />
                                )}

                                <svg
                                    width="24"
                                    height="42"
                                    viewBox="0 0 24 42"
                                    fill="none"
                                    xmlns="http://www.w3.org/2000/svg"
                                    style={{
                                        position: "absolute",
                                        top: 0,
                                        left: "50%",
                                        transform: "translateX(-50%)",
                                        overflow: "visible",
                                    }}
                                >
                                    <line
                                        x1="12"
                                        y1="1.5"
                                        x2="12"
                                        y2="36"
                                        stroke="#000"
                                        strokeWidth="3"
                                        strokeLinecap="round"
                                    />
                                    <polyline
                                        points="4,28 12,37 20,28"
                                        fill="none"
                                        stroke="#000"
                                        strokeWidth="3"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </div>

                            {idx === 0 && (
                                <div className="d-flex d-sm-none justify-content-center py-2 flex-shrink-0">
                                    <svg
                                        width="24"
                                        height="34"
                                        viewBox="0 0 24 34"
                                        fill="none"
                                        xmlns="http://www.w3.org/2000/svg"
                                    >
                                        <line
                                            x1="12"
                                            y1="0"
                                            x2="12"
                                            y2="28"
                                            stroke="#000"
                                            strokeWidth="3"
                                            strokeLinecap="round"
                                        />
                                        <polyline
                                            points="4,20 12,29 20,20"
                                            fill="none"
                                            stroke="#000"
                                            strokeWidth="3"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        />
                                    </svg>
                                </div>
                            )}

                            <div className="flex-grow-1">
                                <StaffCard person={person} />
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
