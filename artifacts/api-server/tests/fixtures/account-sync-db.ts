import { accountFavoritesTable } from "../../../../lib/db/src/schema/account-favorites";
import { accountSyncTable } from "../../../../lib/db/src/schema/account-sync";

export { accountFavoritesTable, accountSyncTable };

type SyncRecord = {
  userId: string;
  snapshot: Record<string, unknown>;
  updatedAt: Date;
};

let record: SyncRecord | undefined;
const clone = () => record ? [{
  ...record,
  snapshot: structuredClone(record.snapshot),
  updatedAt: new Date(record.updatedAt),
}] : [];

export const db = {
  select: () => ({
    from: () => ({
      where: () => ({
        limit: async () => clone(),
        for: async () => clone(),
      }),
    }),
  }),
  insert: () => ({
    values: (values: SyncRecord) => ({
      onConflictDoNothing: () => ({
        returning: async () => {
          if (record) return [];
          record = {
            ...values,
            snapshot: structuredClone(values.snapshot),
            updatedAt: new Date(values.updatedAt),
          };
          return clone();
        },
      }),
    }),
  }),
  update: () => ({
    set: (values: Partial<SyncRecord>) => ({
      where: () => ({
        returning: async () => {
          if (!record) return [];
          record = {
            ...record,
            ...values,
            snapshot: structuredClone(values.snapshot ?? record.snapshot),
            updatedAt: new Date(values.updatedAt ?? record.updatedAt),
          };
          return clone();
        },
      }),
    }),
  }),
  transaction: async <T>(callback: (tx: typeof db) => Promise<T>) => callback(db),
};
