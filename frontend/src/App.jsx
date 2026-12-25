import Addresses from "./pages/Addresses";
import ChangePassword from "./pages/ChangePassword";
import Profile from "./pages/Profile";
import AdminUsers from "./pages/AdminUsers";
import AdminOrders from "./pages/AdminOrders";
import AdminLayout from "./Components/AdminLayout";
import AdminProducts from "./pages/AdminProducts";
import AdminDashboard from "./pages/AdminDashboard";
import MyOrders from "./pages/MyOrders";
import OrderDetails from "./pages/OrderDetails";
import Checkout from "./pages/Checkout";
import Cart from "./pages/Cart";
import { useState, useEffect } from "react";
import Login from "./pages/Login";
import Register from "./pages/Register";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Navbar from "./Components/Navbar";
import Hero from "./Components/Hero";
import ProductList from "./Components/ProductList";
import ProductDetails from "./pages/ProductDetails";

function App() {
  const [auth, setAuth] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);


useEffect(() => {
  let active = true;

  const checkSession = async () => {
    try {
      const response = await fetch(
        "http://localhost:5000/api/auth/profile",
        {
          credentials: "include",
          cache: "no-store"
        }
      );

      if (response.ok) {
        const user = await response.json();
        console.log("Profile API Role:", user.role);

        if (active) {
          setAuth({
            user: {
              ...user,
              id: user._id
            }
          });
        }
      }

    } catch (error) {
      console.error("Session check failed");

    } finally {
      if (active) {
        setCheckingSession(false);
      }
    }
  };

  checkSession();

  return () => {
    active = false;
  };
}, []);
const handleLogout = async () => {
  const response = await fetch(
    "http://localhost:5000/api/auth/logout",
    {
      method: "POST",
      credentials: "include"
    }
  );

  if (!response.ok) {
    throw new Error("Logout failed");
  }

  setAuth(null);
};

if (checkingSession) {
  return <p>Loading ShopEase...</p>;
}
  return (
    <BrowserRouter>
      <Navbar
  user={auth?.user}
  onLogout={handleLogout}
/>

      <Routes>
        <Route
          path="/"
          element={
            <>
              <Hero />
              <ProductList />
            </>
          }
        />

        <Route
          path="/product/:id"
          element={<ProductDetails />}
        />
        <Route path="/register" element={<Register />} />
        <Route
  path="/login"
  element={
    <Login
      onLogin={setAuth}
      user={auth?.user}
    />
  }
/>
<Route path="/cart" element={<Cart />} />
<Route
    path="/profile"
    element={
        <Profile
            key={auth?.user?.id || auth?.user?._id || "guest"}
            user={auth?.user}
            onProfileUpdate={(updatedUser) =>
                setAuth((previousAuth) => {
                    if (
                        !previousAuth?.user ||
                        (previousAuth.user.id ||
                            previousAuth.user._id) !== updatedUser.id
                    ) {
                        return previousAuth;
                    }

                    return {
                        ...previousAuth,
                        user: {
                            ...previousAuth.user,
                            ...updatedUser
                        }
                    };
                })
            }
        />
    }
/>
<Route
    path="/change-password"
    element={
        <ChangePassword
            key={auth?.user?.id || auth?.user?._id || "guest"}
            user={auth?.user}
        />
    }
/>
<Route
    path="/addresses"
    element={
        <Addresses
            key={auth?.user?.id || auth?.user?._id || "guest"}
            user={auth?.user}
        />
    }
/>
<Route path="/checkout" element={<Checkout />} />
<Route path="/orders" element={<MyOrders />} />
<Route path="/orders/:id" element={<OrderDetails />} />
<Route
    path="/admin"
    element={
        <AdminLayout
            user={auth?.user}
            key={auth?.user?.id || auth?.user?._id || "guest"}
        />
    }
>
    <Route index element={<AdminDashboard />} />

    <Route path="products" element={<AdminProducts />} />

    <Route path="orders" element={<AdminOrders />} />
    <Route path="users" element={<AdminUsers />} />
    <Route
    path="orders/:id"
    element={<OrderDetails admin={true} />}
/>
</Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;