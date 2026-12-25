import { useEffect, useState } from "react";
import "./AdminProducts.css";

const API_URL = "http://localhost:5000/api/admin/products";

const emptyForm = {
    name: "",
    description: "",
    category: "",
    price: "",
    image: "",
    stock: ""
};

function AdminProducts() {

    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [formError, setFormError] = useState("");

    const [showForm, setShowForm] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [saving, setSaving] = useState(false);

    // Fetch all products
    useEffect(() => {
        const controller = new AbortController();

        const fetchProducts = async () => {
            try {
                const response = await fetch(API_URL, {
                    credentials: "include",
                    cache: "no-store",
                    signal: controller.signal
                });

                const data = await response.json();

                if (!response.ok) {
                    setError(data.message || "Failed to fetch products");
                    return;
                }

                setProducts(data.products);

            } catch (error) {
                if (error.name !== "AbortError") {
                    setError("Unable to connect to the server");
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        fetchProducts();

        return () => controller.abort();

    }, []);

    // Open Add Product form
    const handleAdd = () => {
        setEditingProduct(null);
        setForm({ ...emptyForm });
        setShowForm(true);
        setMessage("");
        setFormError("");
    };

    // Open Edit Product form
    const handleEdit = (product) => {
        setEditingProduct(product);

        setForm({
            name: product.name,
            description: product.description,
            category: product.category,
            price: String(product.price),
            image: product.image,
            stock: String(product.stock)
        });

        setShowForm(true);
        setMessage("");
        setFormError("");
    };

    // Handle form input changes
    const handleChange = (e) => {
        const { name, value } = e.target;

        setForm((previous) => ({
            ...previous,
            [name]: value
        }));
    };

    // Close form
    const closeForm = () => {
        setShowForm(false);
        setEditingProduct(null);
        setForm({ ...emptyForm });
        setFormError("");
    };

    // Add or update product
    const handleSubmit = async (e) => {
        e.preventDefault();

        if (saving) return;

        setFormError("");
        setMessage("");

        const productData = {
            name: form.name.trim(),
            description: form.description.trim(),
            category: form.category.trim(),
            price: Number(form.price),
            image: form.image.trim(),
            stock: Number(form.stock)
        };

        if (
            !Number.isSafeInteger(productData.price) ||
            productData.price <= 0 ||
            !Number.isSafeInteger(productData.stock) ||
            productData.stock < 0
        ) {
            setFormError("Enter a valid price and stock quantity");
            return;
        }

        const isEditing = Boolean(editingProduct);

        // Send only changed fields while editing
        const requestBody = isEditing
            ? Object.fromEntries(
                Object.entries(productData).filter(
                    ([key, value]) => value !== editingProduct[key]
                )
            )
            : productData;

        if (isEditing && Object.keys(requestBody).length === 0) {
            setFormError("No changes were made");
            return;
        }

        const url = isEditing
            ? `${API_URL}/${editingProduct._id}`
            : API_URL;

        setSaving(true);

        try {
            const response = await fetch(url, {
                method: isEditing ? "PATCH" : "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(requestBody)
            });

            const data = await response.json();

            if (response.status === 401 || response.status === 403) {
                setProducts([]);
                setError(data.message || "Admin access required");
                return;
            }

            if (!response.ok) {
                setFormError(data.message || "Failed to save product");
                return;
            }

            if (isEditing) {
                setProducts((previous) =>
                    previous.map((product) =>
                        product._id === data.product._id
                            ? data.product
                            : product
                    )
                );
            } else {
                setProducts((previous) => [
                    data.product,
                    ...previous
                ]);
            }

            setMessage(data.message);
            closeForm();

        } catch (error) {
            setFormError(
                "Unable to confirm save. Refresh before trying again."
            );
        } finally {
            setSaving(false);
        }
    };

    // Delete product
    const handleDelete = async (product) => {

        if (saving) return;

        const confirmed = window.confirm(
            `Are you sure you want to delete "${product.name}"?`
        );

        if (!confirmed) return;

        setSaving(true);
        setMessage("");

        try {
            const response = await fetch(
                `${API_URL}/${product._id}`,
                {
                    method: "DELETE",
                    credentials: "include"
                }
            );

            const data = await response.json();

            if (response.status === 401 || response.status === 403) {
                setProducts([]);
                setError(data.message || "Admin access required");
                return;
            }

            if (!response.ok) {
                window.alert(data.message || "Failed to delete product");
                return;
            }

            setProducts((previous) =>
                previous.filter(
                    (item) => item._id !== product._id
                )
            );

            if (editingProduct?._id === product._id) {
                closeForm();
            }

            setMessage(data.message);

        } catch (error) {
            window.alert(
                "Unable to confirm deletion. Please refresh the page."
            );
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <p className="admin-products">Loading products...</p>;
    }

    if (error) {
        return <p className="admin-products">{error}</p>;
    }

    return (
        <div className="admin-products">

            <div className="admin-products-header">

                <div>
                    <h1>Manage Products</h1>
                    <p>{products.length} products found</p>
                </div>

                <button
                    className="admin-add-btn"
                    onClick={handleAdd}
                    disabled={saving}
                >
                    + Add Product
                </button>

            </div>

            {message && (
                <div className="admin-success-message" role="status">
                    {message}
                </div>
            )}

            {showForm && (
                <form
                    className="admin-product-form"
                    onSubmit={handleSubmit}
                >

                    <h2>
                        {editingProduct
                            ? "Edit Product"
                            : "Add New Product"}
                    </h2>

                    <div className="admin-form-grid">

                        <label>
                            Product Name
                            <input
                                name="name"
                                value={form.name}
                                onChange={handleChange}
                                required
                            />
                        </label>

                        <label>
                            Category
                            <input
                                name="category"
                                value={form.category}
                                onChange={handleChange}
                                required
                            />
                        </label>

                        <label>
                            Price (₹)
                            <input
                                type="number"
                                name="price"
                                min="1"
                                step="1"
                                value={form.price}
                                onChange={handleChange}
                                required
                            />
                        </label>

                        <label>
                            Stock
                            <input
                                type="number"
                                name="stock"
                                min="0"
                                step="1"
                                value={form.stock}
                                onChange={handleChange}
                                required
                            />
                        </label>

                        <label className="admin-full-width">
                            Image Path
                            <input
                                name="image"
                                placeholder="/images/headphones.jpg"
                                value={form.image}
                                onChange={handleChange}
                                required
                            />
                        </label>

                        <label className="admin-full-width">
                            Description
                            <textarea
                                name="description"
                                rows="4"
                                value={form.description}
                                onChange={handleChange}
                                required
                            />
                        </label>

                    </div>

                    {formError && (
                        <div className="admin-error-message" role="alert">
                            {formError}
                        </div>
                    )}

                    <div className="admin-form-actions">

                        <button
                            type="submit"
                            className="admin-add-btn"
                            disabled={saving}
                        >
                            {saving
                                ? "Saving..."
                                : editingProduct
                                ? "Update Product"
                                : "Add Product"}
                        </button>

                        <button
                            type="button"
                            className="admin-cancel-btn"
                            onClick={closeForm}
                            disabled={saving}
                        >
                            Cancel
                        </button>

                    </div>

                </form>
            )}

            <div className="admin-table-container">

                <table className="admin-products-table">

                    <thead>
                        <tr>
                            <th>Image</th>
                            <th>Product Name</th>
                            <th>Category</th>
                            <th>Price</th>
                            <th>Stock</th>
                            <th>Actions</th>
                        </tr>
                    </thead>

                    <tbody>

                        {products.map((product) => (
                            <tr key={product._id}>

                                <td>
                                    <img
                                        src={product.image}
                                        alt={product.name}
                                    />
                                </td>

                                <td>{product.name}</td>

                                <td>{product.category}</td>

                                <td>
                                    ₹{product.price.toLocaleString("en-IN")}
                                </td>

                                <td>
                                    <span className={
                                        product.stock > 0
                                            ? "admin-in-stock"
                                            : "admin-out-stock"
                                    }>
                                        {product.stock}
                                    </span>
                                </td>

                                <td>
                                    <div className="admin-product-actions">

                                        <button
                                            className="admin-edit-btn"
                                            onClick={() => handleEdit(product)}
                                            disabled={saving}
                                        >
                                            Edit
                                        </button>

                                        <button
                                            className="admin-delete-btn"
                                            onClick={() => handleDelete(product)}
                                            disabled={saving}
                                        >
                                            Delete
                                        </button>

                                    </div>
                                </td>

                            </tr>
                        ))}

                        {products.length === 0 && (
                            <tr>
                                <td colSpan="6">No products found</td>
                            </tr>
                        )}

                    </tbody>
                </table>

            </div>
        </div>
    );
}

export default AdminProducts;