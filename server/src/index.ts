import "dotenv/config";
import { createApp } from "./api/server.ts";

const port = Number(process.env.PORT ?? 3000);

if (!process.env.ADMIN_API_KEY) {
  console.error("ADMIN_API_KEY environment variable is required");
  process.exit(1);
}

const app = createApp();

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
