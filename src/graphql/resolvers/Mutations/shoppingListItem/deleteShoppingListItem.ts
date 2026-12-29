import { ListItem } from "../../../../db/model/ListItem";
import { accessibleItem, ListContext } from "../../shoppingListAccess";

export const deleteShoppingListItem = async (
    _parent: object,
    args: {
        input: {
            shoppingListItemId: string | number
        }
    },
    context: ListContext,
) => {
    const { shoppingListItemId } = args.input;

    const listItem = await accessibleItem(context, shoppingListItemId);
    if (!listItem) {
        return {
            success: false,
            failureMessage: "Unknown list item",
        };
    }

    await context.db.getRepository(ListItem).delete(listItem.id);

    return { success: true };
};
