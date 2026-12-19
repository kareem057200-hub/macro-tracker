export function eq(column: { name: string }, value: string) {
  return { column: column.name, value };
}
