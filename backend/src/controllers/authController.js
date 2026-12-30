
import Owner from "../models/Owner.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 8 * 60 * 60 * 1000,
    path: "/"
};

export const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const owner = await Owner.findOne({
            email: email.trim().toLowerCase()
        }).select("+passwordHash");

        if (!owner) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const isMatch = await bcrypt.compare(
            password,
            owner.passwordHash
        );

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const token = jwt.sign(
            { ownerId: owner._id },
            process.env.JWT_SECRET,
            { expiresIn: "8h" }
        );

        res.cookie("token", token, cookieOptions);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            owner: {
                email: owner.email
            }
        });
    } catch (error) {
        console.error("Login error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Login failed"
        });
    }
};

export const logout = (req, res) => {
    res.clearCookie("token", {
        ...cookieOptions,
        maxAge: undefined
    });

    return res.status(200).json({
        success: true,
        message: "Logged out successfully"
    });
};

export const getCurrentOwner = async (req, res) => {
    try {
        const owner = await Owner.findById(req.ownerId).select("email");

        if (!owner) {
            return res.status(401).json({
                success: false,
                message: "Owner account not found"
            });
        }

        return res.status(200).json({
            success: true,
            owner
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve owner information"
        });
    }
};
