import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import "./MyOrders.css";
import "../Components/OnlinePayment.css";

function canCancel(order) {
  return ["Placed", "Confirmed"].includes(order.orderStatus) &&
    order.paymentMethod === "COD" &&
    order.paymentStatus === "Pending";
}

function noPaymentRequired(order) {
  return order.orderStatus === "Cancelled" &&
    order.paymentMethod === "COD" &&
    order.paymentStatus === "Pending";
}

function MyOrders() {

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loginRequired, setLoginRequired] = useState(false);

  const [cancellingId, setCancellingId] = useState(null);
  const [cancelNotice, setCancelNotice] = useState(null);

  async function handleCancel(order) {
    if (cancellingId || !canCancel(order)) return;
    if (!window.confirm("Cancel this order? This cannot be undone.")) return;

    setCancellingId(order._id);
    setCancelNotice(null);

    try {
      const response = await fetch(
        `http://localhost:5000/api/orders/${order._id}/cancel`,
        { method: "PATCH", credentials: "include" }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to cancel order");
      }
      if (data.order?.orderStatus !== "Cancelled") {
        throw new Error("Cancellation could not be confirmed. Refresh your orders.");
      }
      setOrders(previous => previous.map(item =>
        item._id === order._id ? { ...item, ...data.order } : item
      ));
      setCancelNotice({ id: order._id, message: data.message || "Order cancelled successfully" });
    } catch (error) {
      setCancelNotice({ id: order._id, error: true, message: error.message || "Unable to cancel order" });
    } finally {
      setCancellingId(null);
    }
  }

  // Fetch customer orders

  useEffect(() => {

    const controller = new AbortController();

    async function fetchOrders() {

      try {

        const response = await fetch(
          "http://localhost:5000/api/orders/my",
          {
            credentials: "include",
            cache: "no-store",
            signal: controller.signal
          }
        );

        const data = await response.json();

        if (response.status === 401) {
          setLoginRequired(true);
          return;
        }

        if (!response.ok) {
          throw new Error(
            data.message || "Failed to fetch orders"
          );
        }

        setOrders(data.orders);

      } catch (error) {

        if (!controller.signal.aborted) {
          setError(error.message);
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false);
        }

      }

    }

    fetchOrders();

    return () => controller.abort();

  }, []);

  // Loading state

  if (loading) {
    return (
      <p className="orders-message">
        Loading your orders...
      </p>
    );
  }

  // User not logged in

  if (loginRequired) {
    return (
      <div className="orders-message">

        <h2>Please login to view your orders</h2>

        <Link to="/login">Login</Link>

      </div>
    );
  }

  // Error state

  if (error) {
    return (
      <p className="orders-message">{error}</p>
    );
  }

  // No orders

  if (orders.length === 0) {
    return (
      <div className="orders-message">

        <h1>No Orders Yet</h1>

        <p>You haven't placed any orders.</p>

        <Link to="/" className="view-order-btn">
          Start Shopping
        </Link>

      </div>
    );
  }

  return (

    <div className="my-orders-page">

      <h1>My Orders</h1>

      <p className="orders-subtitle">
        View your recent orders and their status.
      </p>

      {orders.map((order) => (

        <div className="my-order-card" key={order._id}>

          <div className="my-order-header">

            <div>
              <h3>
                Order #{order._id.slice(-8).toUpperCase()}
              </h3>

              <p>
                Placed on{" "}
                {new Date(order.createdAt).toLocaleDateString(
                  "en-IN",
                  {
                    day: "numeric",
                    month: "long",
                    year: "numeric"
                  }
                )}
              </p>
            </div>

            <span
              className={`my-order-status ${order.orderStatus.toLowerCase().replaceAll(" ", "-")}`}
            >
              {order.orderStatus}
            </span>

          </div>

          <div className="my-order-products">

            {order.items.map((item) => (

              <div
                className="my-order-product"
                key={item._id}
              >

                <img
                  src={item.image}
                  alt={item.name}
                />

                <div className="my-order-product-info">

                  <h3>{item.name}</h3>

                  <p>Quantity: {item.quantity}</p>

                  <p>₹{item.price.toLocaleString("en-IN")}</p>

                </div>

                <strong>
                  ₹{(item.price * item.quantity).toLocaleString("en-IN")}
                </strong>

              </div>

            ))}

          </div>

          <div className="my-order-footer">

            <div>

              <p>
                Payment:{" "}
                {order.paymentMethod === "COD"
                  ? "Cash on Delivery"
                  : order.paymentMethod === "RAZORPAY" ? "Online Payment (Razorpay)" : order.paymentMethod}
              </p>

              <p>
                Payment Status: {noPaymentRequired(order)
                  ? "No payment required"
                  : order.paymentStatus}
              </p>
              {noPaymentRequired(order) && (
                <p className="cancelled-order-value">Original order total</p>
              )}

              <h2>
                ₹{order.totalPrice.toLocaleString("en-IN")}
              </h2>
              {noPaymentRequired(order) && <p>Amount payable: ₹0</p>}
            </div>

            <div className="my-order-actions">
              {canCancel(order) && (
                <button
                  type="button"
                  className="my-order-cancel-btn"
                  disabled={cancellingId !== null}
                  onClick={() => handleCancel(order)}
                >
                  {cancellingId === order._id ? "Cancelling..." : "Cancel Order"}
                </button>
              )}
              <Link
                to={`/orders/${order._id}`}
                className="view-order-btn"
              >
                {order.orderStatus === "Awaiting Payment" && order.paymentMethod === "RAZORPAY"
                  ? "Resume Payment"
                  : "View Order Details"}
              </Link>
            </div>

          </div>

          {cancelNotice?.id === order._id && (
            <p role="status" className={`my-order-cancel-notice${cancelNotice.error ? " error" : ""}`}>
              {cancelNotice.message}
            </p>
          )}

        </div>

      ))}

    </div>

  );
}

export default MyOrders;
