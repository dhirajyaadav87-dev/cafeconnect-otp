const express = require("express");
const cors = require("cors");
const { Resend } = require("resend");

const app = express();
app.use(cors());
app.use(express.json());

const resend = new Resend(process.env.RESEND_API_KEY);
const otpStore = new Map();

app.get("/", (req, res) => {
  res.json({ ok: true, service: "cafeconnect-otp" });
});

app.post("/send-otp", async (req, res) => {
  try {
    const email = (req.body.email || "").trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ error: "Email required" });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore.set(email, {
      otp,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    const { data, error } = await resend.emails.send({
      from: "CafeConnect <onboarding@resend.dev>",
      to: [email],
      subject: "Your CafeConnect OTP Code",
      html: `
        <div style="font-family: sans-serif; padding: 20px; background: #1e1612; color: #f5e6d3; border-radius: 10px;">
          <h2 style="color: #d4a359; margin-top: 0;">CafeConnect Verification</h2>
          <p>Hajurko login/signup OTP code yo ho:</p>
          <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #d4a359; margin: 16px 0;">
            ${otp}
          </div>
          <p style="font-size: 12px; color: #bfa893;">Yo code 5 minute samma matra valid huncha.</p>
        </div>
      `,
    });

    if (error) {
      console.error("Resend error:", error);
      return res.status(500).json({ error: error.message });
    }

    return res.json({ success: true, message: "OTP sent successfully", id: data?.id });
  } catch (err) {
    console.error("Send OTP error:", err);
    return res.status(500).json({ error: "Failed to send OTP" });
  }
});

app.post("/verify-otp", (req, res) => {
  const email = (req.body.email || "").trim().toLowerCase();
  const otp = (req.body.otp || "").toString().trim();

  const record = otpStore.get(email);
  if (!record) return res.status(400).json({ error: "OTP not found or expired" });
  if (Date.now() > record.expiresAt) {
    otpStore.delete(email);
    return res.status(400).json({ error: "OTP expired" });
  }
  if (record.otp !== otp) return res.status(400).json({ error: "Invalid OTP" });

  otpStore.delete(email);
  return res.json({ success: true, message: "OTP verified" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`CafeConnect OTP server running on port ${PORT}`);
});
