import { loadEnvConfig } from "@next/env";
import { anonymizeClosedRequests } from "../src/lib/anonymization";

loadEnvConfig(process.cwd());

async function main(): Promise<void> {
  const count = await anonymizeClosedRequests();
  console.info(`Anonymized ${count} closed request(s).`);
}

main().catch((error: unknown) => {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "unknown";
  console.error("Anonymization failed.", { code });
  process.exitCode = 1;
});
