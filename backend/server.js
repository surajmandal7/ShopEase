const path = require("path");
const Address = require("./models/Address");
const addressRoutes = require("./routes/addressRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const adminMiddleware = require("./middleware/adminMiddleware");
const Order = require("./models/Order");
const Cart = require("./models/Cart");
const cookieParser = require("cookie-parser");
const authMiddleware = require("./middleware/authMiddleware");
const jwt = require("jsonwebtoken");
const User = require("./models/User");
const bcrypt = require("bcryptjs");
const Product = require("./models/Product");
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();

const app = express();

const PORT = process.env.PORT || 5000;

const FRONTEND_ORIGIN =
  process.env.FRONTEND_ORIGIN ||
  process.env.RENDER_EXTERNAL_URL ||
  "http://localhost:5173";

app.use(cors({
  origin: FRONTEND_ORIGIN,
  credentials: true
}));

app.use(cookieParser());
app.use(express.json());
app.use((req, res, next) => {
  if (
    ["POST", "PUT", "PATCH", "DELETE"].includes(req.method) &&
    req.get("Origin") !== FRONTEND_ORIGIN
  ) {
    return res.status(403).json({
      message: "Request origin not allowed"
    });
  }

  next();
});

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/"
};

app.get("/api/health", (req, res) => {
  res.status(200).json({
    message: "ShopEase backend is running!"
  });
});
app.get("/api/products", async (req, res) => {
  try {
    const products = await Product.find();

    res.status(200).json(products);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch products"
    });
  }
});

app.get("/api/products/:id", async (req, res) => {
  try {
    const id = req.params.id;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid product ID"
      });
    }

    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({
        message: "Product not found"
      });
    }

    res.status(200).json(product);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch product"
    });
  }
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body || {};

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !name.trim() ||
      !email.trim()
    ) {
      return res.status(400).json({
        message: "All fields are required"
      });
    }

    if (
      password.length < 15 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        message: "Password must be at least 15 characters and at most 72 bytes"
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        message: "User already exists"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "customer"
    });

    res.status(201).json({
      message: "User registered successfully"
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "User already exists"
      });
    }

    res.status(500).json({
      message: "Registration failed"
    });
  }
});
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        message: "Invalid email or password"
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase()
    }).select("+password");

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password"
      });
    }

    const isMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!isMatch) {
      return res.status(401).json({
        message: "Invalid email or password"
      });
    }

    const token = jwt.sign(
      { userId: user._id.toString() },
      process.env.JWT_SECRET,
      { algorithm: "HS256", expiresIn: "1h" }
    );
    res.cookie("shopease_session", token, {
  ...cookieOptions,
  maxAge: 60 * 60 * 1000
});

    res.status(200).json({
      message: "Login successful",
      user: {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role === "admin" ? "admin" : "customer"
}
    });

  } catch (error) {
    res.status(500).json({
      message: "Login failed"
    });
  }
});

app.get("/api/auth/profile", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .select("name email role createdAt")

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    res.status(200).json(user);

  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch profile"
    });
  }
});
app.patch("/api/auth/profile", authMiddleware, async (req, res) => {
    try {
        const { name } = req.body || {};

        if (
            typeof name !== "string" ||
            name.trim().length < 2 ||
            name.trim().length > 80
        ) {
            return res.status(400).json({
                message: "Name must contain 2 to 80 characters"
            });
        }

        const user = await User.findByIdAndUpdate(
            req.userId,
            {
                $set: {
                    name: name.trim()
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        ).select("_id name email role createdAt");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.status(200).json({
            message: "Profile updated successfully",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role === "admin" ? "admin" : "customer",
                createdAt: user.createdAt
            }
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to update profile"
        });
    }
});

app.patch("/api/auth/change-password", authMiddleware, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body || {};

        // Validate input
        if (
            typeof currentPassword !== "string" ||
            typeof newPassword !== "string" ||
            !currentPassword ||
            !newPassword
        ) {
            return res.status(400).json({
                message: "All password fields are required"
            });
        }

        // Validate password length
        if (
            newPassword.length < 12 ||
            Buffer.byteLength(newPassword, "utf8") > 72 ||
            Buffer.byteLength(currentPassword, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "New password must contain at least 12 characters and not exceed 72 bytes"
            });
        }

        // Find authenticated user
        const user = await User.findById(req.userId)
            .select("+password");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        // Verify current password
        const isMatch = await bcrypt.compare(
            currentPassword,
            user.password
        );

        if (!isMatch) {
            return res.status(400).json({
                message: "Current password is incorrect"
            });
        }

        // Prevent reuse of current password
        const isSamePassword = await bcrypt.compare(
            newPassword,
            user.password
        );

        if (isSamePassword) {
            return res.status(400).json({
                message: "New password must be different from current password"
            });
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(
            newPassword,
            12
        );

        // Update password only if it has not changed
        // since the current password was verified
        const result = await User.updateOne(
            {
                _id: user._id,
                password: user.password
            },
            {
                $set: {
                    password: hashedPassword
                }
            },
            {
                runValidators: true
            }
        );

        if (result.modifiedCount !== 1) {
            return res.status(409).json({
                message: "Password was changed. Please try again."
            });
        }

        res.status(200).json({
            message: "Password changed successfully"
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to change password"
        });
    }
});

app.post("/api/auth/logout", (req, res) => {
  res.clearCookie("shopease_session", cookieOptions);

  res.status(200).json({
    message: "Logout successful"
  });
});
app.post("/api/cart/add", authMiddleware, async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body || {};

    // Validate product ID
    if (
      typeof productId !== "string" ||
      !/^[a-f0-9]{24}$/i.test(productId)
    ) {
      return res.status(400).json({
        message: "Invalid product ID"
      });
    }

    // Validate quantity
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        message: "Invalid quantity"
      });
    }

    // Find the product
    const product = await Product.findById(productId);

    if (!product) {
      return res.status(404).json({
        message: "Product not found"
      });
    }

    // Find the user's cart
    let cart = await Cart.findOne({
      user: req.userId
    });

    // Create a cart if it does not exist
    if (!cart) {
      cart = new Cart({
        user: req.userId,
        items: []
      });
    }

    // Check if the product is already in the cart
    const existingItem = cart.items.find(
      (item) => item.product.equals(product._id)
    );

    const newQuantity =
      (existingItem ? existingItem.quantity : 0) + quantity;

    // Check available stock
    if (
      !Number.isSafeInteger(newQuantity) ||
      newQuantity > product.stock
    ) {
      return res.status(400).json({
        message: "Not enough stock available"
      });
    }

    if (existingItem) {
      existingItem.quantity = newQuantity;
    } else {
      cart.items.push({
        product: product._id,
        quantity: quantity
      });
    }

    // Save the cart
    await cart.save();

    res.status(200).json({
      message: "Product added to cart successfully",
      cart: cart
    });

  } catch (error) {

    if (
      error.name === "VersionError" ||
      error.code === 11000
    ) {
      return res.status(409).json({
        message: "Cart was updated. Please try again"
      });
    }

    res.status(500).json({
      message: "Failed to add product to cart"
    });
  }
});
app.get("/api/cart", authMiddleware, async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const cart = await Cart.findOne({
      user: req.userId
    }).populate(
      "items.product",
      "name price image category stock"
    );

    if (!cart) {
      return res.status(200).json({
        items: [],
        totalItems: 0,
        totalPrice: 0
      });
    }

    const items = cart.items.map((item) => ({
      _id: item._id,
      product: item.product,
      quantity: item.quantity,
      subtotal: item.product
        ? item.product.price * item.quantity
        : null
    }));

    const totalItems = items.reduce(
      (total, item) => total + item.quantity,
      0
    );

    const totalPrice = items.reduce(
      (total, item) => total + (item.subtotal ?? 0),
      0
    );

    res.status(200).json({
  items,
  totalItems,
  totalPrice,
  cartVersion: cart.__v
});

  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch cart"
    });
  }
});
app.patch("/api/cart/update", authMiddleware, async (req, res) => {
  try {
    const { itemId, quantity } = req.body || {};

    if (
      typeof itemId !== "string" ||
      !/^[a-f0-9]{24}$/i.test(itemId)
    ) {
      return res.status(400).json({
        message: "Invalid cart item ID"
      });
    }

    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        message: "Invalid quantity"
      });
    }

    const cart = await Cart.findOne({
      user: req.userId
    });

    if (!cart) {
      return res.status(404).json({
        message: "Cart not found"
      });
    }

    const item = cart.items.id(itemId);

    if (!item) {
      return res.status(404).json({
        message: "Product not found in cart"
      });
    }

    const product = await Product.findById(item.product);

    if (!product) {
      return res.status(404).json({
        message: "Product no longer available"
      });
    }

    if (quantity > product.stock) {
      return res.status(400).json({
        message: "Not enough stock available"
      });
    }

    item.quantity = quantity;

    await cart.save();

    res.status(200).json({
      message: "Cart quantity updated successfully",
      cart
    });

  } catch (error) {
    if (error.name === "VersionError") {
      return res.status(409).json({
        message: "Cart was updated. Please try again"
      });
    }

    res.status(500).json({
      message: "Failed to update cart quantity"
    });
  }
});
app.delete("/api/cart/remove/:itemId", authMiddleware, async (req, res) => {
  try {
    const { itemId } = req.params;

    if (!/^[a-f0-9]{24}$/i.test(itemId)) {
      return res.status(400).json({
        message: "Invalid cart item ID"
      });
    }

    const cart = await Cart.findOne({
      user: req.userId
    });

    if (!cart) {
      return res.status(404).json({
        message: "Cart not found"
      });
    }

    const item = cart.items.id(itemId);

    if (!item) {
      return res.status(404).json({
        message: "Product not found in cart"
      });
    }

    cart.items.pull(itemId);

    await cart.save();

    res.status(200).json({
      message: "Product removed from cart successfully",
      cart
    });

  } catch (error) {
    if (error.name === "VersionError") {
      return res.status(409).json({
        message: "Cart was updated. Please try again"
      });
    }

    res.status(500).json({
      message: "Failed to remove product from cart"
    });
  }
});

app.post("/api/orders/place", authMiddleware, async (req, res) => {

  try {
    const {
      shippingAddress,
      checkoutId,
      cartVersion,
      expectedTotal,
      paymentMethod = "COD"
    } = req.body || {};

    if (!["COD", "RAZORPAY"].includes(paymentMethod)) {
      return res.status(400).json({ message: "Invalid payment method" });
    }

    // Leave disabled until the frontend payment and recovery flow is installed.
    if (paymentMethod === "RAZORPAY" && process.env.ENABLE_ONLINE_CHECKOUT !== "true") {
      return res.status(503).json({ message: "Online checkout is not enabled yet" });
    }

    // Validate checkout details

    if (
      typeof checkoutId !== "string" ||
      !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(checkoutId)
    ) {
      return res.status(400).json({
        message: "Invalid checkout ID"
      });
    }

    if (
      !Number.isSafeInteger(cartVersion) ||
      cartVersion < 0 ||
      !Number.isSafeInteger(expectedTotal) ||
      expectedTotal < 0
    ) {
      return res.status(400).json({
        message: "Invalid checkout details"
      });
    }

    // Validate shipping address

    const requiredFields = [
      "fullName",
      "phone",
      "address",
      "city",
      "state",
      "pincode"
    ];

    const address = {};

    for (const field of requiredFields) {
      const value = shippingAddress?.[field];

      if (
        typeof value !== "string" ||
        !value.trim() ||
        value.trim().length > 250
      ) {
        return res.status(400).json({
          message: `Invalid or missing ${field}`
        });
      }

      address[field] = value.trim();
    }

    if (!/^\d{10}$/.test(address.phone)) {
      return res.status(400).json({
        message: "Enter a valid 10-digit phone number"
      });
    }

    if (!/^[1-9][0-9]{5}$/.test(address.pincode)) {
      return res.status(400).json({
        message: "Enter a valid PIN code"
      });
    }

    address.country = "India";

    function checkoutError(message) {
      const error = new Error(message);
      error.checkoutStatus = 409;
      return error;
    }

    // Start database transaction

    const result = await mongoose.connection.transaction(
      async (session) => {

        // Prevent duplicate orders

        const existingOrder = await Order.findOne({
          user: req.userId,
          checkoutId
        }).session(session);

        if (existingOrder) {
          if (existingOrder.paymentMethod !== paymentMethod) {
            throw checkoutError("Checkout ID already used with another payment method");
          }
          return {
            order: existingOrder,
            alreadyPlaced: true
          };
        }

        // Fetch customer cart

        const cart = await Cart.findOne({
          user: req.userId
        }).session(session);

        if (!cart || cart.items.length === 0) {
          throw checkoutError("Your cart is empty");
        }

        if (cart.__v !== cartVersion) {
          throw checkoutError(
            "Your cart has changed. Please refresh checkout."
          );
        }

        const orderItems = [];
        let totalPrice = 0;

        // Validate products and reduce stock

        for (const item of cart.items) {

          const quantity = item.quantity;

          if (
            !Number.isSafeInteger(quantity) ||
            quantity < 1
          ) {
            throw checkoutError("Invalid product quantity");
          }

          const product = await Product.findOneAndUpdate(
            {
              _id: item.product,
              stock: { $gte: quantity }
            },
            {
              $inc: { stock: -quantity }
            },
            {
              session,
              new: false
            }
          );

          if (!product) {
            throw checkoutError(
              "A product is unavailable or has insufficient stock"
            );
          }

          if (
            !Number.isSafeInteger(product.price) ||
            product.price < 0
          ) {
            throw checkoutError("Invalid product price");
          }

          orderItems.push({
            product: product._id,
            name: product.name,
            image: product.image,
            price: product.price,
            quantity: quantity
          });

          totalPrice += product.price * quantity;
        }

        if (
          !Number.isSafeInteger(totalPrice) ||
          totalPrice !== expectedTotal
        ) {
          throw checkoutError(
            "Product prices have changed. Please refresh checkout."
          );
        }

        // Create the order

        const order = new Order({
          user: req.userId,
          items: orderItems,
          shippingAddress: address,
          totalPrice,
          paymentMethod,
          paymentStatus: "Pending",
          orderStatus: paymentMethod === "RAZORPAY" ? "Awaiting Payment" : "Placed",
          checkoutId
        });

        await order.save({ session });

        // Clear the shopping cart

        cart.items = [];

        await cart.save({ session });

        return {
          order,
          alreadyPlaced: false
        };
      }
    );

    // Send response after successful transaction

    res.set("Cache-Control", "no-store");

    res.status(result.alreadyPlaced ? 200 : 201).json({
      message: result.order.orderStatus === "Awaiting Payment"
        ? "Stock reserved. Complete online payment."
        : result.alreadyPlaced
          ? "Order already placed"
          : "Order placed successfully",
      order: result.order
    });

  } catch (error) {

    if (error.checkoutStatus) {
      return res.status(error.checkoutStatus).json({
        message: error.message
      });
    }

    if (
      error.name === "VersionError" ||
      error.code === 11000
    ) {
      return res.status(409).json({
        message: "Checkout conflict. Retry with the same checkout ID."
      });
    }

    console.error("Order placement failed:", error.name);

    res.status(500).json({
      message: "Failed to confirm order. Retry with the same checkout ID."
    });
  }

});

app.use("/api/payments", authMiddleware, paymentRoutes);

app.get("/api/orders/my", authMiddleware, async (req, res) => {

  try {
    res.set("Cache-Control", "no-store");

    const orders = await Order.find({
      user: req.userId
    })
      .select(
        "items shippingAddress totalPrice paymentMethod paymentStatus orderStatus razorpayOrderId razorpayPaymentId paidAt createdAt updatedAt"
      )
      .sort({ createdAt: -1, _id: -1 })
      .limit(50);

    res.status(200).json({
      orders
    });

  } catch (error) {

    res.status(500).json({
      message: "Failed to fetch orders"
    });

  }

});

app.get("/api/orders/:id", authMiddleware, async (req, res) => {

  try {
    const { id } = req.params;

    if (!/^[a-f0-9]{24}$/i.test(id)) {
      return res.status(400).json({
        message: "Invalid order ID"
      });
    }

    res.set("Cache-Control", "no-store");

    const order = await Order.findOne({
      _id: id,
      user: req.userId
    }).select(
      "items shippingAddress totalPrice paymentMethod paymentStatus orderStatus razorpayOrderId razorpayPaymentId paidAt createdAt updatedAt"
    );

    if (!order) {
      return res.status(404).json({
        message: "Order not found"
      });
    }

    res.status(200).json({
      order
    });

  } catch (error) {

    res.status(500).json({
      message: "Failed to fetch order details"
    });

  }

});
app.patch("/api/orders/:id/cancel", authMiddleware, async (req, res) => {

    try {

        const { id } = req.params;

        // Validate order ID

        if (!/^[a-f0-9]{24}$/i.test(id)) {
            return res.status(400).json({
                message: "Invalid order ID"
            });
        }


        // Allowed statuses for cancellation

        const cancellableStatuses = [
            "Placed",
            "Confirmed"
        ];


        // Helper function for transaction errors

        function cancellationError(message, status = 409) {

            const error = new Error(message);

            error.cancellationStatus = status;

            return error;

        }


        // Start MongoDB transaction

        const result = await mongoose.connection.transaction(
            async (session) => {


                // Find customer's order

                const order = await Order.findOne({
                    _id: id,
                    user: req.userId
                }).session(session);


                if (!order) {

                    throw cancellationError(
                        "Order not found",
                        404
                    );

                }


                // Prevent duplicate cancellation

                if (order.orderStatus === "Cancelled") {

                    return {
                        order,
                        alreadyCancelled: true
                    };

                }


                // Check cancellation eligibility

                if (
                    !cancellableStatuses.includes(
                        order.orderStatus
                    )
                ) {

                    throw cancellationError(
                        "This order can no longer be cancelled"
                    );

                }


                // Only allow unpaid COD cancellation

                if (
                    order.paymentMethod !== "COD" ||
                    order.paymentStatus !== "Pending"
                ) {

                    throw cancellationError(
                        "This order requires manual cancellation"
                    );

                }


                // Validate order items

                if (!order.items.length) {

                    throw cancellationError(
                        "Order contains no products"
                    );

                }


                // Mark order as cancelled

                const updatedOrder = await Order.findOneAndUpdate(

                    {
                        _id: id,
                        user: req.userId,
                        orderStatus: order.orderStatus,
                        paymentMethod: "COD",
                        paymentStatus: "Pending"
                    },

                    {
                        $set: {
                            orderStatus: "Cancelled"
                        }
                    },

                    {
                        session,
                        returnDocument: "after",
                        runValidators: true
                    }

                );


                if (!updatedOrder) {

                    throw cancellationError(
                        "Order status changed. Please refresh."
                    );

                }


                // Restore product stock

                for (const item of order.items) {

                    if (
                        !Number.isSafeInteger(item.quantity) ||
                        item.quantity < 1
                    ) {

                        throw cancellationError(
                            "Invalid order product quantity"
                        );

                    }


                    const stockResult = await Product.updateOne(

                        {
                            _id: item.product,
                            stock: {
                                $gte: 0,
                                $lte: Number.MAX_SAFE_INTEGER -
                                    item.quantity
                            }
                        },

                        {
                            $inc: {
                                stock: item.quantity
                            }
                        },

                        {
                            session
                        }

                    );


                    if (stockResult.modifiedCount !== 1) {

                        throw cancellationError(
                            "Unable to restore product stock"
                        );

                    }

                }


                return {

                    order: updatedOrder,

                    alreadyCancelled: false

                };

            }
        );


        // Return response after transaction succeeds

        res.set("Cache-Control", "no-store");


        res.status(200).json({

            message: result.alreadyCancelled

                ? "Order already cancelled"

                : "Order cancelled successfully",

            order: {
                _id: result.order._id,
                orderStatus: result.order.orderStatus,
                paymentStatus: result.order.paymentStatus,
                updatedAt: result.order.updatedAt
            }

        });

    } catch (error) {


        if (error.cancellationStatus) {

            return res.status(error.cancellationStatus).json({

                message: error.message

            });

        }


        if (error.name === "VersionError") {

            return res.status(409).json({

                message: "Cancellation conflict. Please retry."

            });

        }


        console.error(
            "Order cancellation failed:",
            error.name
        );


        res.status(500).json({

            message: "Failed to confirm cancellation. Please retry."

        });

    }

});

app.use("/api/admin", authMiddleware, adminMiddleware);

app.get("/api/admin/check", (req, res) => {
    res.set("Cache-Control", "no-store");

    res.status(200).json({
        message: "Admin access granted"
    });
});

app.get("/api/admin/dashboard", async (req, res) => {
    try {
        const [totalUsers, totalProducts, orderStats] =
            await Promise.all([
                User.countDocuments(),
                Product.countDocuments(),

                Order.aggregate([
                    {
                        $group: {
                            _id: null,

                            totalOrders: {
                                $sum: 1
                            },

                            totalOrderValue: {
                                $sum: {
                                    $cond: [
                                        {
                                            $not: [{
                                                $in: ["$orderStatus", ["Cancelled", "Awaiting Payment"]]
                                            }]
                                        },
                                        "$totalPrice",
                                        0
                                    ]
                                }
                            },

                            totalRevenue: {
                                $sum: {
                                    $cond: [
                                        {
                                            $and: [
                                                {
                                                    $eq: [
                                                        "$paymentStatus",
                                                        "Paid"
                                                    ]
                                                },
                                                {
                                                    $ne: [
                                                        "$orderStatus",
                                                        "Cancelled"
                                                    ]
                                                }
                                            ]
                                        },
                                        "$totalPrice",
                                        0
                                    ]
                                }
                            }
                        }
                    }
                ])
            ]);

        const stats = orderStats[0] || {
            totalOrders: 0,
            totalOrderValue: 0,
            totalRevenue: 0
        };

        res.set("Cache-Control", "no-store");

        res.status(200).json({
            totalUsers,
            totalProducts,
            totalOrders: stats.totalOrders,
            totalOrderValue: stats.totalOrderValue,
            totalRevenue: stats.totalRevenue
        });

    } catch (error) {
        console.error("Dashboard statistics failed:", error.name);

        res.status(500).json({
            message: "Failed to fetch dashboard statistics"
        });
    }
});

app.get("/api/admin/products", async (req, res) => {
    try {
        const products = await Product.find()
            .sort({ createdAt: -1, _id: -1 });

        res.set("Cache-Control", "no-store");

        res.status(200).json({
            totalProducts: products.length,
            products
        });

    } catch (error) {
        console.error("Admin products error:", error.name);

        res.status(500).json({
            message: "Failed to fetch products"
        });
    }
});

app.post("/api/admin/products", async (req, res) => {
    try {
        const {
            name,
            description,
            price,
            category,
            image,
            stock
        } = req.body || {};

        // Validate text fields
        if (
            typeof name !== "string" ||
            !name.trim() ||
            typeof description !== "string" ||
            !description.trim() ||
            typeof category !== "string" ||
            !category.trim() ||
            typeof image !== "string" ||
            !image.trim()
        ) {
            return res.status(400).json({
                message: "All product fields are required"
            });
        }

        // Validate price
        if (!Number.isSafeInteger(price) || price <= 0) {
            return res.status(400).json({
                message: "Price must be a positive whole number"
            });
        }

        // Validate stock
        if (!Number.isSafeInteger(stock) || stock < 0) {
            return res.status(400).json({
                message: "Stock must be a non-negative integer"
            });
        }

        // Validate local product image path
        const imagePattern =
            /^\/images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i;

        if (!imagePattern.test(image.trim())) {
            return res.status(400).json({
                message: "Invalid product image path"
            });
        }

        // Create product in MongoDB
        const product = await Product.create({
            name: name.trim(),
            description: description.trim(),
            price,
            category: category.trim(),
            image: image.trim(),
            stock
        });

        res.status(201).json({
            message: "Product added successfully",
            product
        });

    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: "Invalid product data"
            });
        }

        console.error("Add product error:", error.name);

        res.status(500).json({
            message: "Failed to add product"
        });
    }
});

app.patch("/api/admin/products/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid product ID"
            });
        }

        const allowedFields = [
            "name",
            "description",
            "price",
            "category",
            "image",
            "stock"
        ];

        const updates = {};

        for (const [field, value] of Object.entries(req.body || {})) {

            if (!allowedFields.includes(field)) {
                return res.status(400).json({
                    message: "Invalid update field"
                });
            }

            updates[field] = value;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: "No fields provided for update"
            });
        }

        // Validate text fields
        for (const field of ["name", "description", "category", "image"]) {
            if (field in updates) {
                if (
                    typeof updates[field] !== "string" ||
                    !updates[field].trim()
                ) {
                    return res.status(400).json({
                        message: `Invalid ${field}`
                    });
                }

                updates[field] = updates[field].trim();
            }
        }

        // Validate price
        if (
            "price" in updates &&
            (!Number.isSafeInteger(updates.price) || updates.price <= 0)
        ) {
            return res.status(400).json({
                message: "Price must be a positive whole number"
            });
        }

        // Validate stock
        if (
            "stock" in updates &&
            (!Number.isSafeInteger(updates.stock) || updates.stock < 0)
        ) {
            return res.status(400).json({
                message: "Invalid stock quantity"
            });
        }

        // Validate image path
        if (
            "image" in updates &&
            !/^\/images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(updates.image)
        ) {
            return res.status(400).json({
                message: "Invalid product image path"
            });
        }

        const product = await Product.findByIdAndUpdate(
            id,
            { $set: updates },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!product) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        res.status(200).json({
            message: "Product updated successfully",
            product
        });

    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: "Invalid product data"
            });
        }

        console.error("Update product error:", error.name);

        res.status(500).json({
            message: "Failed to update product"
        });
    }
});

app.delete("/api/admin/products/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid product ID"
            });
        }

        const product = await Product.findById(id);

        if (!product) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        // Check if product exists in a customer cart
        const cartExists = await Cart.exists({
            "items.product": id
        });

        // Check if product exists in an order
        const orderExists = await Order.exists({
            $or: [
                { "items.product": id },
                { "items.productId": id }
            ]
        });

        if (cartExists || orderExists) {
            return res.status(409).json({
                message: "Cannot delete a product associated with a cart or order"
            });
        }

        const deletedProduct = await Product.findByIdAndDelete(id);

        if (!deletedProduct) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        res.status(200).json({
            message: "Product deleted successfully"
        });

    } catch (error) {
        console.error("Delete product error:", error.name);

        res.status(500).json({
            message: "Failed to delete product"
        });
    }
});

app.get("/api/admin/orders", async (req, res) => {
    try {
        const orders = await Order.find()
            .select(
                "user items totalPrice paymentMethod paymentStatus orderStatus razorpayOrderId razorpayPaymentId paidAt createdAt updatedAt"
            )
            .populate("user", "name email")
            .sort({ createdAt: -1 })
            .limit(100);

        const totalOrders = await Order.countDocuments();

        res.set("Cache-Control", "no-store");

        res.status(200).json({
            totalOrders,
            orders
        });

    } catch (error) {
        console.error("Admin orders error:", error.name);

        res.status(500).json({
            message: "Failed to fetch orders"
        });
    }
});

app.patch("/api/admin/orders/:id/status", async (req, res) => {
    try {
        const { id } = req.params;
        const { orderStatus } = req.body || {};

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid order ID"
            });
        }

        const statuses = [
            "Placed",
            "Confirmed",
            "Processing",
            "Shipped",
            "Delivered"
        ];

        if (!statuses.includes(orderStatus)) {
            return res.status(400).json({
                message: "Invalid order status"
            });
        }

        const order = await Order.findById(id);

        if (!order) {
            return res.status(404).json({
                message: "Order not found"
            });
        }

        if (order.paymentMethod === "RAZORPAY" && order.paymentStatus !== "Paid") {
            return res.status(409).json({ message: "Online payment must be verified first" });
        }

        const currentIndex = statuses.indexOf(order.orderStatus);
        const newIndex = statuses.indexOf(orderStatus);

        // Prevent skipping or reversing order statuses
        if (currentIndex === -1 || newIndex !== currentIndex + 1) {
            return res.status(409).json({
                message: "Invalid order status transition"
            });
        }

        const updatedOrder = await Order.findOneAndUpdate(
            {
                _id: id,
                orderStatus: order.orderStatus,
                ...(order.paymentMethod === "RAZORPAY" ? { paymentStatus: "Paid" } : {})
            },
            {
                $set: { orderStatus }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!updatedOrder) {
            return res.status(409).json({
                message: "Order status changed. Please refresh and try again"
            });
        }

        res.status(200).json({
            message: "Order status updated successfully",
            order: {
                _id: updatedOrder._id,
                orderStatus: updatedOrder.orderStatus,
                paymentStatus: updatedOrder.paymentStatus,
                updatedAt: updatedOrder.updatedAt
            }
        });

    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: "Invalid order data"
            });
        }

        console.error("Update order error:", error.name);

        res.status(500).json({
            message: "Failed to update order status"
        });
    }
});

app.patch("/api/admin/orders/:id/payment", async (req, res) => {
    try {
        const { id } = req.params;
        const { paymentStatus } = req.body || {};

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid order ID"
            });
        }

        if (paymentStatus !== "Paid") {
            return res.status(400).json({
                message: "Invalid payment status"
            });
        }

        // Only delivered COD orders with pending payments
        // can be marked as paid
        const updatedOrder = await Order.findOneAndUpdate(
            {
                _id: id,
                paymentMethod: "COD",
                orderStatus: "Delivered",
                paymentStatus: "Pending"
            },
            {
                $set: {
                    paymentStatus: "Paid"
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        ).select("paymentStatus orderStatus paymentMethod updatedAt");

        if (updatedOrder) {
            return res.status(200).json({
                message: "Payment marked as paid successfully",
                order: updatedOrder
            });
        }

        const order = await Order.findById(id)
            .select("paymentStatus orderStatus paymentMethod updatedAt");

        if (!order) {
            return res.status(404).json({
                message: "Order not found"
            });
        }

        // Prevent duplicate payment confirmation
        if (
            order.paymentMethod === "COD" &&
            order.orderStatus === "Delivered" &&
            order.paymentStatus === "Paid"
        ) {
            return res.status(200).json({
                message: "Payment already marked as paid",
                order
            });
        }

        return res.status(409).json({
            message: "Only delivered COD orders with pending payments can be confirmed"
        });

    } catch (error) {

        console.error("Payment update error:", error.name);

        res.status(500).json({
            message: "Failed to update payment status"
        });
    }
});

app.get("/api/admin/orders/:id", async (req, res) => {
    try {

        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid order ID"
            });
        }

        const order = await Order.findById(id)
            .select(
                "user items shippingAddress totalPrice paymentMethod paymentStatus orderStatus razorpayOrderId razorpayPaymentId paidAt createdAt updatedAt"
            )
            .populate("user", "name email");

        if (!order) {
            return res.status(404).json({
                message: "Order not found"
            });
        }

        res.set("Cache-Control", "no-store");

        res.status(200).json({
            order
        });

    } catch (error) {

        console.error("Admin order details error:", error.name);

        res.status(500).json({
            message: "Failed to fetch order details"
        });
    }
});

app.get("/api/admin/users", async (req, res) => {
  try {
    const [users, totalUsers] = await Promise.all([
      User.find()
        .select("_id name email role createdAt")
        .sort({ createdAt: -1, _id: -1 })
        .limit(100)
        .lean(),

      User.countDocuments()
    ]);

    res.status(200).json({
      totalUsers,
      users: users.map((user) => ({
        ...user,
        role: user.role === "admin" ? "admin" : "customer"
      }))
    });

  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch users"
    });
  }
});

app.use("/api/addresses", authMiddleware, addressRoutes);

// Handle unknown API routes
app.use("/api", (req, res) => {
  res.status(404).json({
    message: "API route not found"
  });
});

// Serve React frontend in production
if (process.env.NODE_ENV === "production") {

  const frontendPath = path.join(
    __dirname,
    "../frontend/dist"
  );

  app.use(express.static(frontendPath));

  app.use((req, res, next) => {

    if (req.method !== "GET" ||
        !req.accepts("html")) {
      return next();
    }

    res.sendFile(
      path.join(frontendPath, "index.html")
    );

  });
}

mongoose.connect(process.env.MONGO_URI)
  .then(async () => {
    await Cart.init();
    await Order.init();
    await Address.init();
    console.log("MongoDB connected successfully!");

    app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
  });
