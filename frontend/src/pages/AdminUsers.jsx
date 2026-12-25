import { useEffect, useState } from "react";
import "./AdminUsers.css";

function AdminUsers() {
    const [users, setUsers] = useState([]);
    const [totalUsers, setTotalUsers] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [refresh, setRefresh] = useState(0);

    useEffect(() => {
        const controller = new AbortController();

        const fetchUsers = async () => {
            setLoading(true);
            setError("");

            try {
                const response = await fetch(
                    "http://localhost:5000/api/admin/users",
                    {
                        credentials: "include",
                        cache: "no-store",
                        signal: controller.signal
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message || "Failed to fetch users"
                    );
                }

                if (!controller.signal.aborted) {
                    setUsers(data.users);
                    setTotalUsers(data.totalUsers);
                }

            } catch (error) {
                if (!controller.signal.aborted) {
                    setError(error.message);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        fetchUsers();

        return () => controller.abort();

    }, [refresh]);

    const filteredUsers = users.filter((user) => {
        const query = search.trim().toLowerCase();

        return (
            user.name.toLowerCase().includes(query) ||
            user.email.toLowerCase().includes(query) ||
            user.role.toLowerCase().includes(query)
        );
    });

    return (
        <div className="admin-users-page">

            <div className="admin-users-header">
                <div>
                    <h1>Manage Users</h1>
                    <p>{totalUsers} registered users</p>
                </div>

                <button
                    className="admin-users-refresh"
                    onClick={() => setRefresh((value) => value + 1)}
                    disabled={loading}
                >
                    ↻ Refresh
                </button>
            </div>

            <input
                className="admin-users-search"
                type="search"
                aria-label="Search users"
                placeholder="Search by name, email or role..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
            />

            {loading ? (
                <p>Loading users...</p>
            ) : error ? (
                <p className="admin-users-error" role="alert">
                    {error}
                </p>
            ) : (
                <div className="admin-users-table-container">

                    <table className="admin-users-table">
                        <thead>
                            <tr>
                                <th>User</th>
                                <th>Email Address</th>
                                <th>Role</th>
                                <th>Registered On</th>
                            </tr>
                        </thead>

                        <tbody>

                            {filteredUsers.map((user) => (
                                <tr key={user._id}>

                                    <td>
                                        <div className="admin-user-info">
                                            <div className="admin-user-avatar">
                                                {user.name.charAt(0).toUpperCase()}
                                            </div>

                                            <strong>{user.name}</strong>
                                        </div>
                                    </td>

                                    <td>{user.email}</td>

                                    <td>
                                        <span
                                            className={`admin-user-role ${user.role}`}
                                        >
                                            {user.role === "admin"
                                                ? "Admin"
                                                : "Customer"}
                                        </span>
                                    </td>

                                    <td>
                                        {user.createdAt
                                            ? new Date(user.createdAt)
                                                .toLocaleDateString("en-IN")
                                            : "Unavailable"}
                                    </td>

                                </tr>
                            ))}

                            {filteredUsers.length === 0 && (
                                <tr>
                                    <td colSpan="4">
                                        No users found
                                    </td>
                                </tr>
                            )}

                        </tbody>
                    </table>

                </div>
            )}

            {!loading && !error && (
                <p className="admin-users-count">
                    Showing {filteredUsers.length} of {totalUsers} users
                </p>
            )}

        </div>
    );
}

export default AdminUsers;