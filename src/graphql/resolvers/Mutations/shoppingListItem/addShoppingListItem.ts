import { accessibleList, ListContext } from "../../shoppingListAccess";
import { ListItem } from "../../../../db/model/ListItem";

export const addShoppingListItem = async (
    _parent: object,
    args: { input: { shoppingListId: string | number, value: string } },
    context: ListContext,
) => {
    const { shoppingListId, value } = args.input;

    const list = await accessibleList(context, shoppingListId);
    if (!list) {
        return null;
    }

    const newListItem = new ListItem();
    newListItem.listId = list.id;
    newListItem.value = value;

    const result = await context.db.getRepository(ListItem).save(newListItem);

    return result;
};
