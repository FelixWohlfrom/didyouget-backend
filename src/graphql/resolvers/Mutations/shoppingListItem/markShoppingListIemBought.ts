import { ListItem } from "../../../../db/model/ListItem";
import { accessibleItem, ListContext } from "../../shoppingListAccess";

export const markShoppingListItemBought = async (
    _parent: object,
    args: { input: { shoppingListItemId: string | number, bought: boolean } },
    context: ListContext,
) => {
    const shoppingListItemId = args.input.shoppingListItemId;
    let bought = args.input.bought;

    bought ??= true;

    const listItem = await accessibleItem(context, shoppingListItemId);
    if (!listItem) {
        return {
            success: false,
            failureMessage: "Unknown list item",
        };
    }

    listItem.bought = bought;
    await context.db.getRepository(ListItem).save(listItem);

    return { success: true };
};
