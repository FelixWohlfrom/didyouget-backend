import { accessibleLists, ListContext } from "../../shoppingListAccess";

export const shoppingLists = async (
    _parent: object,
    _args: object,
    context: ListContext,
) => {
    return accessibleLists(context)
        .leftJoinAndSelect("list.listItems", "item")
        .leftJoin("list.sharedWith", "recipient")
        .addSelect(["recipient.id", "recipient.username"])
        .orderBy("list.id", "ASC")
        .addOrderBy("item.id", "ASC")
        .addOrderBy("recipient.id", "ASC")
        .getMany();
};
