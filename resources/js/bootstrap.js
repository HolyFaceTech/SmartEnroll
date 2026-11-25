import axios from "axios";
window.axios = axios;

window.axios.defaults.headers.common["X-Requested-With"] = "XMLHttpRequest";

window.axios.interceptors.request.use(
    (config) => {
        const token =
            localStorage.getItem("token") || sessionStorage.getItem("token");

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        } else {
            delete config.headers.Authorization;
        }

        return config;
    },
    (error) => Promise.reject(error),
);

window.axios.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response && error.response.status === 401) {
            const currentPath = window.location.pathname;
            const authPaths = ["/login", "/forgot-password", "/verify-email"];
            const isAuthPage =
                authPaths.includes(currentPath) ||
                currentPath.startsWith("/password-reset");

            if (!isAuthPage) {
                localStorage.removeItem("token");
                localStorage.removeItem("user");
                sessionStorage.removeItem("token");
                sessionStorage.removeItem("user");
                delete window.axios.defaults.headers.common["Authorization"];

                window.location.href = "/login?status=session_expired";
            }
        }

        // CASE B: 503 SERVICE UNAVAILABLE (Maintenance Mode)
        if (error.response && error.response.status === 503) {
            // Iwasan ang infinite loop kung nasa maintenance page na
            if (window.location.pathname !== "/maintenance") {
                window.location.href = "/maintenance";
            }
        }

        return Promise.reject(error);
    },
);
