const mongoose = require("mongoose");

const savedAddressSchema = new mongoose.Schema({

    label: {
        type: String,
        enum: ["Home", "Work", "Other"],
        default: "Home"
    },

    fullName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 250
    },

    phone: {
        type: String,
        required: true,
        trim: true,
        match: /^\d{10}$/
    },

    address: {
        type: String,
        required: true,
        trim: true,
        maxlength: 250
    },

    city: {
        type: String,
        required: true,
        trim: true,
        maxlength: 250
    },

    state: {
        type: String,
        required: true,
        trim: true,
        maxlength: 250
    },

    pincode: {
        type: String,
        required: true,
        match: /^[1-9][0-9]{5}$/
    },

    country: {
        type: String,
        enum: ["India"],
        default: "India"
    }

}, { timestamps: true });


const addressSchema = new mongoose.Schema({

    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true
    },

    addresses: {
        type: [savedAddressSchema],
        default: [],
        validate: {
            validator: (addresses) => addresses.length <= 10,
            message: "Maximum 10 saved addresses allowed"
        }
    },

    defaultAddressId: {
        type: mongoose.Schema.Types.ObjectId,
        default: null
    }

}, {
    timestamps: true,
    optimisticConcurrency: true
});

module.exports = mongoose.model("Address", addressSchema);