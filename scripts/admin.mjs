import { DatabaseSync } from "node:sqlite";
const db = new DatabaseSync(process.env.SCHOOLAR_DB || "data/schoolar.db");
if (
  !db
    .prepare("UPDATE users SET admin=1 WHERE email=?")
    .run(process.argv[2]?.trim().toLowerCase() || "").changes
)
  throw Error("Register the account first.");
console.log("Administrator access enabled. Refresh the dashboard.");
