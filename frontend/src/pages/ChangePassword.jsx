import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import "./Profile.css";
import "./ChangePassword.css";

function ChangePassword({ user }) {

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPasswords, setShowPasswords] = useState(false);

    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const handleChangePassword = async (e) => {
        e.preventDefault();

        setMessage("");
        setError("");

        if (newPassword.length < 12) {
            setError("New password must contain at least 12 characters");
            return;
        }

        if (newPassword !== confirmPassword) {
            setError("New passwords do not match");
            return;
        }

        if (currentPassword === newPassword) {
            setError("New password must be different from current password");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(
                "http://localhost:5000/api/auth/change-password",
                {
                    method: "PATCH",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        currentPassword,
                        newPassword
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to change password"
                );
            }

            setMessage(data.message);

            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            setShowPasswords(false);

        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    };

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    return (
        <div className="profile-page">

            <div className="profile-card change-password-card">

                <div className="password-icon">
                    🔒
                </div>

                <h1>Change Password</h1>

                <p className="profile-subtitle">
                    Update your password to keep your account secure.
                </p>

                <form onSubmit={handleChangePassword}>

                    <label htmlFor="current-password">
                        Current Password
                    </label>

                    <input
                        id="current-password"
                        type={showPasswords ? "text" : "password"}
                        placeholder="Enter your current password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        autoComplete="current-password"
                        disabled={loading}
                        required
                    />

                    <label htmlFor="new-password">
                        New Password
                    </label>

                    <input
                        id="new-password"
                        type={showPasswords ? "text" : "password"}
                        placeholder="Enter your new password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        autoComplete="new-password"
                        minLength={12}
                        disabled={loading}
                        required
                    />

                    <label htmlFor="confirm-password">
                        Confirm New Password
                    </label>

                    <input
                        id="confirm-password"
                        type={showPasswords ? "text" : "password"}
                        placeholder="Confirm your new password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        autoComplete="new-password"
                        disabled={loading}
                        required
                    />

                    <label className="show-password-label">
                        <input
                            type="checkbox"
                            checked={showPasswords}
                            onChange={(e) =>
                                setShowPasswords(e.target.checked)
                            }
                        />
                        Show passwords
                    </label>

                    <div className="password-requirements">
                        <strong>Password requirements</strong>

                        <ul>
                            <li>At least 12 characters</li>
                            <li>Maximum 72 UTF-8 bytes</li>
                            <li>Different from your current password</li>
                            <li>Both new passwords must match</li>
                        </ul>
                    </div>

                    <button
                        type="submit"
                        className="profile-save-btn"
                        disabled={loading}
                    >
                        {loading
                            ? "Updating Password..."
                            : "Change Password"}
                    </button>

                    {message && (
                        <p className="profile-success" role="status">
                            {message}
                        </p>
                    )}

                    {error && (
                        <p className="profile-error" role="alert">
                            {error}
                        </p>
                    )}

                </form>

                <div className="profile-links">
                    <Link to="/profile">
                        ← Back to My Profile
                    </Link>
                </div>

            </div>

        </div>
    );
}

export default ChangePassword;