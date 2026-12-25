import { useRef, useState } from "react";
import { checkOnlinePayment, payOnlineOrder } from "../utils/razorpayCheckout";
import "./OnlinePayment.css";

export default function OnlinePaymentActions({ order, initialNotice, onPaid }) {
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState(initialNotice || "");
  const lock = useRef(false);
  const pending = order.orderStatus === "Awaiting Payment" &&
    order.paymentStatus === "Pending";

  async function handlePayment(action) {
    if (lock.current || !pending) return;
    lock.current = true;
    setBusy(action);
    setNotice("");
    try {
      const result = action === "pay"
        ? await payOnlineOrder(order)
        : await checkOnlinePayment(order._id);
      if (result.paid) {
        onPaid(result.order);
        setNotice("Payment verified successfully.");
      } else {
        setNotice(result.message || "Payment not confirmed.");
      }
    } catch (error) {
      setNotice(error.message || "Payment status could not be confirmed.");
    } finally {
      lock.current = false;
      setBusy("");
    }
  }

  if (order.paymentStatus === "Paid") {
    return (
      <section className="shopease-paid-panel" role="status">
        <strong>Payment verified</strong>
        <span>Your order has been confirmed for fulfilment.</span>
      </section>
    );
  }

  if (!pending) return null;

  return (
    <section className="order-info-card shopease-payment-recovery">
      <h2>Complete Online Payment</h2>
      <p>Your stock is reserved. Resume this order rather than creating another checkout.</p>
      <p className="shopease-payment-note">If you already attempted payment, check its status first.</p>
      <div className="shopease-payment-buttons">
        <button type="button" className="shopease-pay-now" disabled={Boolean(busy)}
          onClick={() => handlePayment("pay")}>
          {busy === "pay" ? "Processing payment..." : `Pay ₹${order.totalPrice.toLocaleString("en-IN")}`}
        </button>
        <button type="button" className="shopease-check-payment" disabled={Boolean(busy)}
          onClick={() => handlePayment("check")}>
          {busy === "check" ? "Checking..." : "Check Payment Status"}
        </button>
      </div>
      {notice && <p className="shopease-payment-notice" role="status">{notice}</p>}
      <small className="shopease-payment-note">Test mode. Do not use real payment details.</small>
    </section>
  );
}
