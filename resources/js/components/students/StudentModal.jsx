import React, { useEffect, useState, useRef } from "react";
import axios from "axios";
import Toast from "../../utils/toast";
import ConfirmationModal from "../shared/ConfirmationModal";
import Loading from "../../utils/Loading";

const StepIndicator = ({ num, label, icon, currentStep }) => {
    const isCompleted = currentStep > num;
    const isCurrent = currentStep === num;

    return (
        <div
            className="d-flex flex-column align-items-center"
            style={{ flex: 1, position: "relative" }}
        >
            <div
                className={`rounded-circle d-flex align-items-center justify-content-center fw-bold border border-2 border-dark mb-2 shadow-sm ${
                    isCurrent
                        ? "bg-warning text-dark scale-up"
                        : isCompleted
                          ? "bg-success text-white"
                          : "bg-light text-muted"
                }`}
                style={{
                    width: isCurrent ? "45px" : "35px",
                    height: isCurrent ? "45px" : "35px",
                    transition: "all 0.3s ease",
                    zIndex: 2,
                }}
            >
                {isCompleted ? (
                    <i className="bi bi-check-lg fs-5"></i>
                ) : (
                    <i className={`bi ${icon} ${isCurrent ? "fs-5" : ""}`}></i>
                )}
            </div>
            <small
                className={`fw-bold font-monospace text-uppercase text-center ${
                    isCurrent ? "text-dark" : "text-muted d-none d-md-block"
                }`}
                style={{ fontSize: "0.65rem", letterSpacing: "1px" }}
            >
                {label}
            </small>
        </div>
    );
};

const FieldLabel = ({ icon, text, required = false }) => (
    <label className="form-label small fw-bold font-monospace text-uppercase text-nowrap">
        <i className={`bi ${icon} me-1`}></i> {text}{" "}
        {required && <span className="text-danger ms-1">*</span>}
    </label>
);

export default function StudentModal({
    show,
    type,
    selectedStudent,
    strands,
    onClose,
    onSuccess,
    apiPrefix = "/api",
    openCorModal,
}) {
    const initialForm = {
        first_name: "",
        middle_name: "",
        last_name: "",
        suffix: "",
        date_of_birth: "",
        age: "",
        gender: "",
        place_of_birth: "",
        citizenship: "Filipino",
        civil_status: "",
        religion: "Born Again",
        home_address: "",
        provincial_address: "",

        email: "",
        contact_number: "",
        employer_name: "",
        employer_contact: "",

        father_name: "",
        father_occupation: "",
        father_contact: "",
        mother_name: "",
        mother_occupation: "",
        mother_contact: "",
        guardian_name: "",
        guardian_occupation: "",
        guardian_contact: "",

        student_number: "",
        lrn: "",
        current_school_attended: "",
        general_average: "",
        strand_id: "",
        grade_level: "",
        section_id: "",
        term: "",
        school_year: "",
        learning_modality: "",
        status: "",

        requirements: {
            psa: false,
            form137: false,
            good_moral: false,
            diploma: false,
            card: false,
            picture: false,
            saf_annex_e_g11: false,
            saf_annex_e_g12: false,
        },
        files: {
            psa: null,
            form137: null,
            good_moral: null,
            diploma: null,
            card: null,
            picture: null,
        },
    };

    const [formData, setFormData] = useState(initialForm);
    const [step, setStep] = useState(1);
    const [isLoading, setIsLoading] = useState(false);
    const [sectionsList, setSectionsList] = useState([]);
    const [confirmConfig, setConfirmConfig] = useState({ show: false });
    const [fileSizes, setFileSizes] = useState({});
    const [existingFiles, setExistingFiles] = useState({});
    const [removedFiles, setRemovedFiles] = useState([]);

    const formRef = useRef(null);
    const modalBodyRef = useRef(null);

    const getToken = () =>
        localStorage.getItem("token") || sessionStorage.getItem("token");

    const calculateAge = (dob) => {
        if (!dob) return "";
        const birthDate = new Date(dob);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        if (
            today.getMonth() - birthDate.getMonth() < 0 ||
            (today.getMonth() === birthDate.getMonth() &&
                today.getDate() < birthDate.getDate())
        )
            age--;
        return age;
    };

    useEffect(() => {
        if (show) {
            setStep(1);
            setFileSizes({});
            setExistingFiles({});
            setRemovedFiles([]);

            axios
                .get(`${apiPrefix}/sections`, {
                    headers: { Authorization: `Bearer ${getToken()}` },
                })
                .then((res) => {
                    const safeData = Array.isArray(res.data)
                        ? res.data
                        : res.data.data || [];
                    setSectionsList(safeData);
                })
                .catch(() => setSectionsList([]));

            if (type === "edit" && selectedStudent) {
                let parsedReqs =
                    typeof selectedStudent.requirements === "string"
                        ? JSON.parse(selectedStudent.requirements)
                        : selectedStudent.requirements;

                let formattedDOB = "";
                if (
                    selectedStudent.profile &&
                    selectedStudent.profile.date_of_birth
                ) {
                    const rawDob = selectedStudent.profile.date_of_birth;
                    if (rawDob.includes("T")) {
                        const d = new Date(rawDob);
                        const year = d.getFullYear();
                        const month = String(d.getMonth() + 1).padStart(2, "0");
                        const day = String(d.getDate()).padStart(2, "0");
                        formattedDOB = `${year}-${month}-${day}`;
                    } else {
                        formattedDOB = rawDob.split(" ")[0];
                    }
                }

                const rawData = {
                    ...initialForm,
                    ...selectedStudent,
                    ...selectedStudent.profile,
                    ...selectedStudent.family,
                };

                Object.keys(rawData).forEach((key) => {
                    if (rawData[key] === null) {
                        rawData[key] = "";
                    }
                });

                setFormData({
                    ...rawData,
                    date_of_birth: formattedDOB,
                    age: calculateAge(formattedDOB),
                    strand_id: selectedStudent.academic?.strand_id || "",
                    section_id: selectedStudent.academic?.section_id || "",
                    grade_level: selectedStudent.academic?.grade_level || "",
                    term: selectedStudent.academic?.term || "",
                    school_year: selectedStudent.academic?.school_year || "",
                    learning_modality:
                        selectedStudent.academic?.learning_modality || "",
                    current_school_attended:
                        selectedStudent.academic?.current_school_attended || "",
                    general_average:
                        selectedStudent.academic?.general_average || "",
                    student_number: selectedStudent.student_number || "",
                    status: selectedStudent.status || "",
                    requirements: {
                        ...initialForm.requirements,
                        ...(selectedStudent.requirement?.hard_copies ||
                            parsedReqs),
                    },
                    files: { ...initialForm.files },
                });

                if (selectedStudent.requirement) {
                    setExistingFiles({
                        psa: selectedStudent.requirement.psa,
                        form_137: selectedStudent.requirement.form_137,
                        good_moral: selectedStudent.requirement.good_moral,
                        diploma: selectedStudent.requirement.diploma,
                        form_138: selectedStudent.requirement.form_138,
                        photo_2x2: selectedStudent.requirement.photo_2x2,
                    });

                    const keysMap = {
                        psa: "psa",
                        form137: "form_137",
                        good_moral: "good_moral",
                        diploma: "diploma",
                        card: "form_138",
                        picture: "photo_2x2",
                    };

                    Object.keys(keysMap).forEach((reqId) => {
                        const fileUrl =
                            selectedStudent.requirement.file_urls?.[
                                keysMap[reqId]
                            ];
                        if (fileUrl) {
                            fetch(fileUrl, {
                                method: "HEAD",
                            })
                                .then((res) => {
                                    const size =
                                        res.headers.get("content-length");
                                    if (size) {
                                        setFileSizes((prev) => ({
                                            ...prev,
                                            [reqId]: (
                                                size /
                                                1024 /
                                                1024
                                            ).toFixed(2),
                                        }));
                                    }
                                })
                                .catch(() => {});
                        }
                    });
                }
            } else {
                setFormData(initialForm);
            }
        }
    }, [show, selectedStudent, type, apiPrefix]);

    const handleSafeClose = () => {
        setConfirmConfig({
            show: true,
            title: type === "create" ? "CANCEL CREATION?" : "CANCEL UPDATE?",
            message:
                "Are you sure you want to close? Any unsaved data will be lost.",
            confirmText: "YES, CLOSE IT",
            confirmColor: "#F4D03F",
            iconClass: "bi-question-circle-fill",
            isSubmitType: false,
        });
    };

    const handleConfirmAction = () => {
        if (confirmConfig.isSubmitType) {
            executeSubmit();
        } else {
            setConfirmConfig({ show: false });
            onClose();
        }
    };

    const handleChange = (e) => {
        const { name, value, checked } = e.target;

        if (
            [
                "lrn",
                "contact_number",
                "employer_contact",
                "father_contact",
                "mother_contact",
                "guardian_contact",
            ].includes(name)
        ) {
            const numericValue = value.replace(/\D/g, "");
            const maxLength = name === "lrn" ? 12 : 11;
            if (numericValue.length > maxLength) return;
            setFormData({ ...formData, [name]: numericValue });
            return;
        }

        if (name.startsWith("req_")) {
            setFormData((prev) => ({
                ...prev,
                requirements: {
                    ...prev.requirements,
                    [name.replace("req_", "")]: checked,
                },
            }));
        } else if (name === "date_of_birth") {
            setFormData({
                ...formData,
                date_of_birth: value,
                age: calculateAge(value),
            });
        } else if (name === "grade_level" && value === "11") {
            setFormData((prev) => ({
                ...prev,
                [name]: value,
                requirements: {
                    ...prev.requirements,
                    saf_annex_e_g12: false,
                },
            }));
        } else {
            setFormData({ ...formData, [name]: value });
        }
    };

    const handleFileChange = (reqId, file) => {
        if (!file) return;

        const allowedTypes = [
            "application/pdf",
            "image/jpeg",
            "image/jpg",
            "image/png",
        ];
        if (!allowedTypes.includes(file.type)) {
            Toast.fire({
                icon: "warning",
                title: "Invalid file type! Please upload PDF, JPG, JPEG, or PNG only.",
            });
            const fileInput = document.getElementById(`file_${reqId}`);
            if (fileInput) fileInput.value = "";
            return;
        }

        const MAX_FILE_SIZE_MB = 2;
        const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

        if (file.size > MAX_FILE_SIZE_BYTES) {
            Toast.fire({
                icon: "warning",
                title: `File is too large! Maximum allowed size is ${MAX_FILE_SIZE_MB}MB.`,
            });
            const fileInput = document.getElementById(`file_${reqId}`);
            if (fileInput) fileInput.value = "";
            return;
        }

        setFormData((prev) => ({
            ...prev,
            files: { ...prev.files, [reqId]: file },
        }));
    };

    const handleClearNewFile = (reqId) => {
        setFormData((prev) => ({
            ...prev,
            files: { ...prev.files, [reqId]: null },
        }));
        const fileInput = document.getElementById(`file_${reqId}`);
        if (fileInput) fileInput.value = "";
    };

    const handleRemoveExistingFile = (dbKey) => {
        setExistingFiles((prev) => ({ ...prev, [dbKey]: null }));
        setRemovedFiles((prev) => [...prev, dbKey]);
    };

    const handleNextStep = () => {
        if (formRef.current) {
            const fields = formRef.current.querySelectorAll(
                "input, select, textarea",
            );
            let isValid = true;

            for (let i = 0; i < fields.length; i++) {
                if (!fields[i].checkValidity()) {
                    fields[i].reportValidity();
                    isValid = false;
                    break;
                }
            }

            if (!isValid) return;
        }

        setStep((prev) => prev + 1);
        modalBodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    };

    const prevStep = () => {
        setStep((prev) => prev - 1);
        modalBodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleFormSubmit = (e) => {
        e.preventDefault();

        if (formRef.current && !formRef.current.reportValidity()) return;

        const actionName = type === "create" ? "CREATE" : "UPDATE";
        const btnColor = type === "create" ? "#3F9AAE" : "#F4D03F";
        const modalIconClass =
            type === "create" ? "bi-person-plus-fill" : "bi-pencil-square";
        const fullName =
            `${formData.first_name || ""} ${formData.middle_name ? formData.middle_name[0] + "." : ""} ${formData.last_name || ""} ${formData.suffix || ""}`.trim();

        setConfirmConfig({
            show: true,
            title: `CONFIRM ${actionName}?`,
            message: (
                <>
                    Are you sure you want to {actionName.toLowerCase()} the
                    records of <strong>{fullName}</strong>?
                </>
            ),
            confirmText: `YES, ${actionName}`,
            confirmColor: btnColor,
            iconClass: modalIconClass,
            isSubmitType: true,
        });
    };

    const executeSubmit = async () => {
        setConfirmConfig({ show: false });
        setIsLoading(true);

        const token =
            localStorage.getItem("token") || sessionStorage.getItem("token");
        const payload = new FormData();

        Object.keys(formData).forEach((key) => {
            if (key === "requirements") {
                payload.append(
                    "requirements",
                    JSON.stringify(formData.requirements),
                );
            } else if (key === "files") {
                Object.keys(formData.files).forEach((fileKey) => {
                    if (formData.files[fileKey]) {
                        payload.append(
                            `file_${fileKey}`,
                            formData.files[fileKey],
                        );
                    }
                });
            } else {
                const val =
                    formData[key] === null || formData[key] === undefined
                        ? ""
                        : formData[key];
                payload.append(key, val);
            }
        });

        if (removedFiles.length > 0) {
            payload.append("removed_files", JSON.stringify(removedFiles));
        }

        if (type === "edit") payload.append("_method", "PUT");

        try {
            const url =
                type === "create"
                    ? `${apiPrefix}/students`
                    : `${apiPrefix}/students/${selectedStudent.id}`;
            const res = await axios.post(url, payload, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "multipart/form-data",
                },
            });

            Toast.fire({ icon: "success", title: res.data.message });
            if (onSuccess) onSuccess();
            if (formData.status === "enrolled" && openCorModal)
                openCorModal(res.data.student || formData);

            onClose();
        } catch (error) {
            if (
                error.response &&
                error.response.status === 422 &&
                error.response.data.errors
            ) {
                const backendErrs = error.response.data.errors;
                const firstErrorKey = Object.keys(backendErrs)[0];
                const specificErrorMessage = backendErrs[firstErrorKey][0];
                Toast.fire({ icon: "warning", title: specificErrorMessage });
            } else {
                Toast.fire({
                    icon: "error",
                    title: error.response?.data?.message || "Action Failed",
                });
            }
        } finally {
            setIsLoading(false);
        }
    };

    if (!show) return null;

    const isUpdate = type === "edit";
    const headerBgColor = isUpdate ? "#F4D03F" : "var(--color-primary)";
    const headerTextColor = isUpdate ? "text-dark" : "text-white";

    const filteredSections = Array.isArray(sectionsList)
        ? sectionsList.filter(
              (s) =>
                  s.strand_id == formData.strand_id &&
                  s.grade_level == formData.grade_level,
          )
        : [];
    const safeStrands = Array.isArray(strands) ? strands : strands?.data || [];

    return (
        <>
            <div
                className="modal-backdrop fade show"
                style={{ zIndex: 1045 }}
            ></div>
            <div
                className="modal fade show d-block"
                tabIndex="-1"
                style={{ zIndex: 1050, overflowY: "hidden" }}
            >
                <div className="modal-dialog modal-dialog-centered modal-xl h-100 mt-0 mb-0 d-flex align-items-center">
                    <div
                        className="modal-content card-retro border-2 border-dark shadow"
                        style={{
                            maxHeight: "95vh",
                            display: "flex",
                            flexDirection: "column",
                        }}
                    >
                        <div
                            className={`modal-header border-bottom border-dark flex-shrink-0 ${headerTextColor}`}
                            style={{ backgroundColor: headerBgColor }}
                        >
                            <h5 className="modal-title fw-bold font-monospace text-uppercase">
                                {isUpdate ? (
                                    <>
                                        <i className="bi bi-pencil-square me-2"></i>
                                        UPDATE STUDENT
                                    </>
                                ) : (
                                    <>
                                        <i className="bi bi-person-plus-fill me-2"></i>
                                        CREATE STUDENT
                                    </>
                                )}
                            </h5>
                            <button
                                type="button"
                                className={`btn-close ${!isUpdate ? "btn-close-white" : ""}`}
                                onClick={handleSafeClose}
                            ></button>
                        </div>

                        <div
                            ref={modalBodyRef}
                            className="modal-body bg-light p-3 p-md-4 overflow-auto flex-grow-1 position-relative"
                        >
                            {isUpdate && (
                                <div className="text-center mb-4">
                                    <div
                                        className={`d-inline-block px-4 py-2 border border-2 border-dark font-monospace fw-bold text-uppercase shadow-sm ${
                                            formData.status === "enrolled"
                                                ? "bg-success text-white"
                                                : formData.status === "cleared"
                                                  ? "bg-primary text-white"
                                                  : formData.status ===
                                                      "on hold"
                                                    ? "bg-danger text-white"
                                                    : formData.status ===
                                                        "graduate"
                                                      ? "bg-info text-dark"
                                                      : formData.status ===
                                                          "drop out"
                                                        ? "bg-dark text-white"
                                                        : formData.status ===
                                                            "released"
                                                          ? "bg-secondary text-white"
                                                          : "bg-warning text-dark"
                                        }`}
                                    >
                                        STATUS:{" "}
                                        {formData.status
                                            ? formData.status
                                            : "PENDING"}
                                    </div>
                                    <div className="mt-2 fw-bold font-monospace text-dark d-flex align-items-center justify-content-center">
                                        <i className="bi bi-person-vcard me-2"></i>{" "}
                                        STUDENT NUMBER:{" "}
                                        {formData.student_number ? (
                                            <span className="text-primary fs-6 ms-1">
                                                {formData.student_number}
                                            </span>
                                        ) : (
                                            <span className="text-muted fst-italic ms-1">
                                                --------
                                            </span>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* STEP INDICATOR */}
                            <div className="d-flex justify-content-between mb-4 position-relative px-md-4 mt-2">
                                <div
                                    className="position-absolute top-50 start-0 w-100 border-top border-2 border-dark"
                                    style={{
                                        zIndex: 0,
                                        transform: "translateY(-10px)",
                                    }}
                                ></div>
                                <div className="position-relative w-100 d-flex justify-content-between">
                                    <StepIndicator
                                        num={1}
                                        label="Personal"
                                        icon="bi-person-lines-fill"
                                        currentStep={step}
                                    />
                                    <StepIndicator
                                        num={2}
                                        label="Contact"
                                        icon="bi-telephone-fill"
                                        currentStep={step}
                                    />
                                    <StepIndicator
                                        num={3}
                                        label="Employment"
                                        icon="bi-briefcase-fill"
                                        currentStep={step}
                                    />
                                    <StepIndicator
                                        num={4}
                                        label="Family"
                                        icon="bi-people-fill"
                                        currentStep={step}
                                    />
                                    <StepIndicator
                                        num={5}
                                        label="Academic"
                                        icon="bi-mortarboard-fill"
                                        currentStep={step}
                                    />
                                    <StepIndicator
                                        num={6}
                                        label="Requirements"
                                        icon="bi-folder-check"
                                        currentStep={step}
                                    />
                                </div>
                            </div>

                            {/* INSTRUCTIONS CARD */}
                            <div className="card border-2 border-dark mb-4">
                                <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace text-primary">
                                    <i className="bi bi-info-circle-fill me-2"></i>
                                    INSTRUCTIONS
                                </div>
                                <div className="card-body py-2 px-3 font-monospace">
                                    <ul className="mb-0 small text-muted">
                                        <li>
                                            Fill out all required fields marked
                                            with a red asterisk (
                                            <span className="text-danger fw-bold fs-6">
                                                *
                                            </span>
                                            ).
                                        </li>
                                        <li>
                                            Fields without an asterisk are
                                            optional and may be left blank.
                                        </li>
                                        <li>
                                            Student Number is{" "}
                                            <strong>auto-generated</strong> once
                                            the status is marked as Enrolled.
                                            You may also assign it manually.
                                        </li>
                                        <li>
                                            <strong>File Uploads:</strong>{" "}
                                            Accepted file types are PDF, JPG,
                                            JPEG, and PNG. The maximum file size
                                            allowed is{" "}
                                            <strong>2MB per document</strong>.
                                        </li>
                                        <li>
                                            <strong>Removing Files:</strong>{" "}
                                            Clicking the{" "}
                                            <i className="bi bi-trash text-danger mx-1"></i>{" "}
                                            (trash icon) on an existing document
                                            will permanently delete the file
                                            upon saving the form.
                                        </li>
                                    </ul>
                                </div>
                            </div>

                            <form
                                id="studentWizard"
                                ref={formRef}
                                onSubmit={handleFormSubmit}
                            >
                                {/* STEP 1: PERSONAL INFO */}
                                {step === 1 && (
                                    <div className="card border-2 border-dark mb-4 fade-in">
                                        <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                            <i className="bi bi-person-lines-fill me-2"></i>
                                            1. PERSONAL INFORMATION
                                        </div>
                                        <div className="card-body row g-3">
                                            <div className="col-12">
                                                <div className="row g-3">
                                                    <div className="col-md-4 col-lg">
                                                        <FieldLabel
                                                            icon="bi-person-bounding-box"
                                                            text="FIRST NAME"
                                                            required
                                                        />
                                                        <input
                                                            type="text"
                                                            name="first_name"
                                                            className="form-control border-dark font-monospace"
                                                            placeholder="e.g., Juan"
                                                            value={
                                                                formData.first_name
                                                            }
                                                            onChange={
                                                                handleChange
                                                            }
                                                            disabled={isLoading}
                                                            required
                                                        />
                                                    </div>
                                                    <div className="col-md-4 col-lg">
                                                        <FieldLabel
                                                            icon="bi-person-bounding-box"
                                                            text="MIDDLE NAME"
                                                        />
                                                        <input
                                                            type="text"
                                                            name="middle_name"
                                                            className="form-control border-dark font-monospace"
                                                            placeholder="e.g., Santos"
                                                            value={
                                                                formData.middle_name
                                                            }
                                                            onChange={
                                                                handleChange
                                                            }
                                                            disabled={isLoading}
                                                        />
                                                    </div>
                                                    <div className="col-md-4 col-lg">
                                                        <FieldLabel
                                                            icon="bi-person-bounding-box"
                                                            text="LAST NAME"
                                                            required
                                                        />
                                                        <input
                                                            type="text"
                                                            name="last_name"
                                                            className="form-control border-dark font-monospace"
                                                            placeholder="e.g., Dela Cruz"
                                                            value={
                                                                formData.last_name
                                                            }
                                                            onChange={
                                                                handleChange
                                                            }
                                                            disabled={isLoading}
                                                            required
                                                        />
                                                    </div>
                                                    <div className="col-md-3 col-lg-2">
                                                        <FieldLabel
                                                            icon="bi-person-badge"
                                                            text="SUFFIX"
                                                        />
                                                        <input
                                                            type="text"
                                                            name="suffix"
                                                            className="form-control border-dark font-monospace"
                                                            placeholder="e.g., Jr., II."
                                                            value={
                                                                formData.suffix
                                                            }
                                                            onChange={
                                                                handleChange
                                                            }
                                                            disabled={isLoading}
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="col-md-3">
                                                <FieldLabel
                                                    icon="bi-calendar-event-fill"
                                                    text="BIRTH DATE"
                                                    required
                                                />
                                                <input
                                                    type="date"
                                                    name="date_of_birth"
                                                    className="form-control border-dark font-monospace fw-bold text-center"
                                                    value={
                                                        formData.date_of_birth
                                                    }
                                                    onChange={handleChange}
                                                    onWheel={(e) =>
                                                        e.target.blur()
                                                    }
                                                    disabled={isLoading}
                                                    required
                                                />
                                            </div>
                                            <div className="col-md-2">
                                                <FieldLabel
                                                    icon="bi-hourglass-split"
                                                    text="AGE"
                                                    required
                                                />
                                                <input
                                                    type="text"
                                                    className="form-control border-dark bg-secondary bg-opacity-10 text-center fw-bold font-monospace"
                                                    placeholder="0"
                                                    value={formData.age}
                                                    readOnly
                                                />
                                            </div>
                                            <div className="col-md-3">
                                                <FieldLabel
                                                    icon="bi-gender-ambiguous"
                                                    text="GENDER"
                                                    required
                                                />
                                                <select
                                                    name="gender"
                                                    className="form-control fw-bold border-dark font-monospace text-center"
                                                    value={formData.gender}
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                    required
                                                >
                                                    <option value="">
                                                        -- Select Gender --
                                                    </option>
                                                    <option value="Male">
                                                        Male
                                                    </option>
                                                    <option value="Female">
                                                        Female
                                                    </option>
                                                </select>
                                            </div>
                                            <div className="col-md-4">
                                                <FieldLabel
                                                    icon="bi-heart-fill"
                                                    text="CIVIL STATUS"
                                                    required
                                                />
                                                <select
                                                    name="civil_status"
                                                    className="form-control fw-bold border-dark font-monospace text-center"
                                                    value={
                                                        formData.civil_status
                                                    }
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                    required
                                                >
                                                    <option value="">
                                                        -- Select Civil Status
                                                        --
                                                    </option>
                                                    <option value="Single">
                                                        Single
                                                    </option>
                                                    <option value="Married">
                                                        Married
                                                    </option>
                                                    <option value="Seperated">
                                                        Separated
                                                    </option>
                                                    <option value="Widowed">
                                                        Widowed
                                                    </option>
                                                </select>
                                            </div>

                                            <div className="col-md-4">
                                                <FieldLabel
                                                    icon="bi-globe"
                                                    text="CITIZENSHIP"
                                                    required
                                                />
                                                <input
                                                    type="text"
                                                    name="citizenship"
                                                    className="form-control border-dark font-monospace"
                                                    placeholder="e.g., Filipino"
                                                    value={formData.citizenship}
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                    required
                                                />
                                            </div>
                                            <div className="col-md-4">
                                                <FieldLabel
                                                    icon="bi-bookmark-heart-fill"
                                                    text="RELIGION"
                                                    required
                                                />
                                                <input
                                                    type="text"
                                                    name="religion"
                                                    className="form-control border-dark font-monospace"
                                                    placeholder="e.g., Roman Catholic"
                                                    value={formData.religion}
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                    required
                                                />
                                            </div>
                                            <div className="col-md-4">
                                                <FieldLabel
                                                    icon="bi-hospital-fill"
                                                    text="PLACE OF BIRTH"
                                                    required
                                                />
                                                <input
                                                    type="text"
                                                    name="place_of_birth"
                                                    className="form-control border-dark font-monospace"
                                                    placeholder="e.g., Quezon City"
                                                    value={
                                                        formData.place_of_birth
                                                    }
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                    required
                                                />
                                            </div>

                                            <div className="col-md-12">
                                                <FieldLabel
                                                    icon="bi-house-fill"
                                                    text="HOME ADDRESS"
                                                    required
                                                />
                                                <input
                                                    type="text"
                                                    name="home_address"
                                                    className="form-control border-dark font-monospace"
                                                    placeholder="House No., Street, Brgy, City, Province"
                                                    value={
                                                        formData.home_address
                                                    }
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                    required
                                                />
                                            </div>
                                            <div className="col-md-12">
                                                <FieldLabel
                                                    icon="bi-map-fill"
                                                    text="PROVINCIAL ADDRESS"
                                                />
                                                <input
                                                    type="text"
                                                    name="provincial_address"
                                                    className="form-control border-dark font-monospace"
                                                    placeholder="House No., Street, Brgy, Province"
                                                    value={
                                                        formData.provincial_address
                                                    }
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* STEP 2: CONTACT */}
                                {step === 2 && (
                                    <div className="card border-2 border-dark mb-4 fade-in">
                                        <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                            <i className="bi bi-telephone-fill me-2"></i>
                                            2. CONTACT INFORMATION
                                        </div>
                                        <div className="card-body row g-3">
                                            <div className="col-md-6">
                                                <FieldLabel
                                                    icon="bi-envelope-at-fill"
                                                    text="EMAIL ADDRESS"
                                                    required
                                                />
                                                <input
                                                    type="email"
                                                    name="email"
                                                    className="form-control border-dark font-monospace"
                                                    placeholder="e.g., example@gmail.com"
                                                    value={formData.email}
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                    required
                                                />
                                            </div>
                                            <div className="col-md-6">
                                                <FieldLabel
                                                    icon="bi-telephone-fill"
                                                    text="CONTACT NUMBER"
                                                    required
                                                />
                                                <input
                                                    type="text"
                                                    name="contact_number"
                                                    className="form-control border-dark font-monospace"
                                                    placeholder="e.g., 09*********"
                                                    minLength="11"
                                                    maxLength="11"
                                                    value={
                                                        formData.contact_number
                                                    }
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                    required
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* STEP 3: EMPLOYMENT */}
                                {step === 3 && (
                                    <div className="card border-2 border-dark mb-4 fade-in">
                                        <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                            <i className="bi bi-briefcase-fill me-2"></i>
                                            3. EMPLOYMENT INFORMATION
                                        </div>
                                        <div className="card-body row g-3">
                                            <div className="col-12">
                                                <p className="small text-muted font-monospace fst-italic mb-0">
                                                    <i className="bi bi-info-circle-fill me-1"></i>
                                                    For working students only.
                                                </p>
                                            </div>

                                            <div className="col-md-6">
                                                <FieldLabel
                                                    icon="bi-building-fill"
                                                    text="EMPLOYER NAME"
                                                />
                                                <input
                                                    type="text"
                                                    name="employer_name"
                                                    className="form-control border-dark font-monospace"
                                                    placeholder="Company Name"
                                                    value={
                                                        formData.employer_name
                                                    }
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                />
                                            </div>
                                            <div className="col-md-6">
                                                <FieldLabel
                                                    icon="bi-telephone-fill"
                                                    text="EMPLOYER CONTACT"
                                                />
                                                <input
                                                    type="text"
                                                    name="employer_contact"
                                                    className="form-control border-dark font-monospace"
                                                    placeholder="Company Contact No."
                                                    minLength="11"
                                                    maxLength="11"
                                                    value={
                                                        formData.employer_contact
                                                    }
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* STEP 4: FAMILY */}
                                {step === 4 && (
                                    <div className="fade-in">
                                        <div className="card border-2 border-dark mb-4">
                                            <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                                <i className="bi bi-people-fill me-2"></i>
                                                4. FATHER'S INFORMATION
                                            </div>
                                            <div className="card-body row g-3">
                                                <div className="col-md-6">
                                                    <FieldLabel
                                                        icon="bi-person-badge"
                                                        text="FULL NAME"
                                                    />
                                                    <input
                                                        type="text"
                                                        name="father_name"
                                                        className="form-control border-dark font-monospace"
                                                        placeholder="Father's Full Name"
                                                        value={
                                                            formData.father_name
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    />
                                                </div>
                                                <div className="col-md-3">
                                                    <FieldLabel
                                                        icon="bi-briefcase-fill"
                                                        text="OCCUPATION"
                                                    />
                                                    <input
                                                        type="text"
                                                        name="father_occupation"
                                                        className="form-control border-dark font-monospace"
                                                        placeholder="Job Title"
                                                        value={
                                                            formData.father_occupation
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    />
                                                </div>
                                                <div className="col-md-3">
                                                    <FieldLabel
                                                        icon="bi-telephone-fill"
                                                        text="CONTACT NO."
                                                    />
                                                    <input
                                                        type="text"
                                                        name="father_contact"
                                                        className="form-control border-dark font-monospace"
                                                        placeholder="e.g., 09*********"
                                                        minLength="11"
                                                        maxLength="11"
                                                        value={
                                                            formData.father_contact
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="card border-2 border-dark mb-4">
                                            <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                                <i className="bi bi-people-fill me-2"></i>
                                                MOTHER'S INFORMATION
                                            </div>
                                            <div className="card-body row g-3">
                                                <div className="col-md-6">
                                                    <FieldLabel
                                                        icon="bi-person-badge"
                                                        text="FULL NAME (MOTHER'S MAIDEN NAME)"
                                                    />
                                                    <input
                                                        type="text"
                                                        name="mother_name"
                                                        className="form-control border-dark font-monospace"
                                                        placeholder="Mother's Full Name"
                                                        value={
                                                            formData.mother_name
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    />
                                                </div>
                                                <div className="col-md-3">
                                                    <FieldLabel
                                                        icon="bi-briefcase-fill"
                                                        text="OCCUPATION"
                                                    />
                                                    <input
                                                        type="text"
                                                        name="mother_occupation"
                                                        className="form-control border-dark font-monospace"
                                                        placeholder="Job Title"
                                                        value={
                                                            formData.mother_occupation
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    />
                                                </div>
                                                <div className="col-md-3">
                                                    <FieldLabel
                                                        icon="bi-telephone-fill"
                                                        text="CONTACT NO."
                                                    />
                                                    <input
                                                        type="text"
                                                        name="mother_contact"
                                                        className="form-control border-dark font-monospace"
                                                        placeholder="e.g., 09*********"
                                                        minLength="11"
                                                        maxLength="11"
                                                        value={
                                                            formData.mother_contact
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="card border-2 border-dark mb-4">
                                            <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                                <i className="bi bi-person-check-fill me-2"></i>
                                                GUARDIAN'S INFORMATION{" "}
                                                <span className="text-danger">
                                                    *
                                                </span>
                                            </div>
                                            <div className="card-body row g-3">
                                                <div className="col-md-6">
                                                    <FieldLabel
                                                        icon="bi-person-check-fill"
                                                        text="FULL NAME"
                                                        required
                                                    />
                                                    <input
                                                        type="text"
                                                        name="guardian_name"
                                                        className="form-control border-dark font-monospace"
                                                        placeholder="Guardian's Full Name"
                                                        value={
                                                            formData.guardian_name
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                        required
                                                    />
                                                </div>
                                                <div className="col-md-3">
                                                    <FieldLabel
                                                        icon="bi-briefcase-fill"
                                                        text="OCCUPATION"
                                                        required
                                                    />
                                                    <input
                                                        type="text"
                                                        name="guardian_occupation"
                                                        className="form-control border-dark font-monospace"
                                                        placeholder="Job Title"
                                                        value={
                                                            formData.guardian_occupation
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                        required
                                                    />
                                                </div>
                                                <div className="col-md-3">
                                                    <FieldLabel
                                                        icon="bi-telephone-fill"
                                                        text="CONTACT NO."
                                                        required
                                                    />
                                                    <input
                                                        type="text"
                                                        name="guardian_contact"
                                                        className="form-control border-dark font-monospace"
                                                        placeholder="e.g., 09*********"
                                                        minLength="11"
                                                        maxLength="11"
                                                        value={
                                                            formData.guardian_contact
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                        required
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* STEP 5: ACADEMIC */}
                                {step === 5 && (
                                    <div className="card border-2 border-dark mb-4 fade-in">
                                        <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                            <i className="bi bi-mortarboard-fill me-2"></i>
                                            5. ACADEMIC INFORMATION
                                        </div>
                                        <div className="card-body row g-3">
                                            <div className="col-md-9">
                                                <FieldLabel
                                                    icon="bi-building-fill"
                                                    text="PREVIOUS SCHOOL"
                                                    required
                                                />
                                                <input
                                                    type="text"
                                                    name="current_school_attended"
                                                    className="form-control border-dark font-monospace"
                                                    placeholder="Name of last school attended"
                                                    value={
                                                        formData.current_school_attended
                                                    }
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                    required
                                                />
                                            </div>
                                            <div className="col-md-3">
                                                <FieldLabel
                                                    icon="bi-bar-chart-fill"
                                                    text="GEN. AVERAGE"
                                                />
                                                <input
                                                    type="number"
                                                    name="general_average"
                                                    className="form-control border-dark text-center fw-bold font-monospace"
                                                    placeholder="00.00"
                                                    min="75"
                                                    max="100"
                                                    step="0.01"
                                                    value={
                                                        formData.general_average
                                                    }
                                                    onChange={handleChange}
                                                    onWheel={(e) =>
                                                        e.target.blur()
                                                    }
                                                    disabled={isLoading}
                                                />
                                            </div>

                                            <div className="col-md-4">
                                                <FieldLabel
                                                    icon="bi-calendar-date-fill"
                                                    text="SCHOOL YEAR"
                                                    required
                                                />
                                                <input
                                                    type="text"
                                                    name="school_year"
                                                    className="form-control border-dark font-monospace text-center fw-bold"
                                                    placeholder="e.g., YYYY-YYYY"
                                                    value={formData.school_year}
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                    required
                                                />
                                            </div>
                                            <div className="col-md-4">
                                                <FieldLabel
                                                    icon="bi-clock-fill"
                                                    text="TERM"
                                                    required
                                                />
                                                <select
                                                    name="term"
                                                    className="form-control fw-bold border-dark font-monospace text-center"
                                                    value={formData.term}
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                    required
                                                >
                                                    <option value="">
                                                        -- Select Term --
                                                    </option>
                                                    <option value="1st">
                                                        1st Term
                                                    </option>
                                                    <option value="2nd">
                                                        2nd Term
                                                    </option>
                                                    <option value="3rd">
                                                        3rd Term
                                                    </option>
                                                </select>
                                            </div>
                                            <div className="col-md-4">
                                                <FieldLabel
                                                    icon="bi-laptop-fill"
                                                    text="LEARNING MODALITY"
                                                    required
                                                />
                                                <select
                                                    name="learning_modality"
                                                    className="form-control fw-bold border-dark font-monospace text-center"
                                                    value={
                                                        formData.learning_modality
                                                    }
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                    required
                                                >
                                                    <option value="">
                                                        -- Select Modality --
                                                    </option>
                                                    <option value="Face-to-Face">
                                                        Face-to-Face
                                                    </option>
                                                    <option value="Modular">
                                                        Modular
                                                    </option>
                                                </select>
                                            </div>

                                            <div className="col-md-4">
                                                <FieldLabel
                                                    icon="bi-bar-chart-steps"
                                                    text="GRADE LEVEL"
                                                    required
                                                />
                                                <select
                                                    name="grade_level"
                                                    className="form-control fw-bold border-dark font-monospace text-center"
                                                    value={formData.grade_level}
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                    required
                                                >
                                                    <option value="">
                                                        -- Select Level --
                                                    </option>
                                                    <option value="11">
                                                        Grade 11
                                                    </option>
                                                    <option value="12">
                                                        Grade 12
                                                    </option>
                                                </select>
                                            </div>
                                            {(() => {
                                                const selectedStrand =
                                                    safeStrands.find(
                                                        (s) =>
                                                            String(s.id) ===
                                                            String(
                                                                formData.strand_id,
                                                            ),
                                                    );
                                                const strandTooltip =
                                                    selectedStrand
                                                        ? selectedStrand.description
                                                            ? `${selectedStrand.code} - ${selectedStrand.description}`
                                                            : selectedStrand.code
                                                        : "";

                                                return (
                                                    <div className="col-md-4">
                                                        <FieldLabel
                                                            icon="bi-journal-text"
                                                            text="STRAND"
                                                            required
                                                        />
                                                        <select
                                                            name="strand_id"
                                                            className="form-control fw-bold border-dark font-monospace"
                                                            value={
                                                                formData.strand_id
                                                            }
                                                            onChange={
                                                                handleChange
                                                            }
                                                            title={
                                                                strandTooltip
                                                            }
                                                            disabled={isLoading}
                                                            required
                                                        >
                                                            <option value="">
                                                                -- Select Strand
                                                                --
                                                            </option>
                                                            {safeStrands.map(
                                                                (s) => (
                                                                    <option
                                                                        key={
                                                                            s.id
                                                                        }
                                                                        value={
                                                                            s.id
                                                                        }
                                                                    >
                                                                        {s.description
                                                                            ? `${s.code} - ${s.description}`
                                                                            : s.code}
                                                                    </option>
                                                                ),
                                                            )}
                                                        </select>
                                                    </div>
                                                );
                                            })()}
                                            <div className="col-md-4">
                                                <FieldLabel
                                                    icon="bi-diagram-3-fill"
                                                    text="SECTION"
                                                />
                                                <select
                                                    name="section_id"
                                                    className="form-select border-dark fw-bold font-monospace text-center"
                                                    value={formData.section_id}
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                >
                                                    <option value="">
                                                        -- Select Section --
                                                    </option>
                                                    {filteredSections.map(
                                                        (s) => {
                                                            const isFull =
                                                                s.enrolled_count >=
                                                                    s.capacity &&
                                                                s.id !==
                                                                    selectedStudent
                                                                        ?.academic
                                                                        ?.section_id;
                                                            return (
                                                                <option
                                                                    key={s.id}
                                                                    value={s.id}
                                                                    disabled={
                                                                        isFull
                                                                    }
                                                                >
                                                                    {s.name} (
                                                                    {
                                                                        s.enrolled_count
                                                                    }
                                                                    /
                                                                    {s.capacity}
                                                                    ){" "}
                                                                    {isFull
                                                                        ? "(FULL)"
                                                                        : ""}
                                                                </option>
                                                            );
                                                        },
                                                    )}
                                                </select>
                                            </div>

                                            <div className="col-md-4">
                                                <FieldLabel
                                                    icon="bi-upc-scan"
                                                    text="LRN"
                                                    required
                                                />
                                                <input
                                                    type="text"
                                                    name="lrn"
                                                    className="form-control border-dark fw-bold font-monospace text-center"
                                                    placeholder="e.g., 123456789012"
                                                    minLength="12"
                                                    maxLength="12"
                                                    value={formData.lrn}
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                    required
                                                />
                                            </div>
                                            <div className="col-md-4">
                                                <FieldLabel
                                                    icon="bi-hash"
                                                    text="STUDENT NUMBER"
                                                />
                                                <input
                                                    type="text"
                                                    name="student_number"
                                                    className="form-control border-dark text-center fw-bold font-monospace"
                                                    placeholder="(Auto-Generated if blank)"
                                                    value={
                                                        formData.student_number ||
                                                        ""
                                                    }
                                                    onChange={(e) =>
                                                        setFormData({
                                                            ...formData,
                                                            student_number:
                                                                e.target.value,
                                                        })
                                                    }
                                                    disabled={isLoading}
                                                />
                                            </div>
                                            <div className="col-md-4">
                                                <FieldLabel
                                                    icon="bi-activity"
                                                    text="STATUS"
                                                    required
                                                />
                                                <select
                                                    name="status"
                                                    className={`form-control border-dark fw-bold font-monospace text-center ${
                                                        formData.status ===
                                                        "enrolled"
                                                            ? "bg-success text-white"
                                                            : formData.status ===
                                                                "cleared"
                                                              ? "bg-primary text-white"
                                                              : formData.status ===
                                                                  "pending"
                                                                ? "bg-warning text-dark"
                                                                : formData.status ===
                                                                    "on hold"
                                                                  ? "bg-danger text-white"
                                                                  : formData.status ===
                                                                      "graduate"
                                                                    ? "bg-info text-dark"
                                                                    : formData.status ===
                                                                        "drop out"
                                                                      ? "bg-dark text-white"
                                                                      : formData.status ===
                                                                          "released"
                                                                        ? "bg-secondary text-white"
                                                                        : ""
                                                    }`}
                                                    value={formData.status}
                                                    onChange={handleChange}
                                                    disabled={isLoading}
                                                    required
                                                >
                                                    <option value="">
                                                        -- Select Status --
                                                    </option>
                                                    <option value="pending">
                                                        PENDING
                                                    </option>
                                                    <option value="enrolled">
                                                        ENROLLED
                                                    </option>
                                                    <option value="on hold">
                                                        ON HOLD
                                                    </option>
                                                    <option value="graduate">
                                                        GRADUATE
                                                    </option>
                                                    <option value="drop out">
                                                        DROP OUT
                                                    </option>
                                                    <option value="released">
                                                        RELEASED
                                                    </option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* STEP 6: REQUIREMENTS */}
                                {step === 6 && (
                                    <div className="fade-in">
                                        <div className="card border-2 border-dark mb-4">
                                            <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                                <i className="bi bi-check2-square me-2"></i>
                                                6. HARD COPIES SUBMITTED
                                            </div>
                                            <div className="card-body row g-3">
                                                {[
                                                    {
                                                        id: "psa",
                                                        label: "PSA Birth Certificate",
                                                    },
                                                    {
                                                        id: "form137",
                                                        label: "Form 137 / SF10",
                                                    },
                                                    {
                                                        id: "good_moral",
                                                        label: "Certificate of Good Moral",
                                                    },
                                                    {
                                                        id: "diploma",
                                                        label: "Grade 10 Diploma",
                                                    },
                                                    {
                                                        id: "card",
                                                        label: "Report Card (F138)",
                                                    },
                                                    {
                                                        id: "picture",
                                                        label: "2x2 Picture (2pcs)",
                                                    },
                                                    {
                                                        id: "saf_annex_e_g11",
                                                        label: "SAF Annex E & F (Grade 11)",
                                                    },
                                                    {
                                                        id: "saf_annex_e_g12",
                                                        label: "SAF Annex E & F (Grade 12)",
                                                    },
                                                ].map((req) => (
                                                    <div
                                                        className="col-md-4"
                                                        key={req.id}
                                                    >
                                                        <div
                                                            className={`form-check p-2 border border-dark d-flex align-items-center w-100 h-100 ${
                                                                req.id ===
                                                                    "saf_annex_e_g12" &&
                                                                formData.grade_level ===
                                                                    "11"
                                                                    ? "bg-secondary bg-opacity-10 opacity-50"
                                                                    : "bg-light"
                                                            }`}
                                                        >
                                                            <input
                                                                className="form-check-input ms-2 border-dark cursor-pointer mt-0"
                                                                type="checkbox"
                                                                name={`req_${req.id}`}
                                                                id={`chk_${req.id}`}
                                                                checked={
                                                                    formData
                                                                        .requirements[
                                                                        req.id
                                                                    ] || false
                                                                }
                                                                onChange={
                                                                    handleChange
                                                                }
                                                                style={{
                                                                    transform:
                                                                        "scale(1.2)",
                                                                }}
                                                                disabled={
                                                                    isLoading ||
                                                                    (req.id ===
                                                                        "saf_annex_e_g12" &&
                                                                        formData.grade_level ===
                                                                            "11")
                                                                }
                                                            />
                                                            <label
                                                                className="form-check-label fw-bold small ms-3 font-monospace"
                                                                htmlFor={`chk_${req.id}`}
                                                            >
                                                                {req.label}
                                                            </label>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="card border-2 border-dark mb-4">
                                            <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                                <i className="bi bi-cloud-arrow-up-fill me-2"></i>
                                                UPLOADED SOFT COPIES (OPTIONAL)
                                            </div>
                                            <div className="card-body row g-3">
                                                {[
                                                    {
                                                        id: "psa",
                                                        label: "PSA Birth Certificate",
                                                        icon: "bi-file-earmark-person-fill",
                                                    },
                                                    {
                                                        id: "form137",
                                                        label: "Form 137 / SF10",
                                                        icon: "bi-file-earmark-text-fill",
                                                    },
                                                    {
                                                        id: "good_moral",
                                                        label: "Certificate of Good Moral",
                                                        icon: "bi-patch-check-fill",
                                                    },
                                                    {
                                                        id: "diploma",
                                                        label: "Grade 10 Diploma",
                                                        icon: "bi-award-fill",
                                                    },
                                                    {
                                                        id: "card",
                                                        label: "Report Card (F138)",
                                                        icon: "bi-card-checklist",
                                                    },
                                                    {
                                                        id: "picture",
                                                        label: "2x2 Picture (2pcs)",
                                                        icon: "bi-person-square",
                                                    },
                                                ].map((req) => {
                                                    const dbKey =
                                                        req.id === "card"
                                                            ? "form_138"
                                                            : req.id ===
                                                                "picture"
                                                              ? "photo_2x2"
                                                              : req.id ===
                                                                  "form137"
                                                                ? "form_137"
                                                                : req.id;
                                                    const existingFile =
                                                        existingFiles[dbKey];
                                                    const newFile =
                                                        formData.files[req.id];

                                                    return (
                                                        <div
                                                            className="col-md-6"
                                                            key={`file_${req.id}`}
                                                        >
                                                            <div className="p-3 border border-dark bg-light d-inline-block w-100 h-100">
                                                                <label
                                                                    htmlFor={`file_${req.id}`}
                                                                    className="form-label fw-bold small font-monospace d-block mb-2 text-uppercase text-dark"
                                                                >
                                                                    <i
                                                                        className={`bi ${req.icon} me-1`}
                                                                    ></i>{" "}
                                                                    {req.label}
                                                                </label>

                                                                <input
                                                                    type="file"
                                                                    id={`file_${req.id}`}
                                                                    className="form-control form-control-sm border-dark rounded-0 font-monospace mb-2"
                                                                    accept=".pdf,.jpg,.jpeg,.png"
                                                                    onChange={(
                                                                        e,
                                                                    ) =>
                                                                        handleFileChange(
                                                                            req.id,
                                                                            e
                                                                                .target
                                                                                .files[0],
                                                                        )
                                                                    }
                                                                    disabled={
                                                                        isLoading
                                                                    }
                                                                />

                                                                {newFile && (
                                                                    <div className="d-flex justify-content-between align-items-center bg-white border border-2 border-dark p-3 font-monospace mt-2 shadow-sm text-start">
                                                                        <div className="d-flex align-items-center overflow-hidden">
                                                                            <i className="bi bi-file-earmark-check-fill text-success fs-2 me-3"></i>
                                                                            <div>
                                                                                <div
                                                                                    className="text-truncate fw-bold text-dark"
                                                                                    style={{
                                                                                        maxWidth:
                                                                                            "180px",
                                                                                        cursor: "help",
                                                                                    }}
                                                                                    title={
                                                                                        newFile.name
                                                                                    }
                                                                                >
                                                                                    {
                                                                                        newFile.name
                                                                                    }
                                                                                </div>
                                                                                <div className="text-muted small">
                                                                                    {(
                                                                                        newFile.size /
                                                                                        1024 /
                                                                                        1024
                                                                                    ).toFixed(
                                                                                        2,
                                                                                    )}{" "}
                                                                                    MB
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                        {!isLoading && (
                                                                            <button
                                                                                type="button"
                                                                                className="btn btn-sm border border-dark border-2 fw-bold btn-press-retro px-3 ms-2"
                                                                                style={{
                                                                                    backgroundColor:
                                                                                        "#F96E5B",
                                                                                }}
                                                                                onClick={() =>
                                                                                    handleClearNewFile(
                                                                                        req.id,
                                                                                    )
                                                                                }
                                                                                title="Remove New Upload"
                                                                            >
                                                                                <i className="bi bi-trash-fill text-dark"></i>
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                )}

                                                                {existingFile &&
                                                                    !newFile && (
                                                                        <div className="d-flex justify-content-between align-items-center bg-white border border-2 border-dark p-3 font-monospace shadow-sm text-start mt-2">
                                                                            <a
                                                                                href={
                                                                                    selectedStudent
                                                                                        ?.requirement
                                                                                        ?.file_urls?.[
                                                                                        dbKey
                                                                                    ] ||
                                                                                    "#"
                                                                                }
                                                                                target="_blank"
                                                                                rel="noreferrer"
                                                                                className="text-decoration-none d-flex align-items-center overflow-hidden flex-grow-1"
                                                                            >
                                                                                <i
                                                                                    className={`bi ${existingFile.endsWith(".pdf") ? "bi-filetype-pdf text-danger" : "bi-image text-primary"} fs-2 me-3`}
                                                                                ></i>
                                                                                <div>
                                                                                    <div
                                                                                        className="text-truncate fw-bold text-dark"
                                                                                        style={{
                                                                                            maxWidth:
                                                                                                "170px",
                                                                                            cursor: "help",
                                                                                        }}
                                                                                        title={existingFile
                                                                                            .split(
                                                                                                "/",
                                                                                            )
                                                                                            .pop()
                                                                                            .replace(
                                                                                                /^[0-9]+_/,
                                                                                                "",
                                                                                            )}
                                                                                    >
                                                                                        {existingFile
                                                                                            .split(
                                                                                                "/",
                                                                                            )
                                                                                            .pop()
                                                                                            .replace(
                                                                                                /^[0-9]+_/,
                                                                                                "",
                                                                                            )}
                                                                                    </div>
                                                                                    <div className="text-muted small">
                                                                                        {fileSizes[
                                                                                            req
                                                                                                .id
                                                                                        ]
                                                                                            ? `${fileSizes[req.id]} MB`
                                                                                            : "Calculating..."}
                                                                                    </div>
                                                                                </div>
                                                                            </a>
                                                                            {!isLoading && (
                                                                                <button
                                                                                    type="button"
                                                                                    className="btn btn-sm border border-dark border-2 fw-bold btn-press-retro px-3 ms-2"
                                                                                    style={{
                                                                                        backgroundColor:
                                                                                            "#F96E5B",
                                                                                    }}
                                                                                    onClick={() =>
                                                                                        handleRemoveExistingFile(
                                                                                            dbKey,
                                                                                        )
                                                                                    }
                                                                                    title="Remove Server File"
                                                                                >
                                                                                    <i className="bi bi-trash-fill text-dark"></i>
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    )}

                                                                {!existingFile &&
                                                                    !newFile && (
                                                                        <span className="small text-muted font-monospace fst-italic mt-2 d-block">
                                                                            No
                                                                            file
                                                                            uploaded.
                                                                        </span>
                                                                    )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div className="border-top border-dark flex-shrink-0 d-flex justify-content-between gap-2 mt-4 pt-3">
                                    <button
                                        type="button"
                                        className="btn btn-dark fw-bold px-4 btn-press-retro font-monospace"
                                        onClick={handleSafeClose}
                                        disabled={isLoading}
                                    >
                                        CANCEL
                                    </button>
                                    <div className="d-flex gap-2">
                                        {step > 1 && (
                                            <button
                                                type="button"
                                                className="btn btn-outline-dark border-2 fw-bold px-4 btn-press-retro font-monospace"
                                                onClick={prevStep}
                                                disabled={isLoading}
                                            >
                                                &larr; BACK
                                            </button>
                                        )}
                                        {step < 6 && (
                                            <button
                                                type="button"
                                                className="btn btn-dark border-2 fw-bold px-4 btn-press-retro font-monospace"
                                                onClick={handleNextStep}
                                            >
                                                NEXT &rarr;
                                            </button>
                                        )}
                                        {step === 6 && (
                                            <button
                                                form="studentWizard"
                                                type="submit"
                                                className="btn border-2 border-dark fw-bold px-4 btn-press-retro font-monospace text-dark"
                                                style={{
                                                    backgroundColor:
                                                        headerBgColor,
                                                }}
                                                disabled={isLoading}
                                            >
                                                {isUpdate
                                                    ? "SAVE CHANGES"
                                                    : "SUBMIT"}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>

            <ConfirmationModal
                show={confirmConfig.show}
                title={confirmConfig.title}
                message={confirmConfig.message}
                confirmText={confirmConfig.confirmText}
                confirmColor={confirmConfig.confirmColor}
                iconClass={confirmConfig.iconClass}
                onCancel={() => setConfirmConfig({ show: false })}
                onConfirm={handleConfirmAction}
            />
            <Loading
                show={isLoading}
                message={
                    isUpdate ? "SAVING CHANGES..." : "SUBMITTING APPLICATION..."
                }
            />
        </>
    );
}
