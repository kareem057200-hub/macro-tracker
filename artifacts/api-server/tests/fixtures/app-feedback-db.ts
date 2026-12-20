type FeedbackRow = {
  id: number;
  message: string;
  platform: string;
  appVersion: string;
  createdAt: Date;
};

const rows: FeedbackRow[] = [];
let nextId = 1;

export const appFeedbackTable = {
  id: { name: "id" },
  message: { name: "message" },
  platform: { name: "platform" },
  appVersion: { name: "appVersion" },
  createdAt: { name: "createdAt" },
};

export const db = {
  insert: () => ({
    values: (input: Omit<FeedbackRow, "id" | "createdAt">) => ({
      returning: async () => {
        const row = { ...input, id: nextId++, createdAt: new Date(Date.now() + nextId) };
        rows.push(row);
        return [{ id: row.id, createdAt: row.createdAt }];
      },
    }),
  }),
  select: () => ({
    from: () => ({
      orderBy: () => ({
        limit: async (limit: number) => [...rows].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit),
      }),
    }),
  }),
};
