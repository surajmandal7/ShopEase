const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema({

  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  items: [
    {
      product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true
      },

      name: {
        type: String,
        required: true
      },

      image: {
        type: String,
        required: true
      },

      price: {
        type: Number,
        required: true,
        min: 0,
        validate: Number.isSafeInteger
      },

      quantity: {
        type: Number,
        required: true,
        min: 1,
        validate: Number.isSafeInteger
      }
    }
  ],

  shippingAddress: {
    fullName: {
      type: String,
      required: true,
      trim: true
    },

    phone: {
      type: String,
      required: true,
      trim: true
    },

    address: {
      type: String,
      required: true,
      trim: true
    },

    city: {
      type: String,
      required: true,
      trim: true
    },

    state: {
      type: String,
      required: true,
      trim: true
    },

    pincode: {
      type: String,
      required: true,
      match: /^[1-9][0-9]{5}$/
    },

    country: {
      type: String,
      default: "India"
    }
  },

  totalPrice: {
    type: Number,
    required: true,
    min: 0,
    validate: Number.isSafeInteger
  },

  paymentMethod: {
    type: String,
    enum: ["COD", "RAZORPAY"],
    default: "COD"
  },

  paymentStatus: {
    type: String,
    enum: ["Pending", "Paid"],
    default: "Pending"
  },

  orderStatus: {
    type: String,
    enum: [
      "Awaiting Payment",
      "Placed",
      "Confirmed",
      "Processing",
      "Shipped",
      "Delivered",
      "Cancelled"
    ],
    default: "Placed"
  },

  razorpayOrderId: {
    type: String
  },

  razorpayPaymentId: {
    type: String
  },

  gatewayCreationStarted: {
    type: Boolean,
    default: false
  },

  paidAt: {
    type: Date
  },

  checkoutId: {
    type: String,
    required: true
  }

}, { timestamps: true });

orderSchema.path("items").validate(
  items => items.length > 0,
  "Order must contain at least one product"
);

orderSchema.index({ user: 1, checkoutId: 1 }, {
  unique: true
});

orderSchema.index({ user: 1, createdAt: -1 });

// A gateway order or payment can belong to only one ShopEase order.
orderSchema.index({ razorpayOrderId: 1 }, { unique: true, sparse: true });
orderSchema.index({ razorpayPaymentId: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("Order", orderSchema);
