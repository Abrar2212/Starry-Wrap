import nodemailer from 'nodemailer'

function getTransporter() {
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT) || 465;
  const user = process.env.SMTP_USER || "";
  const pass = (process.env.SMTP_PASS || "").replace(/\s+/g, "");

  if (!user || !pass) return null;

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass,
    },

    // Timeouts
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 10000,

    tls: {
      rejectUnauthorized: false,
    },
  });
}

export function generateOTPCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}
console.log("About to call sendVerificationEmail");
export async function sendVerificationEmail(toEmail: string, userName: string, code: string): Promise<boolean> {
 console.log("sendVerificationEmail returned");
 
  console.log(`\n==================================================`)
  console.log(`✉️  EMAIL VERIFICATION CODE FOR ${toEmail}: [ ${code} ]`)
  console.log(`==================================================\n`)

  const transporter = getTransporter()

  if (!transporter) {
    console.log(`[Dev Console Fallback] SMTP_USER not specified in .env. Verification code logged above.`)
    return true
  }

  try {
    const fromAddr = process.env.SMTP_FROM || `"Starry Wrap System" <${process.env.SMTP_USER}>`
    console.log("Verifying SMTP...");
    await transporter.verify();
    console.log("SMTP verified!");
    
    console.log("Before sendMail");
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
    })
    console.log("After sendMail");
    console.log(`✅ Verification email sent successfully to ${toEmail} via Gmail SMTP!`)
    return true
  } catch (error) {
    console.error('⚠️ Failed to send verification email via SMTP:', error)
    return false
  }
}
