
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import Owner from "../models/Owner.js";

dotenv.config();

const seedOwner = async () => {
    try {
        const { MONGODB_URI, OWNER_EMAIL, OWNER_PASSWORD } = process.env;

        if (!MONGODB_URI || !OWNER_EMAIL || !OWNER_PASSWORD) {
            throw new Error("Required environment variables are missing");
        }

        if (OWNER_PASSWORD.length < 12) {
            throw new Error("Owner password must be at least 12 characters");
        }

        await mongoose.connect(MONGODB_URI);

        const ownerEmail = OWNER_EMAIL.trim().toLowerCase();
        const ownerCount = await Owner.countDocuments();

        if (ownerCount > 1) {
            throw new Error(
                "Multiple owner accounts exist; refusing to guess which account to update"
            );
        }

        const existingOwner = await Owner.findOne();

        if (existingOwner) {
            if (existingOwner.email !== ownerEmail) {
                existingOwner.email = ownerEmail;
                await existingOwner.save();
                console.log("Existing owner email updated successfully.");
            } else {
                console.log("Owner account already exists.");
            }
            return;
        }

        const passwordHash = await bcrypt.hash(OWNER_PASSWORD, 12);

        await Owner.create({
            email: ownerEmail,
            passwordHash
        });

        console.log("Owner account created successfully.");
    } catch (error) {
        console.error("Owner setup failed:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

seedOwner();
