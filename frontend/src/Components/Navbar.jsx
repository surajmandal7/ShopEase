import { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import "./Navbar.css";

function Navbar({ user, onLogout }) {
    const navigate = useNavigate();
    const location = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);
    const menuToggleRef = useRef(null);

    function closeMenu() {
        setMenuOpen(false);
    }

    function goTo(path) {
        closeMenu();
        navigate(path);
    }

    function handleMenuKeyDown(event) {
        if (event.key === "Escape" && menuOpen) {
            closeMenu();
            menuToggleRef.current?.focus();
        }
    }

    const searchParams = new URLSearchParams(location.search);
    const searchQuery =
        location.pathname === "/"
            ? searchParams.get("search") || ""
            : "";

    const handleLogout = async () => {
        try {
            await onLogout();
            goTo("/");
        } catch (error) {
            alert("Logout failed. Please try again.");
        }
    };
    const [cartSummary, setCartSummary] = useState(null);

    const userId = user?.id || user?._id;

    const cartCount =
        cartSummary?.userId === userId
            ? cartSummary?.count ?? null
            : null;

    useEffect(() => {
        if (!userId) return;

        let controller;

        async function fetchCartCount() {
            controller?.abort();
            controller = new AbortController();

            const signal = controller.signal;

            try {
                const response = await fetch(
                    "http://localhost:5000/api/cart",
                    {
                        credentials: "include",
                        cache: "no-store",
                        signal
                    }
                );

                if (!response.ok) {
                    throw new Error("Failed to fetch cart");
                }

                const data = await response.json();

                if (!signal.aborted) {
                    setCartSummary({
                        userId,
                        count: data.totalItems
                    });
                }

            } catch (error) {
                if (!signal.aborted) {
                    setCartSummary(null);
                }
            }
        }

        fetchCartCount();

        window.addEventListener(
            "shopease:cart-changed",
            fetchCartCount
        );

        return () => {
            controller?.abort();

            window.removeEventListener(
                "shopease:cart-changed",
                fetchCartCount
            );
        };

    }, [userId]);
    function handleSearch(e) {
        const value = e.target.value;
        closeMenu();

        const params = new URLSearchParams(
            location.pathname === "/" ? location.search : ""
        );

        if (value) {
            params.set("search", value);
        } else {
            params.delete("search");
        }

        navigate(
            {
                pathname: "/",
                search: params.toString()
            },
            {
                replace: location.pathname === "/"
            }
        );
    }

    return (
        <nav
            className="navbar"
            aria-label="Main navigation"
            onKeyDown={handleMenuKeyDown}
        >
            <Link to="/" className="logo" onClick={closeMenu}>
                ShopEase
            </Link>

            <button
                type="button"
                className="navbar-menu-toggle"
                ref={menuToggleRef}
                aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={menuOpen}
                aria-controls="shopease-nav-links"
                onClick={() => setMenuOpen((open) => !open)}
            >
                <span aria-hidden="true">{menuOpen ? "✕" : "☰"}</span>
            </button>

            <input
                type="search"
                className="search-bar"
                placeholder="Search for products..."
                aria-label="Search products"
                value={searchQuery}
                onChange={handleSearch}
            />

            <div
                id="shopease-nav-links"
                className={`nav-links${menuOpen ? " nav-links-open" : ""}`}
            >
                {user ? (
                    <>
                        <span className="navbar-user">
                            Hi, {user.name}
                        </span>

                        {user.role === "admin" && (
                            <Link
                                to="/admin"
                                className="admin-nav-btn"
                                onClick={closeMenu}
                            >
                                Admin Dashboard
                            </Link>
                        )}

                        <button type="button" onClick={handleLogout}>
                            Logout
                        </button>
                        <button type="button" onClick={() => goTo("/profile")}>
    My Profile
</button>

                        <button type="button" onClick={() => goTo("/orders")}>
                            My Orders
                        </button>
                    </>
                ) : (
                    <button type="button" onClick={() => goTo("/login")}>
                        Login
                    </button>
                )}

                <button type="button" onClick={() => goTo("/cart")}>
                    Cart 🛒
                    {user && cartCount !== null && ` (${cartCount})`}
                </button>
            </div>
        </nav>
    );
}

export default Navbar;
