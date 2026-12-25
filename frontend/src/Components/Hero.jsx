import "./Hero.css";

function Hero() {
  return (
    <section className="hero">
      <div className="hero-content">
        <h1>Discover Your Favourite Products</h1>

        <p>
          Explore amazing products at unbeatable prices.
        </p>

        <button
  className="shop-btn"
  onClick={() => {
    document.getElementById("products").scrollIntoView({
      behavior: "smooth"
    });
  }}
>
  Shop Now
</button>
      </div>
    </section>
  );
}

export default Hero;
