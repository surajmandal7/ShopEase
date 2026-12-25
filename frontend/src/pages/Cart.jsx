import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import "./Cart.css";

function Cart() {
    const [cart, setCart] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [loginRequired, setLoginRequired] = useState(false);
    const [updating, setUpdating] = useState(false);
    const [actionError, setActionError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function fetchCart() {
            try {
                const response = await fetch(
                    "http://localhost:5000/api/cart",
                    {
                        credentials: "include",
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
    async function modifyCart(url, method, body) {
        if (updating) return;

        setUpdating(true);
        setActionError("");

        try {
            const response = await fetch(url, {
                method: method,

                credentials: "include",

                headers: {
                    "Content-Type": "application/json"
                },

                body: body ? JSON.stringify(body) : undefined
            });

            const data = await response.json();

            if (response.status === 401) {
                setCart(null);
                setLoginRequired(true);
                return;
            }

            if (!response.ok) {
                throw new Error(data.message || "Cart update failed");
            }
            window.dispatchEvent(
  new Event("shopease:cart-changed")
);

            // Fetch updated cart from MongoDB

            const cartResponse = await fetch(
                "http://localhost:5000/api/cart",
                {
                    credentials: "include",
                    cache: "no-store"
                }
            );

            const updatedCart = await cartResponse.json();

            if (cartResponse.status === 401) {
                setCart(null);
                setLoginRequired(true);
                return;
            }

            if (!cartResponse.ok) {
                throw new Error(
                    "Cart was modified. Please refresh the page."
                );
            }

            setCart(updatedCart);

        } catch (error) {
            setActionError(error.message);

        } finally {
            setUpdating(false);
        }
    }
    function updateQuantity(itemId, quantity) {
        if (quantity < 1) return;

        modifyCart(
            "http://localhost:5000/api/cart/update",
            "PATCH",
            {
                itemId,
                quantity
            }
        );
    }

    function removeProduct(itemId) {
        modifyCart(
            `http://localhost:5000/api/cart/remove/${itemId}`,
            "DELETE"
        );
    }

    if (loading) {
        return <p className="cart-message">Loading cart...</p>;
    }

    if (loginRequired) {
        return (
            <div className="cart-empty">
                <h2>Please login to view your cart</h2>
                <Link to="/login">Login</Link>
            </div>
        );
    }

    if (error) {
        return <p className="cart-message">{error}</p>;
    }

    if (!cart || cart.items.length === 0) {
        return (
            <div className="cart-empty">
                <h1>Your cart is empty</h1>
                <p>Add your favourite products to get started.</p>
                <Link to="/">Continue Shopping</Link>
            </div>
        );
    }

    return (
        <div className="cart-page">
            <h1>Shopping Cart</h1>
            {actionError && (
                <p className="cart-action-error">
                    {actionError}
                </p>
            )}

            <div className="cart-layout">

                <div className="cart-items">
                    {cart.items.map((item) => (
                        <div className="cart-item" key={item._id}>

                            {item.product ? (
                                <>
                                    <img
                                        src={item.product.image}
                                        alt={item.product.name}
                                    />

                                    <div className="cart-item-info">
                                        <h3>{item.product.name}</h3>
                                        <p>{item.product.category}</p>
                                        <h4>₹{item.product.price}</h4>
                                        <div className="quantity-controls">

                                            <button
                                                onClick={() =>
                                                    updateQuantity(item._id, item.quantity - 1)
                                                }
                                                disabled={updating || item.quantity <= 1}
                                                aria-label={`Decrease ${item.product.name} quantity`}
                                            >
                                                −
                                            </button>

                                            <span>{item.quantity}</span>

                                            <button
                                                onClick={() =>
                                                    updateQuantity(item._id, item.quantity + 1)
                                                }
                                                disabled={
                                                    updating ||
                                                    item.quantity >= item.product.stock
                                                }
                                                aria-label={`Increase ${item.product.name} quantity`}
                                            >
                                                +
                                            </button>

                                        </div>
                                    </div>

                                    <h3>₹{item.subtotal}</h3>
                                </>
                            ) : (
                                <p>This product is no longer available.</p>
                            )}
                            <button
                                className="remove-btn"
                                onClick={() => removeProduct(item._id)}
                                disabled={updating}
                            >
                                Remove
                            </button>

                        </div>
                    ))}
                </div>

                <div className="cart-summary">
                    <h2>Order Summary</h2>

                    <div className="summary-row">
                        <span>Total Items</span>
                        <span>{cart.totalItems}</span>
                    </div>

                    <div className="summary-row">
                        <span>Subtotal</span>
                        <span>₹{cart.totalPrice}</span>
                    </div>

                    <hr />

                    <div className="summary-row cart-total">
                        <span>Total Amount</span>
                        <span>₹{cart.totalPrice}</span>
                    </div>
                    <Link to="/checkout" className="checkout-btn">
  Proceed to Checkout
</Link>

                    <Link to="/" className="continue-shopping">
                        Continue Shopping
                    </Link>

                </div>
            </div>
        </div>
    );
}

export default Cart;