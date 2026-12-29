import { DataSource } from "typeorm";
import { ShoppingList } from "../../db/model/Shoppinglist";
import { ListItem } from "../../db/model/ListItem";
import { DidYouGetLoginData } from "../../utils/auth/model";

export interface ListContext {
    auth: DidYouGetLoginData
    db: DataSource
}

export function parseId(value: string | number) {
    const id = Number(value);
    return /^\d+$/.test(String(value)) && Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function accessibleLists({ db, auth }: ListContext) {
    // Filter membership without multiplying rows when loading all recipients.
    const lists = db.getRepository(ShoppingList).createQueryBuilder("list");
    const shared = lists.subQuery()
        .select("sharedList.id")
        .from(ShoppingList, "sharedList")
        .innerJoin("sharedList.sharedWith", "recipientUser")
        .where("recipientUser.id = :userId")
        .getQuery();

    return lists.where(`(list.ownerId = :userId OR list.id IN ${shared})`, { userId: auth.userid });
}

export async function accessibleList(context: ListContext, value: string | number) {
    const id = parseId(value);
    if (!id) return null;
    return accessibleLists(context).andWhere("list.id = :id", { id }).getOne();
}

export async function accessibleItem(context: ListContext, value: string | number) {
    const id = parseId(value);
    if (!id) return null;
    const item = await context.db.getRepository(ListItem).findOneBy({ id });
    if (!item || !await accessibleList(context, item.listId)) return null;
    return item;
}
