import { ListItem } from "../../../../db/model/ListItem";
import { accessibleItem, ListContext } from "../../shoppingListAccess";

export const updateShoppingListItem = async (
    _parent: object,
    args: {
        input: {
            shoppingListItemId: string | number
            newValue: string
            bought: boolean
        }
    },
    context: ListContext,
) => {
    const { shoppingListItemId, newValue, bought } = args.input;

    const listItem = await accessibleItem(context, shoppingListItemId);
    if (!listItem) {
        return {
            success: false,
            failureMessage: "Unknown list item",
        };
    }

    listItem.value = newValue;
    if (bought !== undefined) {
        listItem.bought = bought;
    }
    await context.db.getRepository(ListItem).save(listItem);

    return { success: true };
};
