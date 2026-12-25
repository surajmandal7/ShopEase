const mongoose = require("mongoose");
const Product = require("./models/Product");
require("dotenv").config();

const products = [
  {
    name: "Wireless Headphones",
    price: 1999,
    category: "Electronics",
    image: "/images/headphones.jpg",
    description: "Wireless Bluetooth headphones with clear sound.",
    stock: 25
  },
  {
    name: "Smartwatch",
    price: 2499,
    category: "Electronics",
    image: "/images/smartwatch.jpg",
    description: "Smartwatch with fitness and activity tracking.",
    stock: 20
  },
  {
    name: "Running Shoes",
    price: 1499,
    category: "Footwear",
    image: "/images/shoes.jpg",
    description: "Comfortable and lightweight running shoes.",
    stock: 30
  },
  {
    name: "Casual Backpack",
    price: 999,
    category: "Accessories",
    image: "/images/backpack.jpg",
    description: "Stylish backpack for everyday use.",
    stock: 15
  }
];

async function seedProducts() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    for (const product of products) {
      const exists = await Product.findOne({ name: product.name });

      if (!exists) {
        await Product.create(product);
      }
    }

    console.log("Products inserted successfully!");
  } catch (error) {
    console.error(error.message);
  } finally {
    await mongoose.disconnect();
  }
}

seedProducts();