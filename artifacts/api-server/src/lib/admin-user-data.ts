type AdminUserEmailData = {
  emailAddresses?: unknown;
  primaryEmailAddressId?: unknown;
};

export function getAdminUserEmail(user: AdminUserEmailData): string {
  const addresses = Array.isArray(user.emailAddresses) ? user.emailAddresses : [];
  const primaryId = user.primaryEmailAddressId;
  const isEmailAddress = (value: unknown): value is { id?: unknown; emailAddress: string } =>
    !!value &&
    typeof value === "object" &&
    "emailAddress" in value &&
    typeof value.emailAddress === "string";

  const primary = addresses.find((address: unknown) =>
    isEmailAddress(address) && address.id === primaryId,
  );
  if (isEmailAddress(primary)) return primary.emailAddress;

  const firstAvailable = addresses.find(isEmailAddress);
  return isEmailAddress(firstAvailable) ? firstAvailable.emailAddress : "";
}

export function toIsoTimestamp(value: unknown): string | null {
  if (!(value instanceof Date) && typeof value !== "string" && typeof value !== "number") {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}
