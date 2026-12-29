import { ShoppingList } from "../../../../db/model/Shoppinglist";
import { User } from "../../../../db/model/User";
import { accessibleList, ListContext, parseId } from "../../shoppingListAccess";

interface SharingArgs {
    input: { id: string | number, userId: string | number }
}

export async function shareShoppingList(
    _parent: object,
    { input }: SharingArgs,
    { db, auth }: ListContext,
) {
    const id = parseId(input.id);
    const lists = db.getRepository(ShoppingList);
    if (!id || !await lists.existsBy({ id, ownerId: auth.userid })) {
        return { success: false, failureMessage: "Unknown list" };
    }

    const userId = parseId(input.userId);
    if (userId === auth.userid) {
        return { success: false, failureMessage: "Cannot share list with owner" };
    }
    if (!userId || !await db.getRepository(User).existsBy({ id: userId })) {
        return { success: false, failureMessage: "Unknown user" };
    }

    const membership = { id, sharedWith: { id: userId } };
    if (!await lists.existsBy(membership)) {
        try {
            await lists.createQueryBuilder().relation("sharedWith").of(id).add(userId);
        }
        catch (error) {
            // A concurrent request may have inserted the same membership.
            if (!await lists.existsBy(membership)) throw error;
        }
    }
    return { success: true };
}

export async function unshareShoppingList(
    _parent: object,
    { input }: SharingArgs,
    context: ListContext,
) {
    const list = await accessibleList(context, input.id);
    const userId = parseId(input.userId);
    const actor = context.auth.userid;
    if (!list || (list.ownerId !== actor && userId !== actor)) {
        return { success: false, failureMessage: "Unknown list" };
    }

    if (!userId || !await context.db.getRepository(User).existsBy({ id: userId })) {
        return { success: false, failureMessage: "Unknown user" };
    }

    const lists = context.db.getRepository(ShoppingList);
    if (!await lists.existsBy({ id: list.id, sharedWith: { id: userId } })) {
        return { success: false, failureMessage: "List not shared with user" };
    }

    await lists.createQueryBuilder().relation("sharedWith").of(list.id).remove(userId);
    return { success: true };
}
