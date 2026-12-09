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
                <>
                    <div className="d-none d-sm-flex justify-content-center">
                        <div
                            style={{
                                width: "3px",
                                height: "32px",
                                backgroundColor: "#000",
                            }}
                        />
                    </div>

                    <div
                        className="d-block d-sm-none position-relative"
                        style={{ height: "28px" }}
                    >
                        <div
                            style={{
                                position: "absolute",
                                top: 0,
                                left: "calc(50% - 1.5px)",
                                width: "3px",
                                height: "14px",
                                backgroundColor: "#000",
                            }}
                        />
                        <div
                            style={{
                                position: "absolute",
                                top: "12.5px",
                                left: "12px",
                                right: "calc(50% - 1.5px)",
                                height: "3px",
                                backgroundColor: "#000",
                            }}
                        />
                        <div
                            style={{
                                position: "absolute",
                                top: "12.5px",
                                left: "12px",
                                width: "3px",
                                bottom: 0,
                                backgroundColor: "#000",
                            }}
                        />
                    </div>
                </>
            )}

            <div className="row justify-content-center gx-4 gy-0">
                {staff.map((person, idx) => {
                    const isFirst = idx === 0;
                    const isLast = idx === staff.length - 1;
                    const isOnly = staff.length === 1;

                    return (
                        <div
                            className="col-md-4 col-sm-6 d-flex flex-column"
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

                            <div
                                className={`position-relative flex-grow-1 ${!isLast ? "pb-4 pb-sm-0" : ""}`}
                            >
                                <div
                                    className="d-block d-sm-none position-absolute top-0 start-0"
                                    style={{
                                        width: "34px",
                                        height: "100%",
                                        pointerEvents: "none",
                                    }}
                                >
                                    <div
                                        style={{
                                            position: "absolute",
                                            top: 0,
                                            left: "12px",
                                            width: "3px",
                                            height: isLast ? "50%" : "100%",
                                            backgroundColor: "#000",
                                        }}
                                    />
                                    <svg
                                        width="24"
                                        height="20"
                                        viewBox="0 0 24 20"
                                        fill="none"
                                        xmlns="http://www.w3.org/2000/svg"
                                        style={{
                                            position: "absolute",
                                            left: "12px",
                                            top: isLast
                                                ? "50%"
                                                : "calc(50% - 12px)",
                                            transform: "translateY(-50%)",
                                        }}
                                    >
                                        <line
                                            x1="1.5"
                                            y1="10"
                                            x2="20"
                                            y2="10"
                                            stroke="#000"
                                            strokeWidth="3"
                                            strokeLinecap="round"
                                        />
                                        <polyline
                                            points="13,3 21,10 13,17"
                                            fill="none"
                                            stroke="#000"
                                            strokeWidth="3"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        />
                                    </svg>
                                </div>

                                <div className="h-100 ps-5 ps-sm-0">
                                    <StaffCard person={person} />
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
