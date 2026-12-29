import { DataSource } from "typeorm";
import { getDatabase } from "../../src/db";
import { ShoppingList } from "../../src/db/model/Shoppinglist";
import { User } from "../../src/db/model/User";
import {
    authToken,
    initServer,
    login,
    registerUser,
    runGraphQlQuery,
    setAuthToken,
    stopServer,
} from "./common";

let db: DataSource;
let owner: string | undefined;
let guest: string | undefined;
let id: string;
let third: string;

const success = { success: true, failureMessage: null };
const unknownList = { success: false, failureMessage: "Unknown list" };
const unknownUser = { success: false, failureMessage: "Unknown user" };
const guestInfo = { id: "2", username: "TestUser2" };

async function mutate(field: string, input: object, selection = "success failureMessage") {
    const inputType = field === "markShoppingListItemBought" ? "boughtShoppingListItem" : field;
    const response = await runGraphQlQuery({
        query: `mutation ($input: ${inputType}Input!) {
            ${field}(input: $input) { ${selection} }
        }`,
        variables: { input },
    });
    expect(response.body.errors).toBeUndefined();
    return response.body.data[field];
}

async function lists() {
    const response = await runGraphQlQuery({
        query: `query {
            shoppingLists {
                id ownerId name
                sharedWith { id username }
                listItems { id value bought }
            }
        }`,
    });
    expect(response.body.errors).toBeUndefined();
    return response.body.data.shoppingLists;
}

async function share(userId = "2") {
    return mutate("shareShoppingList", { id, userId });
}

async function unshare(userId = "2") {
    return mutate("unshareShoppingList", { id, userId });
}

beforeAll(async () => {
    await initServer();
    db = await getDatabase();
    await registerUser();
    await registerUser(1);
    await login();
    owner = authToken;
    await login(1, true);
    guest = authToken;
});

beforeEach(async () => {
    await db.getRepository(ShoppingList).clear();
    setAuthToken(owner);
    const list = await mutate("addShoppingList", { name: "Home" }, "id sharedWith { id }");
    expect(list.sharedWith).toEqual([]);
    id = list.id;
    const user = await db.getRepository(User).save({ username: "Third", password: "unused" });
    third = String(user.id);
});

afterEach(async () => {
    await db.getRepository(User).delete({ username: "Third" });
});

afterAll(async () => {
    await stopServer();
    await db.destroy();
});

it.each(["shareShoppingList", "unshareShoppingList"])("guards %s", async (field) => {
    setAuthToken(undefined);
    const response = await runGraphQlQuery({
        query: `mutation { ${field}(input: { id: 1, userId: 2 }) { success } }`,
    });
    expect(response.body.errors[0].message).toBe("Not Authorised!");
});

it("returns all members, deduplicated lists and items in ID order", async () => {
    expect(await share(third)).toEqual(success);
    expect(await share()).toEqual(success);
    expect(await share()).toEqual(success);
    const first = await mutate("addShoppingListItem", { shoppingListId: id, value: "A" }, "id value bought");
    const second = await mutate("addShoppingListItem", { shoppingListId: id, value: "B" }, "id value bought");
    const shared = {
        id,
        ownerId: "1",
        name: "Home",
        sharedWith: [guestInfo, { id: third, username: "Third" }],
        listItems: [first, second],
    };
    expect(await lists()).toEqual([shared]);
    setAuthToken(guest);
    const own = await mutate("addShoppingList", { name: "Mine" }, "id");
    expect(await lists()).toEqual([shared, { ...own, ownerId: "2", name: "Mine", sharedWith: [], listItems: [] }]);
});

it("lets a collaborator edit the same list and items the owner reads", async () => {
    expect(await share()).toEqual(success);
    setAuthToken(guest);
    expect(await mutate("renameShoppingList", { id, name: "Kitchen" })).toEqual(success);
    const item = await mutate("addShoppingListItem", { shoppingListId: id, value: "Tea" }, "id value bought");
    expect(item).toMatchObject({ value: "Tea", bought: false });
    setAuthToken(owner);
    expect(await lists()).toMatchObject([{ name: "Kitchen", listItems: [item] }]);
    setAuthToken(guest);
    const target = { shoppingListItemId: item.id };
    expect(await mutate("updateShoppingListItem", { ...target, newValue: "Coffee" })).toEqual(success);
    expect(await mutate("markShoppingListItemBought", target)).toEqual(success);
    setAuthToken(owner);
    expect(await lists()).toMatchObject([{ listItems: [{ ...item, value: "Coffee", bought: true }] }]);
    setAuthToken(guest);
    expect(await mutate("deleteShoppingListItem", target)).toEqual(success);
    setAuthToken(owner);
    expect(await lists()).toMatchObject([{ listItems: [] }]);
});

it("validates IDs, list ownership and membership before changing shares", async () => {
    expect(await share("1")).toEqual({ success: false, failureMessage: "Cannot share list with owner" });
    for (const userId of ["999999", "2x", "2.0", "2e0", "0", "-2", "9007199254740993"]) {
        expect(await share(userId)).toEqual(unknownUser);
    }
    for (const field of ["shareShoppingList", "unshareShoppingList"]) {
        expect(await mutate(field, { id: id + "x", userId: 2 })).toEqual(unknownList);
        expect(await mutate(field, { id: "999999", userId: 2 })).toEqual(unknownList);
    }
    expect(await unshare("999999")).toEqual(unknownUser);
    expect(await unshare()).toEqual({ success: false, failureMessage: "List not shared with user" });
    setAuthToken(guest);
    expect(await share(third)).toEqual(unknownList);
    expect(await unshare()).toEqual(unknownList);
    expect(await lists()).toEqual([]);
});

it("allows leaving but prevents delegating, removing others or deleting the list", async () => {
    expect(await share()).toEqual(success);
    setAuthToken(guest);
    expect(await share(third)).toEqual(unknownList);
    expect(await mutate("deleteShoppingList", { id })).toEqual(unknownList);
    setAuthToken(owner);
    expect(await share(third)).toEqual(success);
    setAuthToken(guest);
    expect(await unshare(third)).toEqual(unknownList);
    expect(await unshare()).toEqual(success);
    expect(await lists()).toEqual([]);
    setAuthToken(owner);
    expect(await lists()).toMatchObject([{ id, sharedWith: [{ id: third }] }]);
});

it("revokes every editing permission immediately", async () => {
    const item = await mutate("addShoppingListItem", { shoppingListId: id, value: "Tea" }, "id");
    expect(await share()).toEqual(success);
    expect(await unshare()).toEqual(success);
    setAuthToken(guest);
    expect(await lists()).toEqual([]);
    expect(await mutate("renameShoppingList", { id, name: "Other" })).toEqual(unknownList);
    expect(await mutate("addShoppingListItem", { shoppingListId: id, value: "B" }, "id")).toBeNull();
    const target = { shoppingListItemId: item.id };
    const denied = { success: false, failureMessage: "Unknown list item" };
    expect(await mutate("updateShoppingListItem", { ...target, newValue: "B" })).toEqual(denied);
    expect(await mutate("markShoppingListItemBought", target)).toEqual(denied);
    expect(await mutate("deleteShoppingListItem", target)).toEqual(denied);
});

it("cascades deleting a recipient and deleting a shared list", async () => {
    expect(await share()).toEqual(success);
    expect(await share(third)).toEqual(success);
    await db.getRepository(User).delete(Number(third));
    expect(await lists()).toMatchObject([{ sharedWith: [guestInfo] }]);
    expect(await mutate("deleteShoppingList", { id })).toEqual(success);
    setAuthToken(guest);
    expect(await lists()).toEqual([]);
});

it("clears the join table when clearing shopping lists", async () => {
    expect(await share()).toEqual(success);
    await db.getRepository(ShoppingList).clear();
    const relation = db.getRepository(ShoppingList).metadata.findRelationWithPropertyPath("sharedWith");
    const table = relation?.junctionEntityMetadata?.tableName;
    if (!table) throw new Error("Missing sharing table");
    expect(await db.createQueryBuilder().select().from(table, "links").getRawMany()).toEqual([]);
});
