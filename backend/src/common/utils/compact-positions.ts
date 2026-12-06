type PositionedItem = { id: string; position: number };

export async function compactPositions(
  items: PositionedItem[],
  updatePosition: (id: string, position: number) => Promise<unknown>,
) {
  for (const [position, item] of items.entries()) {
    if (item.position !== position) await updatePosition(item.id, position);
  }
}
