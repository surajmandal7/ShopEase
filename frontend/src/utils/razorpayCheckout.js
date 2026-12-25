const API = "http://localhost:5000/api/payments";
let scriptPromise;
const active = new Map();

export function loadRazorpayCheckout() {
  if (typeof window.Razorpay === "function") return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      let timeout;
      const fail = () => {
        clearTimeout(timeout);
        script.remove();
        scriptPromise = undefined;
        reject(new Error("Razorpay could not load. Check your connection and retry."));
      };
      script.onload = () => {
        clearTimeout(timeout);
        if (typeof window.Razorpay === "function") resolve();
        else fail();
      };
      script.onerror = fail;
      timeout = setTimeout(fail, 15000);
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

async function request(id, action, body) {
  const response = await fetch(`${API}/${encodeURIComponent(id)}/${action}`, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    ...(body ? {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    } : {})
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("Could not read the payment response. Check this order in My Orders.");
  }
  if (!response.ok) {
    throw new Error(data.message || "Payment status could not be confirmed");
  }
  return data;
}

function confirmPaid(data, id) {
  return data?.paid === true &&
    data.order?._id === id &&
    data.order.paymentStatus === "Paid";
}

export async function checkOnlinePayment(id) {
  const data = await request(id, "reconcile");
  if (confirmPaid(data, id)) return { paid: true, order: data.order };
  return { paid: false, order: data.order, message: "Payment is not confirmed yet. If you already attempted payment, check its status before trying again." };
}

async function runPayment(order) {
  const id = order._id;
  await loadRazorpayCheckout();
  const start = await request(id, "start");
  if (confirmPaid(start, id)) return { paid: true, order: start.order };
  if (start.paid !== false || start.order?._id !== id ||
      typeof start.keyId !== "string" || !start.keyId.startsWith("rzp_test_") ||
      typeof start.gatewayOrderId !== "string" || !start.gatewayOrderId.startsWith("order_") ||
      !Number.isSafeInteger(start.amount) || start.amount <= 0 ||
      start.amount !== order.totalPrice * 100 || start.currency !== "INR") {
    throw new Error("Payment configuration does not match this test order. Do not pay.");
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let verifying = false;

    function finish(result) {
      if (settled) return;
      settled = true;
      resolve(result);
    }

    async function recover(message) {
      try {
        const state = await checkOnlinePayment(id);
        if (state.paid) return finish(state);
      } catch {
        // A network or capture delay is not proof of payment failure.
      }
      finish({ paid: false, message });
    }

    const checkout = new window.Razorpay({
      key: start.keyId,
      order_id: start.gatewayOrderId,
      amount: start.amount,
      currency: start.currency,
      name: "ShopEase",
      description: "ShopEase test order",
      prefill: {
        name: order.shippingAddress?.fullName || "",
        contact: order.shippingAddress?.phone || ""
      },
      theme: { color: "#2563eb" },
      handler: async (response) => {
        if (settled || verifying) return;
        verifying = true;
        try {
          const data = await request(id, "verify", {
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature
          });
          if (confirmPaid(data, id)) finish({ paid: true, order: data.order });
          else await recover("Payment not confirmed yet. Check the status of this order before retrying.");
        } catch {
          await recover("Payment verification is pending. Check the status of this order before retrying.");
        }
      },
      modal: {
        ondismiss: () => {
          if (settled || verifying) return;
          verifying = true;
          void recover("Checkout closed. Resume this same order or check its payment status.");
        },
        confirm_close: true
      },
      retry: { enabled: true }
    });

    // Razorpay's own modal handles failed attempts; keep the same gateway order.
    try {
      checkout.open();
    } catch {
      settled = true;
      reject(new Error("Unable to open Razorpay. Resume this order from My Orders."));
    }
  });
}

export function payOnlineOrder(order) {
  if (active.has(order._id)) return active.get(order._id);
  const operation = runPayment(order).finally(() => active.delete(order._id));
  active.set(order._id, operation);
  return operation;
}
