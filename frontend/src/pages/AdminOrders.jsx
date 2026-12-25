import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import "./AdminOrders.css";

const API_URL = "http://localhost:5000/api/admin/orders";

const statusSteps = [
    "Placed",
    "Confirmed",
    "Processing",
    "Shipped",
    "Delivered"
];

function AdminOrders() {

    const [orders, setOrders] = useState([]);
    const [totalOrders, setTotalOrders] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [actionError, setActionError] = useState("");
    const [updating, setUpdating] = useState(null);
    const [refresh, setRefresh] = useState(0);

    // Fetch all orders
    useEffect(() => {

        const controller = new AbortController();

        const fetchOrders = async () => {
            try {
                setLoading(true);
                setError("");
                setMessage("");
                setActionError("");
                setOrders([]);

                const response = await fetch(API_URL, {
                    credentials: "include",
                    cache: "no-store",
                    signal: controller.signal
                });

                const data = await response.json();

                if (!response.ok) {
                    setError(
                        data.message || "Failed to fetch orders"
                    );
                    return;
                }

                setOrders(data.orders);
                setTotalOrders(data.totalOrders);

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

        fetchOrders();

        return () => controller.abort();

    }, [refresh]);

    // Find the next valid order status
    const getNextStatus = (currentStatus) => {

        const index = statusSteps.indexOf(currentStatus);

        if (
            index === -1 ||
            index === statusSteps.length - 1
        ) {
            return null;
        }

        return statusSteps[index + 1];
    };

    // Update an order status
    const handleStatusUpdate = async (order) => {

        if (updating) return;

        const nextStatus = getNextStatus(order.orderStatus);

        if (!nextStatus) return;

        const confirmed = window.confirm(
            `Update order status to ${nextStatus}?`
        );

        if (!confirmed) return;

        setUpdating(order._id);
        setMessage("");
        setActionError("");

        try {

            const response = await fetch(
                `${API_URL}/${order._id}/status`,
                {
                    method: "PATCH",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        orderStatus: nextStatus
                    })
                }
            );

            const data = await response.json();

            if (
                response.status === 401 ||
                response.status === 403
            ) {
                setOrders([]);
                setError(
                    data.message || "Admin access required"
                );
                return;
            }

            if (!response.ok) {
                setActionError(
                    data.message || "Failed to update order"
                );
                return;
            }

            // Update the table without reloading
            setOrders((previous) =>
                previous.map((item) =>
                    item._id === data.order._id
                        ? { ...item, ...data.order }
                        : item
                )
            );

            setMessage(data.message);

        } catch (error) {
            setActionError(
                "Unable to confirm update. Please refresh before retrying."
            );
        } finally {
            setUpdating(null);
        }
    };
    const handlePaymentConfirm = async (order) => {

    if (updating) return;

    const confirmed = window.confirm(
        "Confirm that the full COD payment has been collected?"
    );

    if (!confirmed) return;

    setUpdating(order._id);
    setMessage("");
    setActionError("");

    try {

        const response = await fetch(
            `${API_URL}/${order._id}/payment`,
            {
                method: "PATCH",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    paymentStatus: "Paid"
                })
            }
        );

        const data = await response.json();

        if (
            response.status === 401 ||
            response.status === 403
        ) {
            setOrders([]);
            setError(data.message || "Admin access required");
            return;
        }

        if (!response.ok) {
            setActionError(
                data.message || "Failed to update payment"
            );
            return;
        }

        setOrders((previous) =>
            previous.map((item) =>
                item._id === data.order._id
                    ? { ...item, ...data.order }
                    : item
            )
        );

        setMessage(data.message);

    } catch (error) {

        setActionError(
            "Unable to confirm payment update. Refresh before retrying."
        );

    } finally {
        setUpdating(null);
    }
};

    const formatPrice = (price) => {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0
        }).format(price);
    };

    const formatDate = (date) => {
        return new Date(date).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    };

    if (loading) {
        return (
            <p className="admin-orders">
                Loading orders...
            </p>
        );
    }

    if (error) {
        return <p className="admin-orders">{error}</p>;
    }

    return (
        <div className="admin-orders">

            <div className="admin-orders-header">

                <div>
                    <h1>Manage Orders</h1>
                    <p>{totalOrders} orders found</p>

                    {totalOrders > orders.length && (
                        <p>Showing the latest {orders.length} orders</p>
                    )}
                </div>

                <button
                    className="admin-orders-refresh"
                    onClick={() => setRefresh((value) => value + 1)}
                    disabled={Boolean(updating)}
                >
                    ↻ Refresh
                </button>

            </div>

            {message && (
                <div className="admin-order-success" role="status">
                    {message}
                </div>
            )}

            {actionError && (
                <div className="admin-order-error" role="alert">
                    {actionError}
                </div>
            )}

            <div className="admin-orders-table-container">

                <table className="admin-orders-table">

                    <thead>
                        <tr>
                            <th>Order ID</th>
                            <th>Customer</th>
                            <th>Date</th>
                            <th>Amount</th>
                            <th>Payment</th>
                            <th>Order Status</th>
                            <th>Action</th>
                        </tr>
                    </thead>

                    <tbody>

                        {orders.map((order) => (

                            <tr key={order._id}>

                                <td>
                                    <strong>
                                        #{order._id.slice(-8).toUpperCase()}
                                    </strong>
                                </td>

                                <td>
                                    <strong>
                                        {order.user?.name || "Unknown User"}
                                    </strong>

                                    <div className="admin-customer-email">
                                        {order.user?.email || "Unavailable"}
                                    </div>
                                </td>

                                <td>
                                    {formatDate(order.createdAt)}
                                </td>

                                <td>
                                    <strong>
                                        {formatPrice(order.totalPrice)}
                                    </strong>
                                </td>

                                <td>
                                    <div>
                                        {order.paymentMethod === "COD"
                                            ? "Cash on Delivery"
                                            : order.paymentMethod}
                                    </div>

                                    <span className={
                                        order.paymentStatus === "Paid"
                                            ? "payment-paid"
                                            : "payment-pending"
                                    }>
                                        {order.paymentStatus}
                                    </span>
                                    {order.paymentMethod === "COD" &&
    order.orderStatus === "Delivered" &&
    order.paymentStatus === "Pending" && (

        <button
            className="admin-mark-paid-btn"
            disabled={Boolean(updating)}
            onClick={() => handlePaymentConfirm(order)}
        >
            {updating === order._id
                ? "Updating..."
                : "Mark as Paid"}
        </button>

    )}
                                </td>

                                <td>
                                    <span className={
                                        `admin-order-status ${order.orderStatus.toLowerCase()}`
                                    }>
                                        {order.orderStatus}
                                    </span>
                                </td>

                                <td>

                                    {getNextStatus(order.orderStatus) ? (

                                        <button
                                            className="admin-update-status-btn"
                                            disabled={Boolean(updating)}
                                            onClick={() =>
                                                handleStatusUpdate(order)
                                            }
                                        >
                                            {updating === order._id
                                                ? "Updating..."
                                                : `Mark ${getNextStatus(
                                                    order.orderStatus
                                                )}`}
                                        </button>

                                    ) : (

                                        <span className="admin-order-complete">
                                            {order.orderStatus === "Delivered"
                                                ? "✓ Completed"
                                                : "No further action"}
                                        </span>

                                    )}
                                    <Link
  to={`/admin/orders/${order._id}`}
  className="admin-view-order-btn"
>
  View Details
</Link>

                                </td>

                            </tr>
                        ))}

                        {orders.length === 0 && (
                            <tr>
                                <td colSpan="7">No orders found</td>
                            </tr>
                        )}

                    </tbody>

                </table>

            </div>

        </div>
    );
}

export default AdminOrders;