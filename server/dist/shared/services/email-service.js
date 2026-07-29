import nodemailer from 'nodemailer';
function createTransporter(port) {
    const host = process.env.SMTP_HOST || 'smtp.gmail.com';
    const user = process.env.SMTP_USER || '';
    const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
    if (!user || !pass)
        return null;
    const isSecure = port === 465;
    return nodemailer.createTransport({
        host,
        port,
        secure: isSecure,
        auth: {
            user,
            pass,
        },
        connectionTimeout: 7000,
        greetingTimeout: 7000,
        socketTimeout: 7000,
        tls: {
            rejectUnauthorized: false,
        },
    });
}
export function generateOTPCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}
export async function sendVerificationEmail(toEmail, userName, code) {
    console.log(`\n==================================================`);
    console.log(`✉️  EMAIL VERIFICATION CODE FOR ${toEmail}: [ ${code} ]`);
    console.log(`==================================================\n`);
    const user = process.env.SMTP_USER || '';
    const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
    if (!user || !pass) {
        console.log(`[Dev Console Fallback] SMTP_USER or SMTP_PASS not specified in environment. Code logged above.`);
        return true;
    }
    const primaryPort = Number(process.env.SMTP_PORT) || 587;
    const secondaryPort = primaryPort === 465 ? 587 : 465;
    const portsToTry = [primaryPort, secondaryPort];
    for (const port of portsToTry) {
        const transporter = createTransporter(port);
        if (!transporter)
            continue;
        try {
            const fromAddr = process.env.SMTP_FROM || `"Starry Wrap System" <${user}>`;
            await transporter.sendMail({
                from: fromAddr,
                to: toEmail,
                subject: `[${code}] Verify your Starry Wrap account`,
                html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #fff8f5; border-radius: 16px; color: #221a14; border: 1px solid rgba(129, 117, 110, 0.2);">
          <h2 style="color: #26170c; margin-top: 0;">Starry Wrap Account Verification</h2>
          <p>Hi <strong>${userName}</strong>,</p>
          <p>Thank you for registering. Please enter the 6-digit verification code below to confirm your account:</p>
          <div style="background: #fbebe1; text-align: center; padding: 18px; border-radius: 14px; font-size: 2.2rem; font-weight: bold; letter-spacing: 8px; color: #7b5455; margin: 20px 0; border: 1px solid rgba(123, 84, 85, 0.3);">
            ${code}
          </div>
          <p style="font-size: 0.85rem; color: #81756e; margin-bottom: 0;">This code will expire in 15 minutes. If you did not request this, please ignore this email.</p>
        </div>
      `,
            });
            console.log(`✅ Verification email sent successfully to ${toEmail} via SMTP (port ${port})!`);
            return true;
        }
        catch (error) {
            console.error(`⚠️ Failed to send verification email via SMTP on port ${port}:`, error?.message || error);
        }
    }
    return false;
}
