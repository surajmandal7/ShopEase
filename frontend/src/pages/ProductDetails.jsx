import "./ProductDetails.css";
import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";

function ProductDetails() {
  const { id } = useParams();

  const [product, setProduct] = useState(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();

const [addingToCart, setAddingToCart] = useState(false);

const [cartError, setCartError] = useState("");

  useEffect(() => {
    setProduct(null);
    setError("");

    fetch(`http://localhost:5000/api/products/${id}`)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Failed to load product");
        }

        return response.json();
      })
      .then((data) => setProduct(data))
      .catch((error) => setError(error.message));
  }, [id]);

  if (error) {
    return <p>{error}</p>;
  }

  if (!product) {
    return <p>Loading product...</p>;
  }
  async function handleAddToCart() {
  if (!product || product.stock <= 0 || addingToCart) {
    return;
  }

  setAddingToCart(true);
  setCartError("");

  try {
    const response = await fetch(
      "http://localhost:5000/api/cart/add",
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json"
        },

        credentials: "include",

        body: JSON.stringify({
          productId: product._id,
          quantity: 1
        })
      }
    );

    const data = await response.json();

    if (response.status === 401) {
      navigate("/login");
      return;
    }

    if (!response.ok) {
      throw new Error(data.message || "Failed to add product");
    }
    window.dispatchEvent(
  new Event("shopease:cart-changed")
);

    navigate("/cart");


  } catch (error) {
    setCartError(error.message);

  } finally {
    setAddingToCart(false);
  }
}

  return (
    <div className="product-details">
      <img
        src={product.image}
        alt={product.name}
      />

      <div className="product-info">
        <h1>{product.name}</h1>
        <p>{product.category}</p>
        <h2>₹{product.price}</h2>
        <p>{product.description}</p>

        <p>
          {product.stock > 0
            ? `${product.stock} in stock`
            : "Out of stock"}
        </p>

        <button
  onClick={handleAddToCart}
  disabled={product.stock <= 0 || addingToCart}
>
  {addingToCart ? "Adding..." : "Add to Cart"}
</button>

{cartError && (
  <p className="cart-error">{cartError}</p>
)}
      </div>
    </div>
  );
}

export default ProductDetails;