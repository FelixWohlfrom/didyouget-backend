import { ShoppingList } from "../../../../db/model/Shoppinglist";
import { accessibleList, ListContext } from "../../shoppingListAccess";

export const renameShoppingList = async (
    _parent: object,
    args: { input: { id: string | number, name: string } },
    context: ListContext,
) => {
    const { id, name } = args.input;

    const list = await accessibleList(context, id);
    if (!list) {
        return {
            success: false,
            failureMessage: "Unknown list",
        };
    }

    await context.db.getRepository(ShoppingList).update(list.id, { name });

    return {
        success: true,
    };
};
