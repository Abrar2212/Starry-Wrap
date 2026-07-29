export function generateOTPCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}
export async function sendVerificationEmail(toEmail, userName, code) {
    console.log(`\n==================================================`);
    console.log(`✉️  EMAIL VERIFICATION CODE FOR ${toEmail}: [ ${code} ]`);
    console.log(`==================================================\n`);
    const apiKey = (process.env.BREVO_API_KEY || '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').trim();
    const senderEmail = (process.env.BREVO_SENDER_EMAIL || 'starrywrap.inventory@gmail.com').trim();
    const senderName = (process.env.BREVO_SENDER_NAME || 'Starry Wrap').trim();
    if (!apiKey) {
        console.warn(`⚠️ Brevo API Key (BREVO_API_KEY) is missing in environment variables. Code for ${toEmail}: ${code}`);
        return false;
    }
    try {
        const res = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
                'api-key': apiKey,
                'accept': 'application/json',
                'content-type': 'application/json',
            },
            body: JSON.stringify({
                sender: {
                    name: senderName,
                    email: senderEmail,
                },
                to: [
                    {
                        email: toEmail,
                        name: userName || 'Valued User',
                    },
                ],
                subject: `[${code}] Verify your Starry Wrap account`,
                htmlContent: `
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
            console.log(`✅ Verification email sent successfully to ${toEmail} via Brevo API!`);
            return true;
        }
        else {
            const errText = await res.text();
            console.error(`⚠️ Brevo API failed (${res.status}):`, errText);
            return false;
        }
    }
    catch (err) {
        console.error(`⚠️ Brevo API error:`, err?.message || err);
        return false;
    }
}
