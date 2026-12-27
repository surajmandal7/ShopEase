import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

function ProductCard({ id, name, price, image, category }) {
    const navigate = useNavigate();

const [adding, setAdding] = useState(false);

const handleAddToCart = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (adding) return;

    setAdding(true);

    try {
        const response = await fetch("/api/cart/add", {
            method: "POST",

            credentials: "include",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                productId: id,
                quantity: 1
            })
        });

        if (response.status === 401) {
            navigate("/login");
            return;
        }

        if (!response.ok) {
            const data = await response.json().catch(() => ({}));

            throw new Error(
                data.message || "Failed to add product to cart"
            );
        }

        navigate("/cart");

    } catch (error) {
        alert(error.message);

    } finally {
        setAdding(false);
    }
};
  return (
    <div className="product-card">
      <Link
        to={`/product/${id}`}
        style={{ textDecoration: "none", color: "inherit" }}
      >
        <img src={image} alt={name} />

        <h3>{name}</h3>
      </Link>

      <p>{category}</p>

      <h4>₹{price}</h4>

      <button
    type="button"
    onClick={handleAddToCart}
    disabled={adding}
>
    {adding ? "Adding..." : "Add to Cart"}
</button>
    </div>
  );
}

export default ProductCard;