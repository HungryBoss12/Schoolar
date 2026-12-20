const [origin, email] = process.argv.slice(2);
const key = process.env.ADMIN_SETUP_TOKEN;
if (!origin || !email || !key || key.length < 32)
  throw Error(
    "Set ADMIN_SETUP_TOKEN and provide the Worker HTTPS origin and registered staff email.",
  );
const url = new URL(origin);
if (url.origin !== origin || url.protocol !== "https:")
  throw Error("Expected an HTTPS origin without a path.");
const result = await fetch(origin + "/api/admin", {
  method: "POST",
  redirect: "error",
  headers: { Authorization: "Bearer " + key },
  body: email,
});
if (!result.ok) throw Error("Admin setup failed with HTTP " + result.status);
console.log("Administrator access enabled. Refresh the dashboard.");
