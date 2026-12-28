const express = require('express');
const cors = require('cors');
const { Resend } = require('resend');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const resend = new Resend(process.env.RESEND_API_KEY);
const otpStore = new Map();

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'CafeConnect OTP Backend' });
});

app.post('/send-otp', async (req, res) => {
  try {
    const email = req.body && req.body.email ? String(req.body.email).trim().toLowerCase() : '';
    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email is required' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes
    otpStore.set(email, { otp, expiresAt });

    const fromEmail = process.env.SENDER_EMAIL || 'CafeConnect <onboarding@resend.dev>';

    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: email,
      subject: 'Your CafeConnect Verification Code',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; background: #1a120b; color: #f5f5f5; border-radius: 8px;">
          <h2 style="color: #d4a373;">CafeConnect OTP Verification</h2>
          <p>Your one-time verification code is:</p>
          <h1 style="letter-spacing: 6px; color: #ffffff;">${otp}</h1>
          <p>This code will expire in 5 minutes.</p>
        </div>
      `
    });

    if (error) {
      console.error('Resend API error:', error);
      return res.status(400).json({ error: error.message || 'Resend failed to send email' });
    }

    res.json({ success: true, message: 'OTP sent successfully', id: data && data.id ? data.id : undefined });
  } catch (error) {
    console.error('Send OTP error:', error);
    res.status(500).json({ error: error.message || 'Failed to send OTP email' });
  }
});

app.post('/verify-otp', (req, res) => {
  const email = req.body && req.body.email ? String(req.body.email).trim().toLowerCase() : '';
  const otp = req.body && req.body.otp ? String(req.body.otp).trim() : '';

  if (!email || !otp) {
    return res.status(400).json({ error: 'Email and OTP are required' });
  }

  const record = otpStore.get(email);
  if (!record) {
    return res.status(400).json({ error: 'OTP not found or already used' });
  }
  if (Date.now() > record.expiresAt) {
    otpStore.delete(email);
    return res.status(400).json({ error: 'OTP has expired' });
  }
  if (record.otp !== otp) {
    return res.status(400).json({ error: 'Invalid OTP code' });
  }

  otpStore.delete(email);
  res.json({ success: true, message: 'OTP verified successfully' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`CafeConnect OTP Server running on port ${PORT}`);
});
