import type { Request } from "express";

export const deleteUserCalls: string[] = [];
export let failClerkDeletion = false;

export function resetAccountDeleteAuth() {
  deleteUserCalls.length = 0;
  failClerkDeletion = false;
}

export function failNextClerkDeletion() {
  failClerkDeletion = true;
}

export function getAuth(req: Request) {
  return { userId: req.header("x-test-user") ?? null };
}

export const clerkClient = {
  users: {
    deleteUser: async (userId: string) => {
      if (failClerkDeletion) throw new Error("test Clerk failure");
      deleteUserCalls.push(userId);
    },
  },
};
