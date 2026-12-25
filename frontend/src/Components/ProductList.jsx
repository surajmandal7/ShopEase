import { useSearchParams } from "react-router-dom";
import { useState, useEffect } from "react";
import ProductCard from "./ProductCard";
import "./ProductList.css";

function ProductList() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();

const searchQuery = searchParams.get("search") || "";

const selectedCategory = searchParams.get("category") || "";

const sortBy = searchParams.get("sort") || "";

  useEffect(() => {
    fetch("http://localhost:5000/api/products")
      .then((response) => {
        if (!response.ok) {
          throw new Error("Failed to fetch products");
        }

        return response.json();
      })
      .then((data) => {
        setProducts(data);
        setLoading(false);
      })
      .catch((error) => {
        setError(error.message);
        setLoading(false);
      });
  }, []);
  const categories = [
  ...new Set(products.map((product) => product.category))
];

const filteredProducts = products.filter((product) => {

  const query = searchQuery.trim().toLowerCase();

  const matchesSearch =
    product.name.toLowerCase().includes(query) ||
    product.category.toLowerCase().includes(query);

  const matchesCategory =
    selectedCategory === "" ||
    product.category === selectedCategory;

  return matchesSearch && matchesCategory;

});

if (sortBy === "low") {

  filteredProducts.sort((a, b) => a.price - b.price);

} else if (sortBy === "high") {

  filteredProducts.sort((a, b) => b.price - a.price);

} else if (sortBy === "name") {

  filteredProducts.sort((a, b) =>
    a.name.localeCompare(b.name)
  );

}
function updateFilter(key, value) {

  setSearchParams((previous) => {

    const params = new URLSearchParams(previous);

    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }

    return params;

  }, { replace: true });

}

function clearFilters() {

  setSearchParams((previous) => {

    const params = new URLSearchParams(previous);

    params.delete("search");
    params.delete("category");
    params.delete("sort");

    return params;

  }, { replace: true });

}

  return (
    <section className="product-section" id="products">
      <h2>Featured Products</h2>
      <div className="product-filters">

  <div className="filter-group">

    <label htmlFor="category">Category</label>

    <select
      id="category"
      value={selectedCategory}
      onChange={(e) =>
        updateFilter("category", e.target.value)
      }
    >

      <option value="">All Categories</option>

      {categories.map((category) => (

        <option key={category} value={category}>
          {category}
        </option>

      ))}

    </select>

  </div>

  <div className="filter-group">

    <label htmlFor="sort">Sort By</label>

    <select
      id="sort"
      value={sortBy}
      onChange={(e) =>
        updateFilter("sort", e.target.value)
      }
    >

      <option value="">Default</option>

      <option value="low">
        Price: Low to High
      </option>

      <option value="high">
        Price: High to Low
      </option>

      <option value="name">
        Name: A to Z
      </option>

    </select>

  </div>

  <button
    className="clear-filters-btn"
    onClick={clearFilters}
  >
    Clear Filters
  </button>

</div>

<p className="product-result-count">
  {filteredProducts.length} products found
</p>

{filteredProducts.length === 0 && (

  <div className="no-products">

    <h2>No products found</h2>

    <p>Try another search or category.</p>

  </div>

)}

      {loading && <p>Loading products...</p>}
      {error && <p>{error}</p>}

      <div className="product-grid">
        {filteredProducts.map((product) => (
          <ProductCard
            key={product._id}
            id={product._id}
            name={product.name}
            price={product.price}
            image={product.image}
            category={product.category}
          />
        ))}
      </div>
    </section>
  );
}

export default ProductList;