import { Link } from "react-router-dom";

function ProductCard({ id, name, price, image, category }) {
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

      <button>Add to Cart</button>
    </div>
  );
}

export default ProductCard;