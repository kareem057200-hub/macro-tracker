import { PgDialect } from "drizzle-orm/pg-core";
export { appContentTable } from "../../../../lib/db/src/schema/app-content";

let row: any;
const clone = () => row ? [{ ...row }] : [];
export const db = {
  select: () => ({ from: () => ({ where: async () => clone() }) }),
  insert: () => ({
    values: (values: any) => ({
      onConflictDoNothing: () => ({
        returning: async () => {
          if (row) return [];
          row = { ...values };
          return clone();
        },
      }),
    }),
  }),
  update: () => ({
    set: (values: any) => ({
      where: (condition: any) => ({
        returning: async () => {
          const query = new PgDialect().sqlToQuery(condition);
          if (!row || query.params[0] !== 1 || query.params[1] !== row.revision) return [];
          row = { ...row, ...values };
          return clone();
        },
      }),
    }),
  }),
};
