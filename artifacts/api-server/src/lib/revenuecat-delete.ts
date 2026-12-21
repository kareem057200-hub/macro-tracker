import { ReplitConnectors } from "@replit/connectors-sdk";

export async function deleteRevenueCatCustomer(userId: string): Promise<void> {
  const projectId = process.env.REVENUECAT_PROJECT_ID;
  if (!projectId) return;
  const response = await new ReplitConnectors().proxy(
    "revenuecat",
    `/v2/projects/${encodeURIComponent(projectId)}/customers/${encodeURIComponent(userId)}`,
    { method: "DELETE" },
  );
  if (!response.ok && response.status !== 404) {
    throw new Error(`RevenueCat delete failed (${response.status})`);
  }
}
