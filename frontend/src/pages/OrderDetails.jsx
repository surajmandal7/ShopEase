import OrderTracking from "../Components/OrderTracking";
import { useState, useEffect } from "react";
import { useParams, useLocation, Link } from "react-router-dom";
import "./OrderDetails.css";
import "../Components/OnlinePayment.css";
import OnlinePaymentActions from "../Components/OnlinePaymentActions";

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

function OrderDetails({ admin = false }) {

  const { id } = useParams();
  const location = useLocation();

  const [result, setResult] = useState(null);
  const [cancelState, setCancelState] = useState(null);
  const cancellation = cancelState?.id === id && !admin ? cancelState : null;

  async function handleCancel(order) {
    if (admin || cancellation?.pending || !canCancel(order)) return;
    if (!window.confirm("Cancel this order? This cannot be undone.")) return;

    setCancelState({ id, pending: true });
    try {
      const response = await fetch(
        `http://localhost:5000/api/orders/${id}/cancel`,
        { method: "PATCH", credentials: "include" }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to cancel order");
      }
      if (data.order?.orderStatus !== "Cancelled") {
        throw new Error("Cancellation could not be confirmed. Refresh the page.");
      }
      setResult(previous =>
        previous?.id === id && previous.admin === admin && previous.order
          ? { ...previous, order: { ...previous.order, ...data.order } }
          : previous
      );
      setCancelState({ id, message: data.message || "Order cancelled successfully" });
    } catch (error) {
      setCancelState({ id, error: true, message: error.message || "Unable to cancel order" });
    }
  }

  useEffect(() => {

    const controller = new AbortController();

    async function fetchOrder() {

      try {

        const response = await fetch(
          admin
    ? `http://localhost:5000/api/admin/orders/${id}`
    : `http://localhost:5000/api/orders/${id}`,
          {
            credentials: "include",
            cache: "no-store",
            signal: controller.signal
          }
        );

        const data = await response.json();

        if (response.status === 401) {
          setResult({
            id,
            admin,
            loginRequired: true
          });
          return;
        }

        if (!response.ok) {
          throw new Error(
            data.message || "Failed to fetch order"
          );
        }

        if (!controller.signal.aborted) {
          setResult({
            id,
            admin,
            order: data.order
          });
        }

      } catch (error) {

        if (!controller.signal.aborted) {
          setResult({
            id,
            admin,
            error: error.message
          });
        }

      }

    }

    fetchOrder();

    return () => controller.abort();

  }, [id, admin]);

  // Loading state

  if (!result || result.id !== id || result.admin !== admin) {
    return (
      <p className="order-message">
        Loading order details...
      </p>
    );
  }

  // Authentication required

  if (result.loginRequired) {
    return (
      <div className="order-message">
        <h2>Please login to view your order</h2>
        <Link to="/login">Login</Link>
      </div>
    );
  }

  // Error state

  if (result.error) {
    return (
      <div className="order-message">
        <h2>{result.error}</h2>
        <Link to={admin ? "/admin/orders" : "/"}>{admin ? "Back to Admin Orders" : "Back to Home"}</Link>
      </div>
    );
  }

  const order = result.order;
  const address = order.shippingAddress;

  const newlyPlaced =
    location.state?.justPlaced &&
    order.orderStatus === "Placed";

  return (

    <div className="order-details-page">

      <div className="order-header">

        {newlyPlaced && (
          <div className="order-success-icon">✓</div>
        )}

        <h1>
          {newlyPlaced
            ? "Order Placed Successfully!"
            : "Order Details"}
        </h1>

        {newlyPlaced && (
          <p>Thank you for shopping with ShopEase.</p>
        )}

        <span className={`order-status-badge ${order.orderStatus.toLowerCase().replaceAll(" ", "-")}`}>
          {order.orderStatus}
        </span>

      </div>
      <OrderTracking status={order.orderStatus} />

      {!admin && order.paymentMethod === "RAZORPAY" && (
        <OnlinePaymentActions
          key={order._id}
          order={order}
          initialNotice={location.state?.paymentNotice}
          onPaid={(updated) => setResult(previous =>
            previous?.id === id && previous.admin === admin && previous.order
              ? { ...previous, order: { ...previous.order, ...updated } }
              : previous
          )}
        />
      )}

      <section className="order-info-card">

        <h2>Order Information</h2>

        <div className="order-info-row">
          <span>Order ID</span>
          <strong>{order._id}</strong>
        </div>

        <div className="order-info-row">
          <span>Order Date</span>
          <strong>
            {new Date(order.createdAt).toLocaleDateString("en-IN")}
          </strong>
        </div>

      </section>

      <section className="order-info-card">

        <h2>Ordered Products</h2>

        {order.items.map((item) => (

          <div className="ordered-product" key={item._id}>

            <img src={item.image} alt={item.name} />

            <div className="ordered-product-info">
              <h3>{item.name}</h3>
              <p>Quantity: {item.quantity}</p>
              <p>Unit Price: ₹{item.price}</p>
            </div>

            <strong>
              ₹{(item.price * item.quantity).toLocaleString("en-IN")}
            </strong>

          </div>

        ))}

      </section>

      <section className="order-info-card">

        <h2>Shipping Address</h2>

        <div className="shipping-details">

          <strong>{address.fullName}</strong>
          <p>{address.address}</p>

          <p>
            {address.city}, {address.state} - {address.pincode}
          </p>

          <p>{address.country}</p>
          <p>Phone: {address.phone}</p>

        </div>

      </section>

      <section className="order-info-card">

        <h2>Payment Details</h2>

        <div className="order-info-row">
          <span>Payment Method</span>
          <strong>
            {order.paymentMethod === "COD"
              ? "Cash on Delivery"
              : order.paymentMethod === "RAZORPAY" ? "Online Payment (Razorpay)" : order.paymentMethod}
          </strong>
        </div>

        <div className="order-info-row">
          <span>Payment Status</span>
          <strong>{noPaymentRequired(order) ? "No payment required" : order.paymentStatus}</strong>
        </div>

        {order.razorpayPaymentId && (
          <div className="order-info-row">
            <span>Payment ID</span>
            <strong>{order.razorpayPaymentId}</strong>
          </div>
        )}

        <hr />

        <div className="order-info-row order-total">

          <span>{noPaymentRequired(order) ? "Original Order Total" : "Total Amount"}</span>

          <strong>
            ₹{order.totalPrice.toLocaleString("en-IN")}
          </strong>

        </div>

        {noPaymentRequired(order) && (
          <div className="order-info-row order-payable">
            <span>Amount Payable</span>
            <strong>₹0</strong>
          </div>
        )}
      </section>

      {!admin && (canCancel(order) || cancellation?.message) && (
        <section className="order-info-card">
          {canCancel(order) && (
            <button
              type="button"
              className="order-cancel-btn"
              disabled={Boolean(cancellation?.pending)}
              onClick={() => handleCancel(order)}
            >
              {cancellation?.pending ? "Cancelling..." : "Cancel Order"}
            </button>
          )}
          {cancellation?.message && (
            <p role="status" className={`order-cancel-notice${cancellation.error ? " error" : ""}`}>
              {cancellation.message}
            </p>
          )}
        </section>
      )}
      <Link to={admin ? "/admin/orders" : "/orders"} className="order-history-btn">
        {admin ? "Back to Admin Orders" : "View My Orders"}
      </Link>

      <Link to="/" className="order-continue-btn">
        Continue Shopping
      </Link>

    </div>

  );
}

export default OrderDetails;
