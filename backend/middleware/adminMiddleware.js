const User = require("../models/User");

async function adminMiddleware(req, res, next) {
    try {
        if (!req.userId) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        const user = await User.findById(req.userId)
            .select("role")
            .lean();

        if (!user || user.role !== "admin") {
            return res.status(403).json({
                message: "Admin access required"
            });
        }

        next();

    } catch (error) {
        res.status(500).json({
            message: "Failed to verify admin access"
        });
    }
}

module.exports = adminMiddleware;