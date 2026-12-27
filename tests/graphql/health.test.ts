import {
    setAuthToken,
    initServer,
    stopServer,
    runGraphQlQuery,
} from "./common";

// before the tests we spin up a new Apollo Server
beforeAll(async () => {
    await initServer();
});

// after the tests we'll stop the server
afterAll(async () => {
    await stopServer();
});

describe("any user", () => {
    it("should return a healthy status without authentication", async () => {
        setAuthToken(undefined);

        const response = await runGraphQlQuery({
            query: `query Health {
                health {
                    success
                }
            }`,
        });

        expect(response.body.errors).toBeUndefined();
        expect(response.body.data?.health?.success).toBe(true);
    });
});
