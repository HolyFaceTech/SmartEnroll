import axios from "axios";
import {
    clearAuthSession,
    getAuthSession,
    getDashboardPathByRole,
} from "./utils/authSession";

window.axios = axios;

window.axios.defaults.headers.common["X-Requested-With"] = "XMLHttpRequest";
window.axios.defaults.headers.common["Accept"] = "application/json";
window.axios.defaults.timeout = 20000;

const isGuestAuthRoute = (pathname) =>
    ["/login", "/forgot-password", "/verify-email"].includes(pathname);

const isPortalRoute = (pathname) =>
    pathname.startsWith("/admin") ||
    pathname.startsWith("/head") ||
    pathname.startsWith("/staff");

window.axios.interceptors.request.use(
    (config) => {
        const session = getAuthSession();
        const token = session?.token;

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
                clearAuthSession();
                delete window.axios.defaults.headers.common["Authorization"];
                window.location.href = "/login?status=session_expired";
            }
        }

        if (status === 503) {
            const session = getAuthSession();
            const isAdmin = session?.user?.role === "admin";

            if (!isAdmin) {
                clearAuthSession();
                delete window.axios.defaults.headers.common["Authorization"];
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

window.addEventListener("storage", (event) => {
    if (event.key !== "token") return;

    const currentPath = window.location.pathname;

    if (!event.newValue) {
        if (isPortalRoute(currentPath)) {
            window.location.href = "/login?status=session_expired";
        }
        return;
    }

    if (isGuestAuthRoute(currentPath)) {
        const session = getAuthSession();
        if (session?.user?.role) {
            window.location.href = getDashboardPathByRole(session.user.role);
        }
        return;
    }

    if (
        event.oldValue &&
        event.oldValue !== event.newValue &&
        isPortalRoute(currentPath)
    ) {
        const session = getAuthSession();
        if (session?.user?.role) {
            window.location.href = getDashboardPathByRole(session.user.role);
        }
    }
});
