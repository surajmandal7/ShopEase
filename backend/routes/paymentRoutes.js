const express = require("express");
const crypto = require("node:crypto");
const Order = require("../models/Order");

const router = express.Router();
// Load the gateway lazily so existing COD works even if online payment is disabled.
const gateway = () => require("../config/razorpay");

class PaymentError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function fail(status, message) {
  throw new PaymentError(status, message);
}

function handle(handler) {
  return async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      await handler(req, res);
    } catch (error) {
      if (error instanceof PaymentError) {
        return res.status(error.status).json({ message: error.message });
      }
      // Never expose gateway request objects, authorization headers, or secrets.
      console.error("Online payment operation failed:", error.name || "Error");
      res.status(503).json({
        message: "Payment status could not be confirmed. Check this order before retrying."
      });
    }
  };
}

async function getOrder(req) {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) fail(400, "Invalid order ID");
  const order = await Order.findOne({ _id: req.params.id, user: req.userId });
  if (!order) fail(404, "Order not found");
  if (order.paymentMethod !== "RAZORPAY") fail(409, "Not an online order");
  return order;
}

function amountFor(order) {
  const amount = order.totalPrice * 100;
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    fail(409, "Invalid order amount");
  }
  return amount;
}

function receiptFor(order) {
  return `shopease_${order._id}`;
}

function publicOrder(order) {
  return {
    _id: order._id,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    razorpayOrderId: order.razorpayOrderId,
    razorpayPaymentId: order.razorpayPaymentId,
    paidAt: order.paidAt
  };
}

function checkGatewayOrder(order, remote) {
  if (!remote || typeof remote.id !== "string" ||
      !/^order_[a-zA-Z0-9]+$/.test(remote.id) ||
      remote.receipt !== receiptFor(order) ||
      remote.amount !== amountFor(order) || remote.currency !== "INR" ||
      (order.razorpayOrderId && remote.id !== order.razorpayOrderId)) {
    fail(409, "Payment order details do not match. Contact support.");
  }
}

function checkCaptured(order, remote, payment) {
  checkGatewayOrder(order, remote);
  if (remote.status !== "paid" ||
      remote.amount_paid !== amountFor(order) ||
      payment.order_id !== order.razorpayOrderId ||
      payment.amount !== amountFor(order) || payment.currency !== "INR" ||
      payment.status !== "captured" || payment.captured !== true ||
      payment.amount_refunded !== 0) {
    fail(409, "Payment has not been confirmed as fully captured");
  }
}

// Caller must first verify the payment via the gateway's authenticated API.
async function markPaid(order, remote, payment) {
  checkCaptured(order, remote, payment);
  const updated = await Order.findOneAndUpdate({
    _id: order._id,
    user: order.user,
    paymentMethod: "RAZORPAY",
    orderStatus: "Awaiting Payment",
    paymentStatus: "Pending",
    razorpayOrderId: remote.id
  }, {
    $set: {
      paymentStatus: "Paid",
      orderStatus: "Placed",
      razorpayPaymentId: payment.id,
      paidAt: new Date()
    }
  }, { returnDocument: "after", runValidators: true });
  if (updated) return updated;
  const existing = await Order.findOne({ _id: order._id, user: order.user });
  if (existing?.paymentStatus === "Paid" && existing.razorpayPaymentId === payment.id) {
    return existing; // Idempotent callback or reconciliation.
  }
  fail(409, "Order state changed. Contact support.");
}

async function checkExistingPayment(order) {
  if (!order.razorpayOrderId) return order;
  const remote = await gateway().orders.fetch(order.razorpayOrderId);
  checkGatewayOrder(order, remote);
  const result = await gateway().orders.fetchPayments(remote.id);
  const payments = result.items || [];
  if (remote.status === "paid") {
    const payment = payments.find(p => p.status === "captured" &&
      p.amount_refunded === 0);
    if (!payment) fail(409, "Payment needs review. Do not pay again.");
    return markPaid(order, remote, payment);
  }
  if (remote.status !== "created" && remote.status !== "attempted") {
    fail(409, "Gateway order requires review");
  }
  if (payments.some(p => ["authorized", "captured", "refunded"].includes(p.status))) {
    fail(409, "A payment is being processed or needs review. Do not pay again.");
  }
  return order;
}

// Start payment only after the existing checkout transaction has reserved stock.
router.post("/:id/start", handle(async (req, res) => {
  let order = await getOrder(req);
  if (order.paymentStatus === "Paid") {
    return res.json({ paid: true, order: publicOrder(order) });
  }
  if (order.orderStatus !== "Awaiting Payment") fail(409, "Order is not awaiting payment");
  if (process.env.ENABLE_ONLINE_CHECKOUT !== "true") fail(503, "Online checkout disabled");

  if (!order.razorpayOrderId) {
    // Atomic claim prevents simultaneous SDK order creation. A lost/ambiguous
    // response is reconciled by receipt, never by blindly creating another order.
    const claimed = await Order.findOneAndUpdate({
      _id: order._id,
      user: order.user,
      paymentStatus: "Pending",
      orderStatus: "Awaiting Payment",
      gatewayCreationStarted: { $ne: true },
      razorpayOrderId: { $exists: false }
    }, {
      $set: { gatewayCreationStarted: true }
    }, { returnDocument: "after" });

    let remote;
    if (claimed) {
      remote = await gateway().orders.create({
        amount: amountFor(claimed),
        currency: "INR",
        receipt: receiptFor(claimed),
        partial_payment: false
      });
    } else {
      order = await getOrder(req);
      if (order.paymentStatus === "Paid") {
        return res.json({ paid: true, order: publicOrder(order) });
      }
      if (!order.razorpayOrderId) {
        const result = await gateway().orders.all({ receipt: receiptFor(order), count: 10 });
        const matches = (result.items || []).filter(p => p.receipt === receiptFor(order));
        if (matches.length !== 1) {
          fail(409, "Gateway order creation needs review. Do not create a second checkout.");
        }
        remote = matches[0];
      }
    }

    if (remote) {
      checkGatewayOrder(order, remote);
      await Order.updateOne({
        _id: order._id,
        user: order.user,
        orderStatus: "Awaiting Payment",
        paymentStatus: "Pending",
        razorpayOrderId: { $exists: false }
      }, { $set: { razorpayOrderId: remote.id } }, { runValidators: true });
      order = await getOrder(req);
      if (order.razorpayOrderId !== remote.id) fail(409, "Gateway order binding conflict");
    }
  }

  if (order.paymentStatus !== "Paid") order = await checkExistingPayment(order);
  if (order.paymentStatus === "Paid") {
    return res.json({ paid: true, order: publicOrder(order) });
  }
  if (!order.razorpayOrderId) fail(409, "Gateway order unavailable");
  res.json({
    paid: false,
    order: publicOrder(order),
    keyId: process.env.RAZORPAY_KEY_ID,
    gatewayOrderId: order.razorpayOrderId,
    amount: amountFor(order),
    currency: "INR"
  });
}));

router.post("/:id/verify", handle(async (req, res) => {
  const order = await getOrder(req);
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (!order.razorpayOrderId || razorpay_order_id !== order.razorpayOrderId ||
      typeof razorpay_payment_id !== "string" || !/^pay_[a-zA-Z0-9]+$/.test(razorpay_payment_id) ||
      typeof razorpay_signature !== "string" || !/^[a-fA-F0-9]{64}$/.test(razorpay_signature)) {
    fail(400, "Invalid payment verification details");
  }
  // HMAC uses our stored order ID, not an untrusted order ID supplied by browser.
  const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${order.razorpayOrderId}|${razorpay_payment_id}`).digest();
  if (!crypto.timingSafeEqual(expected, Buffer.from(razorpay_signature, "hex"))) {
    fail(400, "Payment signature verification failed");
  }
  if (order.paymentStatus === "Paid" && order.razorpayPaymentId === razorpay_payment_id) {
    return res.json({ paid: true, order: publicOrder(order) });
  }
  if (order.orderStatus !== "Awaiting Payment") fail(409, "Order is not awaiting payment");
  const [remote, payment] = await Promise.all([
    gateway().orders.fetch(order.razorpayOrderId),
    gateway().payments.fetch(razorpay_payment_id)
  ]);
  if (payment.id !== razorpay_payment_id) fail(409, "Payment mismatch");
  const updated = await markPaid(order, remote, payment);
  res.json({ paid: true, message: "Payment verified successfully", order: publicOrder(updated) });
}));

// Authenticated provider lookup for a lost browser callback. Does not trust
// any client-provided payment ID or client-provided payment status.
router.post("/:id/reconcile", handle(async (req, res) => {
  const order = await getOrder(req);
  if (order.paymentStatus === "Paid") return res.json({ paid: true, order: publicOrder(order) });
  if (order.orderStatus !== "Awaiting Payment") fail(409, "Order is not awaiting payment");
  if (!order.razorpayOrderId) fail(409, "Gateway order not linked. Resume original checkout.");
  const updated = await checkExistingPayment(order);
  res.json({ paid: updated.paymentStatus === "Paid", order: publicOrder(updated) });
}));

module.exports = router;
