import axios from "axios";

window.axios = axios;

window.axios.defaults.headers.common["X-Requested-With"] = "XMLHttpRequest";
window.axios.defaults.headers.common["Accept"] = "application/json";
window.axios.defaults.timeout = 20000;

window.axios.interceptors.request.use(
    (config) => {
        const token =
            localStorage.getItem("token") || sessionStorage.getItem("token");

        const requestUrl = config.url || "";
        const isSameOriginOrRelative =
            requestUrl.startsWith("/") ||
            requestUrl.startsWith(window.location.origin);

        if (token && isSameOriginOrRelative) {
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
        const status = error.response?.status;
        const currentPath = window.location.pathname;

        if (status === 401 || status === 419) {
            const publicOrAuthPaths = [
                "/",
                "/maintenance",
                "/login",
                "/forgot-password",
                "/verify-email",
            ];
            const isExcludedPage =
                publicOrAuthPaths.includes(currentPath) ||
                currentPath.startsWith("/password-reset");

            if (!isExcludedPage) {
                localStorage.removeItem("token");
                localStorage.removeItem("user");
                sessionStorage.removeItem("token");
                sessionStorage.removeItem("user");

                window.location.href = "/login?status=session_expired";
            }
        }

        if (status === 503) {
            const rawUser =
                localStorage.getItem("user") || sessionStorage.getItem("user");
            let isAdmin = false;

            if (rawUser) {
                try {
                    isAdmin = JSON.parse(rawUser)?.role === "admin";
                } catch {
                    isAdmin = false;
                }
            }

            if (!isAdmin) {
                localStorage.removeItem("token");
                localStorage.removeItem("user");
                sessionStorage.removeItem("token");
                sessionStorage.removeItem("user");
            }

            const isExemptFromRedirect =
                currentPath === "/maintenance" || currentPath === "/login";

            if (!isExemptFromRedirect) {
                window.location.href = "/maintenance";
            }
        }

        return Promise.reject(error);
    },
);
