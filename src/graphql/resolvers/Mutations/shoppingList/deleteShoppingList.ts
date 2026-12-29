import { ShoppingList } from "../../../../db/model/Shoppinglist";
import { parseId, ListContext } from "../../shoppingListAccess";

export const deleteShoppingList = async (
    _parent: object,
    args: { input: { id: string | number } },
    context: ListContext,
) => {
    const { id } = args.input;

    const listId = parseId(id);
    const result = listId && await context.db.getRepository(ShoppingList)
        .delete({ id: listId, ownerId: context.auth.userid });

    if (!result || !result.affected) {
        return {
            success: false,
            failureMessage: "Unknown list",
        };
    }

    return {
        success: true,
    };
};
