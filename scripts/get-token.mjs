const [, , email, password] = process.argv;
const key = process.env.FIREBASE_WEB_API_KEY;

if (!key || !email || !password) {
  console.error("Usage: FIREBASE_WEB_API_KEY=... node scripts/get-token.mjs <email> <password>");
  process.exit(1);
}

const res = await fetch(
  `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${key}`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  },
);
const data = await res.json();
if (!res.ok) {
  console.error("Login failed:", data.error?.message);
  process.exit(1);
}
console.log(data.idToken);