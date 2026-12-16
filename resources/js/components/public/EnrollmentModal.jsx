import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import ReCAPTCHA from "react-google-recaptcha";
import Toast from "../../utils/toast";
import Loading from "../../utils/Loading";
import ConfirmationModal from "../shared/ConfirmationModal";
import EnrollmentSuccessModal from "./EnrollmentSuccessModal";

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

export default function EnrollmentModal({ initialData, settings, onClose }) {
    const formRef = useRef(null);
    const modalBodyRef = useRef(null);
    const recaptchaRef = useRef(null);

    const [step, setStep] = useState(1);
    const [strands, setStrands] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isAgreed, setIsAgreed] = useState(false);
    const [captchaVal, setCaptchaVal] = useState(null);

    const resetCaptcha = () => {
        recaptchaRef.current?.reset();
        setCaptchaVal(null);
    };

    const [confirmConfig, setConfirmConfig] = useState({ show: false });
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [submittedName, setSubmittedName] = useState("");

    const initialForm = {
        lrn: initialData?.lrn || "",
        last_name: "",
        first_name: "",
        middle_name: "",
        suffix: "",
        date_of_birth: "",
        age: "",
        gender: "",
        place_of_birth: "",
        citizenship: "Filipino",
        civil_status: "",
        religion: "Roman Catholic",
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

        current_school_attended: "",
        general_average: "",
        strand_id: "",
        learning_modality: "",
    };

    const [form, setForm] = useState(initialForm);
    const [files, setFiles] = useState({
        file_psa: null,
        file_form137: null,
        file_good_moral: null,
        file_diploma: null,
        file_card: null,
        file_picture: null,
    });

    useEffect(() => {
        window.history.pushState(null, document.title, window.location.href);
        const handlePopState = () => {
            window.history.pushState(
                null,
                document.title,
                window.location.href,
            );
            handleSafeClose();
        };
        window.addEventListener("popstate", handlePopState);
        return () => window.removeEventListener("popstate", handlePopState);
    }, []);

    useEffect(() => {
        axios
            .get("/api/public/strands")
            .then((res) => {
                const safeData = Array.isArray(res.data)
                    ? res.data
                    : res.data.data || [];
                setStrands(safeData);
            })
            .catch(() => setStrands([]));
    }, []);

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

    const handleChange = (e) => {
        const { name, value } = e.target;

        if (
            [
                "contact_number",
                "employer_contact",
                "father_contact",
                "mother_contact",
                "guardian_contact",
            ].includes(name)
        ) {
            const numericValue = value.replace(/\D/g, "");
            if (numericValue.length > 11) return;
            setForm({ ...form, [name]: numericValue });
            return;
        }

        if (name === "date_of_birth") {
            setForm({
                ...form,
                date_of_birth: value,
                age: calculateAge(value),
            });
        } else {
            setForm({ ...form, [name]: value });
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
            const fileInput = document.getElementById(reqId);
            if (fileInput) fileInput.value = "";
            return;
        }

        const MAX_FILE_SIZE_MB = 2;
        if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
            Toast.fire({
                icon: "warning",
                title: `File is too large! Maximum allowed size is ${MAX_FILE_SIZE_MB}MB.`,
            });
            const fileInput = document.getElementById(reqId);
            if (fileInput) fileInput.value = "";
            return;
        }

        setFiles((prev) => ({ ...prev, [reqId]: file }));
    };

    const handleClearNewFile = (reqId) => {
        setFiles((prev) => ({ ...prev, [reqId]: null }));
        const fileInput = document.getElementById(reqId);
        if (fileInput) fileInput.value = "";
    };

    const handleSafeClose = () => {
        setConfirmConfig({
            show: true,
            title: "CANCEL APPLICATION?",
            message:
                "Are you sure you want to close? Any unsaved data will be lost.",
            confirmText: "YES, CLOSE IT",
            confirmColor: "#F4D03F",
            iconClass: "bi-question-circle-fill",
            isSubmitType: false,
        });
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

        if (!isAgreed) {
            return Toast.fire({
                icon: "warning",
                title: "Please agree to the Declaration.",
            });
        }
        if (!captchaVal) {
            return Toast.fire({
                icon: "warning",
                title: "Please complete the CAPTCHA.",
            });
        }

        const fullName =
            `${form.first_name || ""} ${form.middle_name ? form.middle_name[0] + "." : ""} ${form.last_name || ""} ${form.suffix || ""}`.trim();

        setConfirmConfig({
            show: true,
            title: "CONFIRM SUBMISSION?",
            message: (
                <>
                    Are you sure you want to submit the enrollment application
                    of <br />
                    <strong>{fullName}</strong>?
                </>
            ),
            confirmText: "YES, SUBMIT",
            confirmColor: "#3F9AAE",
            iconClass: "bi-send-fill",
            isSubmitType: true,
        });
    };

    const executeSubmit = async () => {
        setConfirmConfig({ show: false });
        setLoading(true);

        try {
            const formData = new FormData();

            Object.keys(form).forEach((key) => {
                if (form[key]) formData.append(key, form[key]);
            });

            Object.keys(files).forEach((key) => {
                if (files[key]) formData.append(key, files[key]);
            });

            if (captchaVal) {
                formData.append("recaptcha_token", captchaVal);
            }

            await axios.post("/api/public/enroll", formData, {
                headers: { "Content-Type": "multipart/form-data" },
            });

            setSubmittedName(`${form.first_name} ${form.last_name}`);
            setLoading(false);
            setShowSuccessModal(true);
        } catch (error) {
            setLoading(false);
            resetCaptcha();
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
                    title:
                        error.response?.data?.message || "Submission failed.",
                });
            }
        }
    };

    const handleConfirmAction = () => {
        if (confirmConfig.isSubmitType) {
            executeSubmit();
        } else {
            setConfirmConfig({ show: false });
            onClose();
        }
    };

    const handleSuccessClose = () => {
        setShowSuccessModal(false);
        onClose();
    };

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
                style={{
                    zIndex: 1050,
                    overflowY: "hidden",
                    display: showSuccessModal ? "none" : "block",
                }}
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
                            className="modal-header border-bottom border-dark flex-shrink-0 text-white"
                            style={{ backgroundColor: "var(--color-primary)" }}
                        >
                            <h5 className="modal-title fw-bold font-monospace text-uppercase">
                                <i className="bi bi-person-lines-fill me-2"></i>
                                FRESHMEN ENROLLMENT
                            </h5>
                            <button
                                type="button"
                                className="btn-close btn-close-white"
                                onClick={handleSafeClose}
                            ></button>
                        </div>

                        <div
                            ref={modalBodyRef}
                            className="modal-body bg-light p-3 p-md-4 overflow-auto flex-grow-1 position-relative"
                        >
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
                                            <strong>
                                                File Uploads (Step 6):
                                            </strong>{" "}
                                            Accepted file types are PDF, JPG,
                                            JPEG, and PNG. The maximum file size
                                            allowed is{" "}
                                            <strong>2MB per document</strong>.
                                        </li>
                                    </ul>
                                </div>
                            </div>

                            <form
                                id="enrollmentWizard"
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
                                                                form.first_name
                                                            }
                                                            onChange={
                                                                handleChange
                                                            }
                                                            disabled={loading}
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
                                                                form.middle_name
                                                            }
                                                            onChange={
                                                                handleChange
                                                            }
                                                            disabled={loading}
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
                                                                form.last_name
                                                            }
                                                            onChange={
                                                                handleChange
                                                            }
                                                            disabled={loading}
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
                                                            value={form.suffix}
                                                            onChange={
                                                                handleChange
                                                            }
                                                            disabled={loading}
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
                                                    value={form.date_of_birth}
                                                    onChange={handleChange}
                                                    onWheel={(e) =>
                                                        e.target.blur()
                                                    }
                                                    disabled={loading}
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
                                                    value={form.age}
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
                                                    value={form.gender}
                                                    onChange={handleChange}
                                                    disabled={loading}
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
                                                    value={form.civil_status}
                                                    onChange={handleChange}
                                                    disabled={loading}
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
                                                    value={form.citizenship}
                                                    onChange={handleChange}
                                                    disabled={loading}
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
                                                    value={form.religion}
                                                    onChange={handleChange}
                                                    disabled={loading}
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
                                                    value={form.place_of_birth}
                                                    onChange={handleChange}
                                                    disabled={loading}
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
                                                    value={form.home_address}
                                                    onChange={handleChange}
                                                    disabled={loading}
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
                                                        form.provincial_address
                                                    }
                                                    onChange={handleChange}
                                                    disabled={loading}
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
                                                    value={form.email}
                                                    onChange={handleChange}
                                                    disabled={loading}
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
                                                    value={form.contact_number}
                                                    onChange={handleChange}
                                                    disabled={loading}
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
                                                    Leave blank if not
                                                    applicable.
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
                                                    value={form.employer_name}
                                                    onChange={handleChange}
                                                    disabled={loading}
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
                                                        form.employer_contact
                                                    }
                                                    onChange={handleChange}
                                                    disabled={loading}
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
                                                        value={form.father_name}
                                                        onChange={handleChange}
                                                        disabled={loading}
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
                                                            form.father_occupation
                                                        }
                                                        onChange={handleChange}
                                                        disabled={loading}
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
                                                            form.father_contact
                                                        }
                                                        onChange={handleChange}
                                                        disabled={loading}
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
                                                        value={form.mother_name}
                                                        onChange={handleChange}
                                                        disabled={loading}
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
                                                            form.mother_occupation
                                                        }
                                                        onChange={handleChange}
                                                        disabled={loading}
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
                                                            form.mother_contact
                                                        }
                                                        onChange={handleChange}
                                                        disabled={loading}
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
                                                            form.guardian_name
                                                        }
                                                        onChange={handleChange}
                                                        disabled={loading}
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
                                                            form.guardian_occupation
                                                        }
                                                        onChange={handleChange}
                                                        disabled={loading}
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
                                                            form.guardian_contact
                                                        }
                                                        onChange={handleChange}
                                                        disabled={loading}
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
                                                        form.current_school_attended
                                                    }
                                                    onChange={handleChange}
                                                    disabled={loading}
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
                                                    value={form.general_average}
                                                    onChange={handleChange}
                                                    onWheel={(e) =>
                                                        e.target.blur()
                                                    }
                                                    disabled={loading}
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
                                                    className="form-control border-dark bg-secondary bg-opacity-10 font-monospace text-center fw-bold"
                                                    value={
                                                        settings?.school_year ||
                                                        ""
                                                    }
                                                    readOnly
                                                />
                                            </div>
                                            <div className="col-md-4">
                                                <FieldLabel
                                                    icon="bi-clock-fill"
                                                    text="TERM"
                                                    required
                                                />
                                                <input
                                                    type="text"
                                                    className="form-control border-dark bg-secondary bg-opacity-10 font-monospace text-center fw-bold"
                                                    value="1st Term"
                                                    readOnly
                                                />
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
                                                        form.learning_modality
                                                    }
                                                    onChange={handleChange}
                                                    disabled={loading}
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
                                                <input
                                                    type="text"
                                                    className="form-control border-dark bg-secondary bg-opacity-10 font-monospace text-center fw-bold"
                                                    value="Grade 11"
                                                    readOnly
                                                />
                                            </div>
                                            {(() => {
                                                const selectedStrand =
                                                    safeStrands.find(
                                                        (s) =>
                                                            String(s.id) ===
                                                            String(
                                                                form.strand_id,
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
                                                                form.strand_id
                                                            }
                                                            onChange={
                                                                handleChange
                                                            }
                                                            title={
                                                                strandTooltip
                                                            }
                                                            disabled={loading}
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
                                                    icon="bi-upc-scan"
                                                    text="VERIFIED LRN"
                                                    required
                                                />
                                                <input
                                                    type="text"
                                                    className="form-control border-dark bg-warning bg-opacity-10 fw-bold font-monospace text-center"
                                                    value={form.lrn}
                                                    readOnly
                                                />
                                            </div>

                                            <div className="col-12">
                                                <p className="small text-muted font-monospace fst-italic mb-0 text-center">
                                                    <i className="bi bi-info-circle-fill me-1"></i>
                                                    This LRN was verified during
                                                    the New Student Check step.
                                                    Grade Level, Term, and
                                                    School Year are
                                                    automatically assigned.
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* STEP 6: REQUIREMENTS & VERIFICATION */}
                                {step === 6 && (
                                    <div className="fade-in">
                                        <div className="card border-2 border-dark mb-4">
                                            <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                                <i className="bi bi-cloud-arrow-up-fill me-2"></i>
                                                6. UPLOADED SOFT COPIES
                                                (OPTIONAL)
                                            </div>
                                            <div className="card-body row g-3">
                                                {[
                                                    {
                                                        id: "file_psa",
                                                        label: "PSA Birth Certificate",
                                                        icon: "bi-file-earmark-person-fill",
                                                    },
                                                    {
                                                        id: "file_form137",
                                                        label: "Form 137 / SF10",
                                                        icon: "bi-file-earmark-text-fill",
                                                    },
                                                    {
                                                        id: "file_good_moral",
                                                        label: "Certificate of Good Moral",
                                                        icon: "bi-patch-check-fill",
                                                    },
                                                    {
                                                        id: "file_diploma",
                                                        label: "Grade 10 Diploma",
                                                        icon: "bi-award-fill",
                                                    },
                                                    {
                                                        id: "file_card",
                                                        label: "Report Card (F138)",
                                                        icon: "bi-card-checklist",
                                                    },
                                                    {
                                                        id: "file_picture",
                                                        label: "2x2 Picture (2pcs)",
                                                        icon: "bi-person-square",
                                                    },
                                                ].map((req) => {
                                                    const newFile =
                                                        files[req.id];

                                                    return (
                                                        <div
                                                            className="col-md-6"
                                                            key={req.id}
                                                        >
                                                            <div className="p-3 border border-dark bg-light d-inline-block w-100 h-100">
                                                                <label
                                                                    htmlFor={
                                                                        req.id
                                                                    }
                                                                    className="form-label fw-bold small font-monospace d-block mb-2 text-uppercase text-dark"
                                                                >
                                                                    <i
                                                                        className={`bi ${req.icon} me-1`}
                                                                    ></i>{" "}
                                                                    {req.label}
                                                                </label>

                                                                <input
                                                                    type="file"
                                                                    id={req.id}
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
                                                                        loading
                                                                    }
                                                                />

                                                                {newFile ? (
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
                                                                        {!loading && (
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
                                                                ) : (
                                                                    <span className="small text-muted font-monospace fst-italic mt-2 d-block">
                                                                        No file
                                                                        uploaded.
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        <div className="card border-2 border-dark mb-4">
                                            <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace text-danger">
                                                <i className="bi bi-shield-check me-2"></i>
                                                DECLARATION & VERIFICATION
                                            </div>
                                            <div className="card-body text-center">
                                                <div
                                                    className="alert alert-warning border-2 border-dark text-start rounded-0 mb-4 p-3 shadow-sm mx-auto font-monospace text-dark"
                                                    style={{
                                                        maxWidth: "650px",
                                                    }}
                                                >
                                                    <div className="form-check d-flex align-items-center gap-2 m-0">
                                                        <input
                                                            className="form-check-input border-dark mt-0"
                                                            type="checkbox"
                                                            id="agree"
                                                            checked={isAgreed}
                                                            onChange={(e) =>
                                                                setIsAgreed(
                                                                    e.target
                                                                        .checked,
                                                                )
                                                            }
                                                            style={{
                                                                transform:
                                                                    "scale(1.3)",
                                                                cursor: "pointer",
                                                            }}
                                                            disabled={loading}
                                                        />
                                                        <label
                                                            className="form-check-label fw-bold small ms-1"
                                                            htmlFor="agree"
                                                            style={{
                                                                cursor: "pointer",
                                                            }}
                                                        >
                                                            I certify that all
                                                            information and
                                                            documents provided
                                                            are true and
                                                            correct. I
                                                            understand that
                                                            false information is
                                                            grounds for
                                                            disqualification.
                                                        </label>
                                                    </div>
                                                </div>

                                                <div className="d-flex justify-content-center mb-2">
                                                    <ReCAPTCHA
                                                        ref={recaptchaRef}
                                                        sitekey={
                                                            import.meta.env
                                                                .VITE_RECAPTCHA_SITE_KEY
                                                        }
                                                        onChange={(val) =>
                                                            setCaptchaVal(val)
                                                        }
                                                        onExpired={() =>
                                                            setCaptchaVal(null)
                                                        }
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div className="border-top border-dark flex-shrink-0 d-flex justify-content-between gap-2 mt-4 pt-3">
                                    <button
                                        type="button"
                                        className="btn btn-dark fw-bold px-4 btn-press-retro font-monospace"
                                        onClick={handleSafeClose}
                                        disabled={loading}
                                    >
                                        CANCEL
                                    </button>
                                    <div className="d-flex gap-2">
                                        {step > 1 && (
                                            <button
                                                type="button"
                                                className="btn btn-outline-dark border-2 fw-bold px-4 btn-press-retro font-monospace"
                                                onClick={prevStep}
                                                disabled={loading}
                                            >
                                                &larr; BACK
                                            </button>
                                        )}
                                        {step < 6 && (
                                            <button
                                                type="button"
                                                className="btn btn-dark border-2 fw-bold px-4 btn-press-retro font-monospace"
                                                onClick={handleNextStep}
                                                disabled={loading}
                                            >
                                                NEXT &rarr;
                                            </button>
                                        )}
                                        {step === 6 && (
                                            <button
                                                form="enrollmentWizard"
                                                type="submit"
                                                className="btn border-2 border-dark fw-bold px-4 btn-press-retro font-monospace text-dark"
                                                style={{
                                                    backgroundColor:
                                                        "var(--color-primary)",
                                                }}
                                                disabled={loading}
                                            >
                                                SUBMIT
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>

            <Loading show={loading} message="SUBMITTING APPLICATION..." />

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

            <EnrollmentSuccessModal
                show={showSuccessModal}
                onClose={handleSuccessClose}
                studentName={submittedName}
                gradeLevel="11"
                files={files}
            />
        </>
    );
}
