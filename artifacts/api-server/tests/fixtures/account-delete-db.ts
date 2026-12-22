type TestTable = {
  tableName: string;
  userId?: { name: string };
  ownerId?: { name: string };
};

export const accountSyncTable: TestTable = { tableName: "macro_account_sync", userId: { name: "user_id" } };
export const accountFavoritesTable: TestTable = { tableName: "macro_account_favorites", userId: { name: "user_id" } };
export const pushDevicesTable: TestTable = { tableName: "macro_push_devices", userId: { name: "user_id" } };
export const recipeCollectionsTable: TestTable = { tableName: "recipe_collections", ownerId: { name: "owner_id" } };
export const accessGrantsTable: TestTable = { tableName: "macro_access_grants", userId: { name: "user_id" } };
export const aiUsageEventsTable: TestTable = { tableName: "macro_ai_usage_events", userId: { name: "user_id" } };

export const deleteEvents: Array<{ table: string; column: string; value: string }> = [];
export let failTransaction = false;

export function resetAccountDeleteDb() {
  deleteEvents.length = 0;
  failTransaction = false;
}

export function failAccountDeleteTransaction() {
  failTransaction = true;
}

const transaction = {
  delete: (table: TestTable) => ({
    where: async (condition: { column: string; value: string }) => {
      deleteEvents.push({ table: table.tableName, column: condition.column, value: condition.value });
    },
  }),
};

export const db = {
  transaction: async <T>(callback: (tx: typeof transaction) => Promise<T>): Promise<T> => {
    if (failTransaction) throw new Error("test transaction failure");
    return callback(transaction);
  },
};
