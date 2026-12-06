export interface InventoryItem {
  itemId: number;
  count: number;
  price?: number;
}

export interface ItemGoldResult {
  total: number;
  unknownItemIds: number[];
}

export function sumItemGold(
  items: InventoryItem[],
  totals: ReadonlyMap<number, number>,
): ItemGoldResult {
  let total = 0;
  const unknownItemIds: number[] = [];
  for (const item of items) {
    if (!item.itemId) {
      continue;
    }
    const count = item.count > 0 ? item.count : 1;
    const fromDragon = totals.get(item.itemId);
    if (fromDragon !== undefined) {
      total += fromDragon * count;
      continue;
    }
    unknownItemIds.push(item.itemId);
    if (typeof item.price === "number") {
      total += item.price * count;
    }
  }
  return { total, unknownItemIds };
}
