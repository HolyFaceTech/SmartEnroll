import {
    Chart as ChartJS,
    ArcElement,
    Tooltip,
    Legend,
    CategoryScale,
    LinearScale,
    BarElement,
    PointElement,
    LineElement,
    Filler,
} from "chart.js";

ChartJS.register(
    ArcElement,
    Tooltip,
    Legend,
    CategoryScale,
    LinearScale,
    BarElement,
    PointElement,
    LineElement,
    Filler,
);

export const RETRO_PALETTE = [
    "#3F9AAE", // Primary Teal
    "#F96E5B", // Alert Coral
    "#F4D03F", // Highlight Yellow
    "#79C9C5", // Secondary Teal
    "#2D3436", // Ink Dark
    "#8e44ad", // Purple
    "#27ae60", // Green
    "#e67e22", // Orange
];

export const STATUS_COLOR_MAP = {
    enrolled: "#3F9AAE",
    pending: "#F4D03F",
    "on hold": "#e67e22",
    graduate: "#27ae60",
    "drop out": "#F96E5B",
    released: "#2D3436",
};

export const SLOT_COLOR_MAP = {
    full: "#F96E5B",
    near_full: "#F4D03F",
    open: "#3F9AAE",
};

/** Reactive center percentage plugin for Doughnut charts */
export const centerTextPlugin = {
    id: "centerText",
    beforeDraw(chart) {
        if (chart.config.type !== "doughnut") return;

        const dataset = chart.config.data?.datasets?.[0];
        if (
            !dataset ||
            !Array.isArray(dataset.data) ||
            dataset.data.length === 0
        ) {
            return;
        }

        const {
            ctx,
            chartArea: { top, bottom, left, right, height },
        } = chart;

        const grandTotal = dataset.data.reduce(
            (acc, v) => acc + Number(v || 0),
            0,
        );
        const visibleTotal = dataset.data.reduce((acc, v, idx) => {
            return chart.getDataVisibility(idx) ? acc + Number(v || 0) : acc;
        }, 0);

        const pct =
            grandTotal > 0 ? Math.round((visibleTotal / grandTotal) * 100) : 0;

        ctx.save();
        const centerX = (left + right) / 2;
        const centerY = (top + bottom) / 2;
        const mainSize = Math.max(16, Math.min(28, Math.round(height / 8)));

        ctx.font = `900 ${mainSize}px "Courier New", monospace`;
        ctx.textBaseline = "middle";
        ctx.textAlign = "center";
        ctx.fillStyle = "#000000";
        ctx.fillText(`${pct}%`, centerX, centerY - 8);

        ctx.font = `700 11px "Courier New", monospace`;
        ctx.fillStyle = "#555555";
        ctx.fillText(
            `${visibleTotal.toLocaleString()} STD`,
            centerX,
            centerY + 14,
        );
        ctx.restore();
    },
};

export const BASE_CHART_OPTIONS = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: {
            position: "bottom",
            labels: {
                boxWidth: 14,
                padding: 12,
                color: "#000000",
                font: {
                    family: "'Courier New', Courier, monospace",
                    weight: "bold",
                    size: 11,
                },
            },
        },
        tooltip: {
            backgroundColor: "#2D3436",
            titleColor: "#F4D03F",
            bodyColor: "#FFFFFF",
            borderColor: "#000000",
            borderWidth: 2,
            cornerRadius: 4,
            padding: 10,
            titleFont: {
                family: "'Courier New', Courier, monospace",
                weight: "bold",
            },
            bodyFont: {
                family: "'Courier New', Courier, monospace",
            },
        },
    },
};
