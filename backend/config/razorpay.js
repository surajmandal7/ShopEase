const Razorpay = require("razorpay");
require("dotenv").config();

const keyId = process.env.RAZORPAY_KEY_ID;
const keySecret = process.env.RAZORPAY_KEY_SECRET;

if (!keyId || !keySecret) {
  throw new Error("Razorpay API keys are missing");
}

if (!keyId.startsWith("rzp_test_")) {
  throw new Error("Please use Razorpay Test Mode keys");
}

const razorpay = new Razorpay({
  key_id: keyId,
  key_secret: keySecret
});

module.exports = razorpay;