import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import "./Profile.css";

const API_URL = "http://localhost:5000/api/auth/profile";

function Profile({ user, onProfileUpdate }) {
    const [profile, setProfile] = useState(null);
    const [name, setName] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const userId = user?.id || user?._id;

    useEffect(() => {
        if (!userId) return;

        const controller = new AbortController();

        const fetchProfile = async () => {
            try {
                const response = await fetch(API_URL, {
                    credentials: "include",
                    cache: "no-store",
                    signal: controller.signal
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message || "Failed to fetch profile"
                    );
                }

                if (!controller.signal.aborted) {
                    setProfile(data);
                    setName(data.name);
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

        fetchProfile();

        return () => controller.abort();

    }, [userId]);

    const handleSave = async (e) => {
        e.preventDefault();

        setSaving(true);
        setMessage("");
        setError("");

        try {
            const response = await fetch(API_URL, {
                method: "PATCH",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: name.trim()
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to update profile"
                );
            }

            setProfile(data.user);
            setName(data.user.name);
            onProfileUpdate(data.user);
            setMessage(data.message);

        } catch (error) {
            setError(error.message);
        } finally {
            setSaving(false);
        }
    };

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (loading) {
        return <p className="profile-loading">Loading profile...</p>;
    }

    if (!profile) {
        return (
            <div className="profile-loading">
                <p role="alert">{error || "Profile unavailable"}</p>
                <Link to="/">Back to Home</Link>
            </div>
        );
    }

    return (
        <div className="profile-page">

            <div className="profile-card">

                <h1>My Profile</h1>

                <p className="profile-subtitle">
                    Manage your personal information
                </p>

                <div className="profile-header">

                    <div className="profile-avatar">
                        {profile.name.charAt(0).toUpperCase()}
                    </div>

                    <div>
                        <h2>{profile.name}</h2>
                        <p>{profile.email}</p>

                        <span className="profile-role">
                            {profile.role === "admin"
                                ? "Administrator"
                                : "Customer"}
                        </span>
                    </div>

                </div>

                <form onSubmit={handleSave}>

                    <h2>Personal Information</h2>

                    <label htmlFor="profile-name">
                        Full Name
                    </label>

                    <input
                        id="profile-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        minLength={2}
                        maxLength={80}
                        required
                        disabled={saving}
                    />

                    <label htmlFor="profile-email">
                        Email Address
                    </label>

                    <input
                        id="profile-email"
                        type="email"
                        value={profile.email}
                        readOnly
                    />

                    <label htmlFor="profile-date">
                        Member Since
                    </label>

                    <input
                        id="profile-date"
                        type="text"
                        value={
                            profile.createdAt
                                ? new Date(profile.createdAt)
                                    .toLocaleDateString("en-IN")
                                : "Unavailable"
                        }
                        readOnly
                    />

                    <button
                        type="submit"
                        className="profile-save-btn"
                        disabled={
                            saving ||
                            name.trim() === profile.name
                        }
                    >
                        {saving ? "Saving..." : "Save Changes"}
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

    <Link to="/change-password">
        🔒 Change Password
    </Link>
    <Link to="/addresses">
        📍 My Addresses
    </Link>

    <Link to="/orders">
        My Orders →
    </Link>

    <Link to="/">
        Continue Shopping →
    </Link>

</div>

            </div>

        </div>
    );
}

export default Profile;