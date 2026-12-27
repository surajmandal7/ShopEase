import { useEffect, useState } from "react";
import "./Hero.css";

const slides = [
  {
    image: "/images/hero-electronics.jpg",
    title: "Upgrade Your Everyday Tech",
    description:
      "Discover electronics, smart gadgets and more.",
  },
  {
    image: "/images/hero-fashion.jpg",
    title: "Style Your Everyday Look",
    description:
      "Explore the latest fashion, footwear and accessories.",
  },
  {
    image: "/images/hero-lifestyle.jpg",
    title: "Essentials for a Better Lifestyle",
    description:
      "Discover everything you need for your everyday life.",
  },
];

function Hero() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (
      paused ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) return;

    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 4000);

    return () => clearInterval(interval);
  }, [paused, currentSlide]);

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  };

  const prevSlide = () => {
    setCurrentSlide(
      (prev) => (prev - 1 + slides.length) % slides.length
    );
  };

  const slide = slides[currentSlide];

  return (
    <section
      className="hero-slider"
      aria-label="ShopEase featured collections"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        key={currentSlide}
        className="hero-slide"
        style={{
          backgroundImage: `url("${slide.image}")`,
        }}
      >
        <div className="hero-overlay" />

        <div className="hero-content">
          <h1>{slide.title}</h1>

          <p>{slide.description}</p>

          <a href="#products" className="hero-shop-btn">
            Shop Now
          </a>
        </div>
      </div>

      <button
        type="button"
        className="hero-arrow hero-prev"
        onClick={prevSlide}
        aria-label="Previous slide"
      >
        &#10094;
      </button>

      <button
        type="button"
        className="hero-arrow hero-next"
        onClick={nextSlide}
        aria-label="Next slide"
      >
        &#10095;
      </button>

      <div className="hero-dots">
        {slides.map((_, index) => (
          <button
            type="button"
            key={index}
            className={`hero-dot ${
              index === currentSlide ? "active" : ""
            }`}
            onClick={() => setCurrentSlide(index)}
            aria-label={`Go to slide ${index + 1}`}
            aria-current={index === currentSlide}
          />
        ))}
      </div>
    </section>
  );
}

export default Hero;