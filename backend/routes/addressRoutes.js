const express = require("express");
const Address = require("../models/Address");

const router = express.Router();

const ADDRESS_FIELDS = [
    "fullName",
    "phone",
    "address",
    "city",
    "state",
    "pincode"
];


// Validate shipping address
function validateAddress(body = {}) {

    const address = {};

    for (const field of ADDRESS_FIELDS) {

        const value = body[field];

        if (
            typeof value !== "string" ||
            !value.trim() ||
            value.trim().length > 250
        ) {
            return {
                error: `Invalid or missing ${field}`
            };
        }

        address[field] = value.trim();
    }

    if (!/^\d{10}$/.test(address.phone)) {
        return {
            error: "Enter a valid 10-digit phone number"
        };
    }

    if (!/^[1-9][0-9]{5}$/.test(address.pincode)) {
        return {
            error: "Enter a valid PIN code"
        };
    }

    const label = body.label ?? "Home";

    if (!["Home", "Work", "Other"].includes(label)) {
        return {
            error: "Invalid address label"
        };
    }

    address.label = label;
    address.country = "India";

    return { address };
}


// Prepare addresses for frontend
function formatAddresses(addressBook) {

    if (!addressBook) return [];

    return addressBook.addresses.map((address) => ({
        ...address.toObject(),

        isDefault:
            address._id.equals(addressBook.defaultAddressId)
    }));
}


// Validate address ID
function validId(id) {
    return /^[a-f0-9]{24}$/i.test(id);
}


// Handle database errors
function handleError(res, error) {

    if (
        error.name === "VersionError" ||
        error.code === 11000
    ) {
        return res.status(409).json({
            message: "Addresses changed. Refresh and try again."
        });
    }

    if (error.name === "ValidationError") {
        return res.status(400).json({
            message: "Invalid address information"
        });
    }

    return res.status(500).json({
        message: "Unable to process address request"
    });
}


// 1. GET ALL SAVED ADDRESSES

router.get("/", async (req, res) => {

    try {

        const addressBook = await Address.findOne({
            user: req.userId
        });

        res.set("Cache-Control", "no-store");

        res.status(200).json({
            addresses: formatAddresses(addressBook)
        });

    } catch (error) {
        handleError(res, error);
    }

});


// 2. ADD NEW ADDRESS

router.post("/", async (req, res) => {

    try {

        const body = req.body || {};
        const result = validateAddress(body);

        if (result.error) {
            return res.status(400).json({
                message: result.error
            });
        }

        let addressBook = await Address.findOne({
            user: req.userId
        });

        if (!addressBook) {

            addressBook = new Address({
                user: req.userId,
                addresses: []
            });

        }

        if (addressBook.addresses.length >= 10) {
            return res.status(400).json({
                message: "Maximum 10 saved addresses allowed"
            });
        }

        addressBook.addresses.push(result.address);

        const newAddress =
            addressBook.addresses[
                addressBook.addresses.length - 1
            ];

        if (
            addressBook.addresses.length === 1 ||
            body.isDefault === true
        ) {
            addressBook.defaultAddressId = newAddress._id;
        }

        await addressBook.save();

        res.status(201).json({
            message: "Address added successfully",
            addresses: formatAddresses(addressBook)
        });

    } catch (error) {
        handleError(res, error);
    }

});


// 3. UPDATE SAVED ADDRESS

router.patch("/:id", async (req, res) => {

    try {

        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid address ID"
            });
        }

        const body = req.body || {};
        const result = validateAddress(body);

        if (result.error) {
            return res.status(400).json({
                message: result.error
            });
        }

        const addressBook = await Address.findOne({
            user: req.userId
        });

        const address =
            addressBook?.addresses.id(req.params.id);

        if (!address) {
            return res.status(404).json({
                message: "Address not found"
            });
        }

        address.set(result.address);

        if (body.isDefault === true) {
            addressBook.defaultAddressId = address._id;
        }

        await addressBook.save();

        res.status(200).json({
            message: "Address updated successfully",
            addresses: formatAddresses(addressBook)
        });

    } catch (error) {
        handleError(res, error);
    }

});


// 4. DELETE SAVED ADDRESS

router.delete("/:id", async (req, res) => {

    try {

        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid address ID"
            });
        }

        const addressBook = await Address.findOne({
            user: req.userId
        });

        const address =
            addressBook?.addresses.id(req.params.id);

        if (!address) {
            return res.status(404).json({
                message: "Address not found"
            });
        }

        const wasDefault =
            address._id.equals(addressBook.defaultAddressId);

        addressBook.addresses.pull(address._id);

        if (wasDefault) {

            addressBook.defaultAddressId =
                addressBook.addresses.length > 0
                    ? addressBook.addresses[0]._id
                    : null;

        }

        await addressBook.save();

        res.status(200).json({
            message: "Address deleted successfully",
            addresses: formatAddresses(addressBook)
        });

    } catch (error) {
        handleError(res, error);
    }

});


// 5. SET DEFAULT ADDRESS

router.patch("/:id/default", async (req, res) => {

    try {

        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid address ID"
            });
        }

        const addressBook = await Address.findOne({
            user: req.userId
        });

        const address =
            addressBook?.addresses.id(req.params.id);

        if (!address) {
            return res.status(404).json({
                message: "Address not found"
            });
        }

        addressBook.defaultAddressId = address._id;

        await addressBook.save();

        res.status(200).json({
            message: "Default address updated successfully",
            addresses: formatAddresses(addressBook)
        });

    } catch (error) {
        handleError(res, error);
    }

});

module.exports = router;
