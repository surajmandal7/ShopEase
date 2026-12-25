import { useState, useEffect } from "react";
import { Link, Navigate } from "react-router-dom";
import "./Addresses.css";

const API_URL = "http://localhost:5000/api/addresses";

const emptyAddress = {
    label: "Home",
    fullName: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    isDefault: false
};

const fields = [
    { name: "fullName", label: "Full Name" },
    { name: "phone", label: "Phone Number", pattern: "[0-9]{10}", maxLength: 10 },
    { name: "address", label: "Street Address" },
    { name: "city", label: "City" },
    { name: "state", label: "State" },
    { name: "pincode", label: "PIN Code", pattern: "[1-9][0-9]{5}", maxLength: 6 }
];

function Addresses({ user }) {

    const [addresses, setAddresses] = useState([]);
    const [form, setForm] = useState(emptyAddress);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);

    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [refresh, setRefresh] = useState(0);

    const userId = user?.id || user?._id;


    // Fetch saved addresses

    useEffect(() => {

        if (!userId) return;

        const controller = new AbortController();

        async function fetchAddresses() {

            setLoading(true);
            setError("");

            try {

                const response = await fetch(API_URL, {
                    credentials: "include",
                    cache: "no-store",
                    signal: controller.signal
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message || "Failed to fetch addresses"
                    );
                }

                if (!controller.signal.aborted) {
                    setAddresses(data.addresses);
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
        }

        fetchAddresses();

        return () => controller.abort();

    }, [userId, refresh]);


    // Open add address form

    function handleAdd() {

        setEditingId(null);

        setForm({
            ...emptyAddress,
            fullName: user?.name || "",
            isDefault: addresses.length === 0
        });

        setMessage("");
        setError("");
        setShowForm(true);
    }


    // Open edit address form

    function handleEdit(address) {

        setEditingId(address._id);

        setForm({
            label: address.label,
            fullName: address.fullName,
            phone: address.phone,
            address: address.address,
            city: address.city,
            state: address.state,
            pincode: address.pincode,
            isDefault: address.isDefault
        });

        setMessage("");
        setError("");
        setShowForm(true);
    }


    // Handle form input

    function handleChange(e) {

        const { name, value, checked, type } = e.target;

        setForm((previous) => ({
            ...previous,
            [name]: type === "checkbox" ? checked : value
        }));
    }


    // Close form

    function closeForm() {

        setShowForm(false);
        setEditingId(null);
        setForm(emptyAddress);
    }


    // Common API request function

    async function sendRequest(url, method, body) {

        if (busy) return false;

        setBusy(true);
        setMessage("");
        setError("");

        try {

            const response = await fetch(url, {

                method,

                credentials: "include",

                ...(body !== undefined && {
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(body)
                })

            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Address request failed"
                );
            }

            setAddresses(data.addresses);
            setMessage(data.message);

            return true;

        } catch (error) {

            setError(error.message);
            return false;

        } finally {

            setBusy(false);

        }
    }


    // Add or update address

    async function handleSave(e) {

        e.preventDefault();

        const success = await sendRequest(
            editingId
                ? API_URL + "/" + editingId
                : API_URL,

            editingId ? "PATCH" : "POST",

            form
        );

        if (success) {
            closeForm();
        }
    }


    // Delete address

    async function handleDelete(id) {

        if (!window.confirm(
            "Are you sure you want to delete this address?"
        )) {
            return;
        }

        await sendRequest(
            API_URL + "/" + id,
            "DELETE"
        );
    }


    // Set default address

    async function handleDefault(id) {

        await sendRequest(
            API_URL + "/" + id + "/default",
            "PATCH"
        );
    }


    if (!user) {
        return <Navigate to="/login" replace />;
    }


    return (

        <div className="addresses-page">

            <div className="addresses-header">

                <div>
                    <h1>My Addresses</h1>
                    <p>Manage your saved delivery addresses</p>
                </div>

                <button
                    className="add-address-btn"
                    onClick={handleAdd}
                    disabled={
                        busy ||
                        loading ||
                        showForm ||
                        addresses.length >= 10
                    }
                >
                    + Add Address
                </button>

            </div>


            {message && (
                <div className="address-success" role="status">
                    {message}
                </div>
            )}

            {error && (
                <div className="address-error" role="alert">
                    {error}

                    <button
                        type="button"
                        disabled={busy || loading}
                        onClick={() =>
                            setRefresh((value) => value + 1)
                        }
                    >
                        Refresh
                    </button>
                </div>
            )}


            {showForm && (

                <form
                    className="address-form"
                    onSubmit={handleSave}
                >

                    <h2>
                        {editingId
                            ? "Edit Address"
                            : "Add New Address"}
                    </h2>

                    <fieldset disabled={busy}>

                        <label htmlFor="address-label">
                            Address Type
                        </label>

                        <select
                            id="address-label"
                            name="label"
                            value={form.label}
                            onChange={handleChange}
                        >
                            <option value="Home">Home</option>
                            <option value="Work">Work</option>
                            <option value="Other">Other</option>
                        </select>


                        <div className="address-form-grid">

                            {fields.map((field) => (

                                <div
                                    key={field.name}
                                    className={
                                        field.name === "address"
                                            ? "address-full-width"
                                            : ""
                                    }
                                >

                                    <label htmlFor={field.name}>
                                        {field.label}
                                    </label>

                                    {field.name === "address" ? (

                                        <textarea
                                            id={field.name}
                                            name={field.name}
                                            value={form[field.name]}
                                            onChange={handleChange}
                                            maxLength={250}
                                            required
                                        />

                                    ) : (

                                        <input
                                            id={field.name}
                                            type={
                                                field.name === "phone"
                                                    ? "tel"
                                                    : "text"
                                            }
                                            name={field.name}
                                            value={form[field.name]}
                                            onChange={handleChange}
                                            pattern={field.pattern}
                                            maxLength={field.maxLength || 250}
                                            inputMode={
                                                field.pattern
                                                    ? "numeric"
                                                    : "text"
                                            }
                                            required
                                        />

                                    )}

                                </div>
                            ))}

                            <div>
                                <label htmlFor="country">
                                    Country
                                </label>

                                <input
                                    id="country"
                                    value="India"
                                    readOnly
                                />
                            </div>

                        </div>


                        <label className="address-default-check">

                            <input
                                type="checkbox"
                                name="isDefault"
                                checked={form.isDefault}
                                onChange={handleChange}
                                disabled={
                                    addresses.length === 0 ||
                                    addresses.some(
                                        (address) =>
                                            address._id === editingId &&
                                            address.isDefault
                                    )
                                }
                            />

                            Set as default delivery address

                        </label>


                        <div className="address-form-actions">

                            <button
                                type="submit"
                                className="save-address-btn"
                            >
                                {busy
                                    ? "Saving..."
                                    : "Save Address"}
                            </button>

                            <button
                                type="button"
                                className="cancel-address-btn"
                                onClick={closeForm}
                            >
                                Cancel
                            </button>

                        </div>

                    </fieldset>

                </form>

            )}


            {loading ? (

                <p>Loading addresses...</p>

            ) : (

                <div className="address-grid">

                    {addresses.map((address) => (

                        <div
                            className="saved-address-card"
                            key={address._id}
                        >

                            <div className="saved-address-header">

                                <h3>
                                    {address.label === "Home"
                                        ? "🏠"
                                        : address.label === "Work"
                                            ? "💼"
                                            : "📍"}{" "}
                                    {address.label}
                                </h3>

                                {address.isDefault && (
                                    <span className="default-address-badge">
                                        Default
                                    </span>
                                )}

                            </div>

                            <h3>{address.fullName}</h3>

                            <p>{address.address}</p>

                            <p>
                                {address.city}, {address.state}
                                {" - "}{address.pincode}
                            </p>

                            <p>{address.country}</p>

                            <p>Phone: {address.phone}</p>


                            <div className="saved-address-actions">

                                <button
                                    className="edit-address-btn"
                                    disabled={busy || showForm}
                                    onClick={() =>
                                        handleEdit(address)
                                    }
                                >
                                    Edit
                                </button>

                                <button
                                    className="delete-address-btn"
                                    disabled={busy || showForm}
                                    onClick={() =>
                                        handleDelete(address._id)
                                    }
                                >
                                    Delete
                                </button>

                                {!address.isDefault && (

                                    <button
                                        className="set-default-btn"
                                        disabled={busy || showForm}
                                        onClick={() =>
                                            handleDefault(address._id)
                                        }
                                    >
                                        Set as Default
                                    </button>

                                )}

                            </div>

                        </div>

                    ))}


                    {addresses.length === 0 && !showForm && !error && (

                        <div className="address-empty">

                            <h2>No saved addresses</h2>

                            <p>
                                Add a delivery address to get started.
                            </p>

                            <button
                                className="add-address-btn"
                                onClick={handleAdd}
                            >
                                Add First Address
                            </button>

                        </div>

                    )}

                </div>

            )}


            <Link
                to="/profile"
                className="addresses-back"
            >
                ← Back to My Profile
            </Link>

        </div>

    );
}

export default Addresses;