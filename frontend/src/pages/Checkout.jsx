import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./Checkout.css";
import "../Components/OnlinePayment.css";
import { loadRazorpayCheckout, payOnlineOrder } from "../utils/razorpayCheckout";

function Checkout() {

  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loginRequired, setLoginRequired] = useState(false);

  const [placingOrder, setPlacingOrder] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const submitLock = useRef(false);
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState(null);
  const [needsReview, setNeedsReview] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState([]);
const [selectedAddressId, setSelectedAddressId] = useState("new");
const [loadingAddresses, setLoadingAddresses] = useState(true);
const [addressError, setAddressError] = useState("");
const [addressMessage, setAddressMessage] = useState("");
const [savingAddress, setSavingAddress] = useState(false);
const [addressLabel, setAddressLabel] = useState("Home");

  const [address, setAddress] = useState({
    fullName: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    pincode: ""
  });
  function getShippingAddress(savedAddress) {

    return {
        fullName: savedAddress.fullName || "",
        phone: savedAddress.phone || "",
        address: savedAddress.address || "",
        city: savedAddress.city || "",
        state: savedAddress.state || "",
        pincode: savedAddress.pincode || ""
    };

}

  // Fetch customer's cart

  useEffect(() => {
    const controller = new AbortController();

    async function fetchCart() {
      try {
        const response = await fetch(
          "http://localhost:5000/api/cart",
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
          throw new Error(data.message || "Failed to fetch cart");
        }

        setCart(data);

      } catch (error) {
        if (error.name !== "AbortError") {
          setError(error.message);
        }

      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchCart();

    return () => controller.abort();
  }, []);
  // Fetch saved delivery addresses

useEffect(() => {

    const controller = new AbortController();

    async function fetchSavedAddresses() {

        try {

            const response = await fetch(
                "http://localhost:5000/api/addresses",
                {
                    credentials: "include",
                    cache: "no-store",
                    signal: controller.signal
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to fetch addresses"
                );
            }

            if (controller.signal.aborted) return;

            setSavedAddresses(data.addresses);

            const defaultAddress =
                data.addresses.find(
                    (address) => address.isDefault
                );

            if (defaultAddress) {

                setSelectedAddressId(defaultAddress._id);

                setAddress(
                    getShippingAddress(defaultAddress)
                );

            }

        } catch (error) {

            if (!controller.signal.aborted) {
                setAddressError(
                    "Unable to load saved addresses. You can enter an address manually."
                );
            }

        } finally {

            if (!controller.signal.aborted) {
                setLoadingAddresses(false);
            }

        }

    }

    fetchSavedAddresses();

    return () => controller.abort();

}, []);

function handleAddressSelect(e) {

    const id = e.target.value;

    setSelectedAddressId(id);
    setAddressMessage("");

    if (id === "new") {

        setAddress({
            fullName: "",
            phone: "",
            address: "",
            city: "",
            state: "",
            pincode: ""
        });

        return;
    }

    const selected = savedAddresses.find(
        (address) => address._id === id
    );

    if (selected) {
        setAddress(getShippingAddress(selected));
    }

}

  // Handle shipping address input

  function handleChange(e) {

    const { name, value } = e.target;

    setSelectedAddressId("new");
    setAddressMessage("");

    setAddress((previous) => ({
        ...previous,
        [name]: value
    }));

}

async function handleSaveAddress(e) {

    if (
        savingAddress ||
        placingOrder ||
        attempt ||
        loadingAddresses
    ) return;

    if (!e.currentTarget.form.reportValidity()) {
        return;
    }

    setSavingAddress(true);
    setAddressError("");
    setAddressMessage("");

    try {

        const response = await fetch(
            "http://localhost:5000/api/addresses",
            {
                method: "POST",

                credentials: "include",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    ...address,
                    label: addressLabel,
                    isDefault: savedAddresses.length === 0
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Failed to save address"
            );
        }

        setSavedAddresses(data.addresses);

        const newAddress =
            data.addresses[data.addresses.length - 1];

        setSelectedAddressId(newAddress._id);

        setAddress(getShippingAddress(newAddress));

        setAddressMessage("Address saved successfully");

    } catch (error) {

        setAddressError(error.message);

    } finally {

        setSavingAddress(false);

    }

}

  // Place order

  async function handlePlaceOrder(e) {
    e.preventDefault();

    if (
    submitLock.current ||
    placingOrder ||
    needsReview ||
    loadingAddresses ||
    savingAddress ||
    !cart
) return;

    if (!Number.isSafeInteger(cart.cartVersion)) {
      setError("Invalid cart version. Please refresh.");
      return;
    }

    if (paymentMethod === "RAZORPAY" && cart.totalPrice <= 0) {
      setError("Choose Cash on Delivery for a zero-value order.");
      return;
    }

    submitLock.current = true;
    setPlacingOrder(true);
    setError("");

    // Reuse the same checkout details when retrying

    const payload = attempt || {
      checkoutId: crypto.randomUUID(),
      cartVersion: cart.cartVersion,
      expectedTotal: cart.totalPrice,
      shippingAddress: address,
      paymentMethod
    };

    try {
      // Load the SDK before reserving stock to avoid unnecessary pending orders.
      if (payload.paymentMethod === "RAZORPAY") await loadRazorpayCheckout();
      setAttempt(payload);
      const response = await fetch(
        "http://localhost:5000/api/orders/place",
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json"
          },

          credentials: "include",

          body: JSON.stringify(payload)
        }
      );

      const data = await response.json();

      if (!response.ok) {

        if (response.status === 400) {
          setAttempt(null);
        }

        if (
          response.status === 409 &&
          !data.message?.startsWith("Checkout conflict")
        ) {
          setAttempt(null);
          setNeedsReview(true);
        }

        throw new Error(
          data.message || "Failed to confirm order"
        );
      }

      const order = data.order;
      if (!order?._id) throw new Error("Order response missing. Check My Orders before retrying.");

      window.dispatchEvent(new Event("shopease:cart-changed"));

      if (payload.paymentMethod === "RAZORPAY") {
        // Once stock is reserved, never submit a new checkout to retry payment.
        let outcome;
        try {
          outcome = order.paymentStatus === "Paid"
            ? { paid: true }
            : await payOnlineOrder(order);
        } catch (paymentError) {
          outcome = { paid: false, message: paymentError.message };
        }
        navigate(`/orders/${order._id}`, {
          replace: true,
          state: {
            justPlaced: outcome.paid,
            paymentNotice: outcome.paid
              ? "Payment verified successfully."
              : outcome.message || "Payment not confirmed. Resume this order."
          }
        });
        return;
      }

      navigate(`/orders/${order._id}`, {
        replace: true,
        state: { justPlaced: true }
      });

    } catch (error) {
      setError(error.message);

    } finally {
      submitLock.current = false;
      setPlacingOrder(false);
    }
  }

  // Loading state

  if (loading) {
    return <p className="checkout-message">Loading checkout...</p>;
  }

  // Login required

  if (loginRequired) {
    return (
      <div className="checkout-message">
        <h2>Please login to continue</h2>
        <Link to="/login">Login</Link>
      </div>
    );
  }

  // Order confirmation

  

  // Failed to load cart

  if (!cart) {
    return <p className="checkout-message">{error}</p>;
  }

  // Empty cart

  if (cart.items.length === 0) {
    return (
      <div className="checkout-message">
        <h2>Your cart is empty</h2>
        <p>If you started an online payment, open My Orders to resume it.</p>
        <Link to="/orders">My Orders</Link>
        {" · "}
        <Link to="/">Continue Shopping</Link>
      </div>
    );
  }

  const unavailable = cart.items.some(
    (item) =>
      !item.product ||
      item.quantity > item.product.stock
  );

  return (
    <div className="checkout-page">

      <h1>Checkout</h1>

      <form
        className="checkout-layout"
        onSubmit={handlePlaceOrder}
      >

        <div className="checkout-left">

          <section className="checkout-card">

            <h2>Shipping Address</h2>

            <fieldset
    disabled={
        placingOrder ||
        Boolean(attempt) ||
        loadingAddresses ||
        savingAddress
    }
>

    <div className="checkout-saved-addresses">

    <label htmlFor="saved-address">

        Select Delivery Address

    </label>

    <select
        id="saved-address"
        value={selectedAddressId}
        onChange={handleAddressSelect}
    >

        <option value="new">
            Enter New Address
        </option>

        {savedAddresses.map((address) => (

            <option
                key={address._id}
                value={address._id}
            >

                {address.label}
                {address.isDefault ? " (Default)" : ""}
                {" - "}
                {address.city}
                {" - "}
                {address.pincode}

            </option>

        ))}

    </select>

    {loadingAddresses && (
        <p>Loading saved addresses...</p>
    )}

</div>

{addressError && (
    <p className="checkout-error" role="alert">
        {addressError}
    </p>
)}

              <label htmlFor="fullName">Full Name</label>
              <input
                id="fullName"
                type="text"
                name="fullName"
                value={address.fullName}
                onChange={handleChange}
                placeholder="Enter full name"
                maxLength={250}
                required
              />

              <label htmlFor="phone">Phone Number</label>
              <input
                id="phone"
                type="tel"
                name="phone"
                value={address.phone}
                onChange={handleChange}
                placeholder="Enter 10-digit mobile number"
                pattern="[0-9]{10}"
                maxLength={10}
                required
              />

              <label htmlFor="address">Street Address</label>
              <textarea
                id="address"
                name="address"
                value={address.address}
                onChange={handleChange}
                placeholder="House number, street and area"
                maxLength={250}
                required
              />

              <div className="checkout-fields">

                <div>
                  <label htmlFor="city">City</label>
                  <input
                    id="city"
                    type="text"
                    name="city"
                    value={address.city}
                    onChange={handleChange}
                    maxLength={250}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="state">State</label>
                  <input
                    id="state"
                    type="text"
                    name="state"
                    value={address.state}
                    onChange={handleChange}
                    maxLength={250}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="pincode">PIN Code</label>
                  <input
                    id="pincode"
                    type="text"
                    inputMode="numeric"
                    name="pincode"
                    value={address.pincode}
                    onChange={handleChange}
                    pattern="[1-9][0-9]{5}"
                    maxLength={6}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="country">Country</label>
                  <input
                    id="country"
                    value="India"
                    readOnly
                  />
                </div>

              </div>
              {selectedAddressId === "new" && (

    <div className="checkout-save-address">

        <label htmlFor="checkout-address-label">

            Save Address As

        </label>

        <select
            id="checkout-address-label"
            value={addressLabel}
            onChange={(e) =>
                setAddressLabel(e.target.value)
            }
        >

            <option value="Home">Home</option>

            <option value="Work">Work</option>

            <option value="Other">Other</option>

        </select>

        <button
            type="button"
            className="checkout-save-address-btn"
            onClick={handleSaveAddress}
            disabled={
                savingAddress ||
                savedAddresses.length >= 10
            }
        >

            {savingAddress
                ? "Saving Address..."
                : "Save Address for Future Orders"}

        </button>

    </div>

)}

{addressMessage && (
    <p className="checkout-address-success" role="status">

        {addressMessage}

    </p>
)}

            </fieldset>

          </section>

          <section className="checkout-card">

            <h2>Payment Method</h2>

            <fieldset className="shopease-payment-options"
              disabled={placingOrder || Boolean(attempt)}>
              <legend className="shopease-sr-only">Select payment method</legend>
              <label className={`shopease-payment-option ${paymentMethod === "COD" ? "selected" : ""}`}>
                <input type="radio" name="paymentMethod" value="COD"
                  checked={paymentMethod === "COD"}
                  onChange={() => setPaymentMethod("COD")} />
                <span>
                  <strong>Cash on Delivery</strong>
                  <small>Pay when your order arrives</small>
                </span>
              </label>
              <label className={`shopease-payment-option ${paymentMethod === "RAZORPAY" ? "selected" : ""}`}>
                <input type="radio" name="paymentMethod" value="RAZORPAY"
                  checked={paymentMethod === "RAZORPAY"}
                  onChange={() => setPaymentMethod("RAZORPAY")} />
                <span>
                  <strong>Online Payment</strong>
                  <small>UPI, cards and net banking via Razorpay</small>
                  <span className="shopease-test-label">Test mode — no real money</span>
                </span>
              </label>
            </fieldset>

          </section>

        </div>

        <section className="checkout-card order-summary">

          <h2>Order Summary</h2>

          {cart.items.map((item) => (
            <div className="checkout-item" key={item._id}>

              {item.product ? (
                <>
                  <img
                    src={item.product.image}
                    alt={item.product.name}
                  />

                  <div className="checkout-item-info">
                    <h4>{item.product.name}</h4>
                    <p>Qty: {item.quantity}</p>
                  </div>

                  <strong>₹{item.subtotal}</strong>
                </>
              ) : (
                <p>Product no longer available</p>
              )}

            </div>
          ))}

          <hr />

          <div className="checkout-summary-row">
            <span>Total Items</span>
            <span>{cart.totalItems}</span>
          </div>

          <div className="checkout-summary-row">
            <span>Subtotal</span>
            <span>₹{cart.totalPrice}</span>
          </div>

          <div className="checkout-summary-row">
            <span>Delivery</span>
            <span className="free-delivery">FREE</span>
          </div>

          <hr />

          <div className="checkout-summary-row checkout-total">
            <span>Total Amount</span>
            <span>
              ₹{cart.totalPrice.toLocaleString("en-IN")}
            </span>
          </div>

          {error && (
            <p className="checkout-error" role="alert">
              {error}
            </p>
          )}

          {unavailable && (
            <p className="checkout-error">
              Please review unavailable products in your cart.
            </p>
          )}

          <button
            type="submit"
            className="place-order-btn"
            disabled={
    placingOrder ||
    unavailable ||
    needsReview ||
    loadingAddresses ||
    savingAddress
}
          >
            {placingOrder
              ? (paymentMethod === "RAZORPAY" ? "Processing payment..." : "Placing Order...")
              : attempt
                ? "Retry Checkout"
                : paymentMethod === "RAZORPAY"
                  ? `Pay ₹${cart.totalPrice.toLocaleString("en-IN")}`
                  : "Place Order"}
          </button>

          {error && paymentMethod === "RAZORPAY" && (
            <p className="shopease-payment-note">
              If you already started a payment, <Link to="/orders">check My Orders</Link> before starting another checkout.
            </p>
          )}
          <Link to="/cart" className="back-to-cart">
            Back to Cart
          </Link>

        </section>

      </form>

    </div>
  );
}

export default Checkout;
