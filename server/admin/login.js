const crypto = require("crypto");
const { getBody } = require("../_lib/body");
const { setAdminCookie } = require("../_lib/auth");
const { logActivity } = require("../_lib/activity");

// Constant-time comparison so response timing never leaks the password.
const same = (a, b) =>
  crypto.timingSafeEqual(
    crypto.createHash("sha256").update(String(a)).digest(),
    crypto.createHash("sha256").update(String(b)).digest()
  );

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const { password } = await getBody(req);
  const expected = process.env.ADMIN_PASSWORD;

  if (!expected) {
    res.status(500).json({ error: "ADMIN_PASSWORD is not set on the server" });
    return;
  }
  if (!same(password ?? "", expected)) {
    await new Promise((r) => setTimeout(r, 800)); // slows down guessing
    await logActivity({ username: "(admin)" }, "ADMIN_LOGIN_FAILED", "wrong password");
    res.status(401).json({ error: "Incorrect password" });
    return;
  }

  setAdminCookie(res);
  await logActivity({ username: "(admin)" }, "ADMIN_LOGIN", "signed in");
  res.status(200).json({ ok: true });
};
