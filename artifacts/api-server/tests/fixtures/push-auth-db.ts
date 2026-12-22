export { pushDevicesTable } from "../../../../lib/db/src/schema/push-devices";

export const pushWrites: Array<Record<string, unknown>> = [];
export const pushDeletes: unknown[] = [];

export const db = {
  insert: () => ({
    values: (values: Record<string, unknown>) => ({
      onConflictDoUpdate: async () => {
        pushWrites.push(values);
      },
    }),
  }),
  delete: () => ({
    where: async (condition: unknown) => {
      pushDeletes.push(condition);
    },
  }),
};
