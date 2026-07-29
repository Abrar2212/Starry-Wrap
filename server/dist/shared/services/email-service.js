export function generateOTPCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}
export async function sendVerificationEmail(toEmail, userName, code) {
    console.log(`\n==================================================`);
    console.log(`✉️  EMAIL VERIFICATION CODE FOR ${toEmail}: [ ${code} ]`);
    console.log(`==================================================\n`);
    const apiKey = process.env.RESEND_API_KEY || 're_TCqrZVbA_3JC2zkm17xSbthy1J9RYoYoZ';
    const fromAddr = process.env.RESEND_FROM || 'Starry Wrap <onboarding@resend.dev>';
    try {
        const res = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                from: fromAddr,
                to: [toEmail],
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
            }),
        });
        if (res.ok) {
            console.log(`✅ Verification email sent successfully to ${toEmail} via Resend HTTP API!`);
            return true;
        }
        else {
            const errText = await res.text();
            console.error(`⚠️ Resend API failed (${res.status}):`, errText);
            return false;
        }
    }
    catch (err) {
        console.error(`⚠️ Resend API error:`, err?.message || err);
        return false;
    }
}
