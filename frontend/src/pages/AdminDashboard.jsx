import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./AdminDashboard.css";

function AdminDashboard() {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [errorStatus, setErrorStatus] = useState(null);
    const [refresh, setRefresh] = useState(0);

    useEffect(() => {
        const controller = new AbortController();

        const fetchDashboard = async () => {
            try {
                setLoading(true);
                setError("");
                setErrorStatus(null);
                setStats(null);

                const response = await fetch(
                    "http://localhost:5000/api/admin/dashboard",
                    {
                        credentials: "include",
                        cache: "no-store",
                        signal: controller.signal
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    setErrorStatus(response.status);
                    setError(
                        data.message || "Failed to fetch dashboard"
                    );
                    return;
                }

                setStats(data);

            } catch (error) {
                if (error.name !== "AbortError") {
                    setError("Unable to connect to the server");
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        fetchDashboard();

        return () => controller.abort();

    }, [refresh]);

    const formatPrice = (amount) => {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0
        }).format(amount);
    };

    if (loading) {
        return (
            <div className="admin-message">
                Loading Admin Dashboard...
            </div>
        );
    }

    if (error) {
        return (
            <div className="admin-message">
                <h2>
                    {errorStatus === 403
                        ? "Access Denied"
                        : errorStatus === 401
                        ? "Login Required"
                        : "Unable to Load Dashboard"}
                </h2>

                <p>{error}</p>

                <Link to={errorStatus === 401 ? "/login" : "/"}>
                    {errorStatus === 401
                        ? "Go to Login"
                        : "Back to Home"}
                </Link>
            </div>
        );
    }

    if (!stats) return null;

    const cards = [
        {
            title: "Total Users",
            value: stats.totalUsers,
            icon: "👥",
            color: "blue"
        },
        {
            title: "Total Products",
            value: stats.totalProducts,
            icon: "📦",
            color: "purple"
        },
        {
            title: "Total Orders",
            value: stats.totalOrders,
            icon: "🛒",
            color: "orange"
        },
        {
            title: "Total Order Value",
            value: formatPrice(stats.totalOrderValue),
            icon: "💰",
            color: "green"
        },
        {
            title: "Paid Revenue",
            value: formatPrice(stats.totalRevenue),
            icon: "💳",
            color: "teal"
        }
    ];

    return (
        <div className="admin-dashboard">

            <div className="admin-header">
                <div>
                    <h1>Admin Dashboard</h1>
                    <p>Overview of your ShopEase store</p>
                </div>

                <button
                    className="admin-refresh-btn"
                    onClick={() => setRefresh((value) => value + 1)}
                >
                    ↻ Refresh
                </button>
            </div>

            <div className="admin-stats-grid">
                {cards.map((card) => (
                    <div
                        className={`admin-stat-card ${card.color}`}
                        key={card.title}
                    >
                        <div className="admin-stat-icon">
                            {card.icon}
                        </div>

                        <h3>{card.title}</h3>
                        <h2>{card.value}</h2>
                    </div>
                ))}
            </div>

            <Link to="/" className="admin-back-link">
                ← Back to Store
            </Link>

        </div>
    );
}

export default AdminDashboard;