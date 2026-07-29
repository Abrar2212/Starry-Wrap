import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { pool } from '../../infrastructure/database/mysql.js';
import { AppError } from '../../shared/errors/AppError.js';
import { generateOTPCode, sendVerificationEmail } from '../../shared/services/email-service.js';
const signupSchema = z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: z.string().trim().email('Invalid email address').max(255),
    password: z.string().min(6, 'Password must be at least 6 characters'),
});
const loginSchema = z.object({
    email: z.string().trim().email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
});
const verifySchema = z.object({
    email: z.string().trim().email('Invalid email address'),
    code: z.string().trim().length(6, 'Verification code must be 6 digits'),
});
const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'starry-wrap-access-secret-key-2026';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'starry-wrap-refresh-secret-key-2026';
const isProduction = process.env.NODE_ENV === 'production';
const COOKIE_OPTIONS = {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};
async function generateAndStoreTokens(userId, name, email, role, isEmailVerified, res) {
    const userPayload = { id: userId, name, email, role, isEmailVerified };
    const accessToken = jwt.sign(userPayload, JWT_ACCESS_SECRET, { expiresIn: '15m' });
    const refreshToken = jwt.sign({ id: userId }, JWT_REFRESH_SECRET, { expiresIn: '7d' });
    const refreshTokenHash = await bcrypt.hash(refreshToken, 10);
    await pool.query('UPDATE users SET refresh_token_hash = ? WHERE id = ?', [refreshTokenHash, userId]);
    res.cookie('refresh_token', refreshToken, COOKIE_OPTIONS);
    return { accessToken, user: userPayload };
}
export const authRouter = Router();
authRouter.post('/signup', async (req, res, next) => {
    try {
        const input = signupSchema.parse(req.body);
        const emailLower = input.email.toLowerCase();
        const [existing] = await pool.query('SELECT id, is_email_verified FROM users WHERE email = ?', [emailLower]);
        if (existing.length > 0) {
            if (existing[0].is_email_verified) {
                throw new AppError('An account with this email already exists', 400);
            }
        }
        const hashedPassword = await bcrypt.hash(input.password, 10);
        const otpCode = generateOTPCode();
        const id = existing[0]?.id || randomUUID();
        if (existing.length > 0) {
            await pool.query('UPDATE users SET name = ?, password = ?, verification_code = ?, verification_expires_at = DATE_ADD(NOW(), INTERVAL 15 MINUTE) WHERE id = ?', [input.name, hashedPassword, otpCode, id]);
        }
        else {
            await pool.query('INSERT INTO users (id, name, email, password, role, is_email_verified, verification_code, verification_expires_at) VALUES (?, ?, ?, ?, ?, FALSE, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))', [id, input.name, emailLower, hashedPassword, 'ADMIN', otpCode]);
        }
        const emailSent = await sendVerificationEmail(emailLower, input.name, otpCode);
        res.status(201).json({
            message: emailSent
                ? 'Account created! Please check your email for the 6-digit verification code.'
                : 'Account created! Enter the 6-digit verification code below to verify your account.',
            requiresVerification: true,
            email: emailLower,
            devCode: otpCode,
        });
    }
    catch (error) {
        next(error);
    }
});
authRouter.post('/verify-email', async (req, res, next) => {
    try {
        const input = verifySchema.parse(req.body);
        const emailLower = input.email.toLowerCase();
        const [rows] = await pool.query('SELECT * FROM users WHERE email = ? AND verification_code = ? AND (verification_expires_at IS NULL OR verification_expires_at > NOW())', [emailLower, input.code]);
        const userRow = rows[0];
        if (!userRow) {
            throw new AppError('Invalid or expired verification code', 400);
        }
        await pool.query('UPDATE users SET is_email_verified = TRUE, verification_code = NULL, verification_expires_at = NULL WHERE id = ?', [userRow.id]);
        const { accessToken, user } = await generateAndStoreTokens(userRow.id, userRow.name, userRow.email, userRow.role, true, res);
        res.json({
            message: 'Email verified successfully!',
            accessToken,
            user,
        });
    }
    catch (error) {
        next(error);
    }
});
authRouter.post('/resend-code', async (req, res, next) => {
    try {
        const { email } = req.body;
        if (!email)
            throw new AppError('Email is required', 400);
        const emailLower = String(email).toLowerCase().trim();
        const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [emailLower]);
        const userRow = rows[0];
        if (!userRow) {
            throw new AppError('Account not found', 404);
        }
        if (userRow.is_email_verified) {
            return res.json({ message: 'Email is already verified' });
        }
        const otpCode = generateOTPCode();
        await pool.query('UPDATE users SET verification_code = ?, verification_expires_at = DATE_ADD(NOW(), INTERVAL 15 MINUTE) WHERE id = ?', [otpCode, userRow.id]);
        const emailSent = await sendVerificationEmail(emailLower, userRow.name, otpCode);
        res.json({
            message: emailSent
                ? 'A new 6-digit verification code has been sent to your email.'
                : 'Verification code regenerated! Enter the code below.',
            devCode: otpCode,
        });
    }
    catch (error) {
        next(error);
    }
});
authRouter.post('/login', async (req, res, next) => {
    try {
        const input = loginSchema.parse(req.body);
        const emailLower = input.email.toLowerCase();
        const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [emailLower]);
        const userRow = rows[0];
        if (!userRow) {
            throw new AppError('Invalid email or password', 401);
        }
        const isMatch = await bcrypt.compare(input.password, userRow.password);
        if (!isMatch) {
            throw new AppError('Invalid email or password', 401);
        }
        if (!userRow.is_email_verified) {
            const otpCode = generateOTPCode();
            await pool.query('UPDATE users SET verification_code = ?, verification_expires_at = DATE_ADD(NOW(), INTERVAL 15 MINUTE) WHERE id = ?', [otpCode, userRow.id]);
            void sendVerificationEmail(emailLower, userRow.name, otpCode);
            return res.status(403).json({
                message: 'Your email address is not verified yet. A 6-digit code has been sent to your email.',
                requiresVerification: true,
                email: emailLower,
                ...(process.env.SHOW_DEV_OTP === 'true' || process.env.NODE_ENV !== 'production' ? { devCode: otpCode } : {}),
            });
        }
        const { accessToken, user } = await generateAndStoreTokens(userRow.id, userRow.name, userRow.email, userRow.role, true, res);
        res.json({
            message: 'Login successful',
            accessToken,
            user,
        });
    }
    catch (error) {
        next(error);
    }
});
authRouter.post('/refresh', async (req, res, next) => {
    try {
        const refreshToken = req.cookies.refresh_token;
        if (!refreshToken) {
            throw new AppError('Refresh token missing', 401);
        }
        let decoded;
        try {
            decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET);
        }
        catch {
            throw new AppError('Invalid or expired refresh token', 401);
        }
        const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [decoded.id]);
        const userRow = rows[0];
        if (!userRow || !userRow.refresh_token_hash) {
            throw new AppError('Invalid refresh session', 401);
        }
        const isMatch = await bcrypt.compare(refreshToken, userRow.refresh_token_hash);
        if (!isMatch) {
            throw new AppError('Refresh token invalid', 401);
        }
        const { accessToken, user } = await generateAndStoreTokens(userRow.id, userRow.name, userRow.email, userRow.role, Boolean(userRow.is_email_verified), res);
        res.json({
            accessToken,
            user,
        });
    }
    catch (error) {
        res.clearCookie('refresh_token', COOKIE_OPTIONS);
        next(error);
    }
});
authRouter.post('/logout', async (req, res, next) => {
    try {
        const refreshToken = req.cookies.refresh_token;
        if (refreshToken) {
            try {
                const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET);
                await pool.query('UPDATE users SET refresh_token_hash = NULL WHERE id = ?', [decoded.id]);
            }
            catch {
                // Ignore verify errors during logout
            }
        }
        res.clearCookie('refresh_token', COOKIE_OPTIONS);
        res.json({ message: 'Logged out successfully' });
    }
    catch (error) {
        next(error);
    }
});
authRouter.get('/me', async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            throw new AppError('Unauthorized', 401);
        }
        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, JWT_ACCESS_SECRET);
        const [rows] = await pool.query('SELECT id, name, email, role, is_email_verified FROM users WHERE id = ?', [decoded.id]);
        const userRow = rows[0];
        if (!userRow) {
            throw new AppError('User not found', 404);
        }
        res.json({ user: { id: userRow.id, name: userRow.name, email: userRow.email, role: userRow.role, isEmailVerified: Boolean(userRow.is_email_verified) } });
    }
    catch {
        next(new AppError('Invalid or expired access token', 401));
    }
});
