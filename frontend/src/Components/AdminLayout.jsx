import { NavLink, Link, Outlet } from "react-router-dom";
import "./AdminLayout.css";

function AdminLayout({ user }) {

    if (user?.role !== "admin") {
        return (
            <div className="admin-access-message">
                <h2>
                    {user ? "Access Denied" : "Login Required"}
                </h2>

                <p>
                    {user
                        ? "Admin access required"
                        : "Please login to continue"}
                </p>

                <Link to={user ? "/" : "/login"}>
                    {user ? "Back to Home" : "Go to Login"}
                </Link>
            </div>
        );
    }

    return (
        <div className="admin-layout">

            <aside className="admin-sidebar">

                <h2>Admin Panel</h2>

                <p className="admin-sidebar-label">
                    MANAGEMENT
                </p>

                <nav className="admin-menu">

                    <NavLink to="/admin" end>
                        📊 Dashboard
                    </NavLink>

                    <NavLink to="/admin/products">
                        📦 Products
                    </NavLink>
                    <NavLink to="/admin/orders">
    🛒 Orders
</NavLink>
<NavLink to="/admin/users">
    👥 Users
</NavLink>

                </nav>

                <div className="admin-sidebar-bottom">
                    <Link to="/">
                        ← Back to Store
                    </Link>
                </div>

            </aside>

            <main className="admin-main">
                <Outlet />
            </main>

        </div>
    );
}

export default AdminLayout;