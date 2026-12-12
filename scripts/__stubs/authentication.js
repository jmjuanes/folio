export default [
    {
        method: "GET",
        path: "/_api/auth",
        headers: {
            "Content-Type": "application/json",
        },
        response: request => {
            // note: the app sends the token in the X-Folio-Token header (see getRequestToken in server.ts)
            const token = request.header("X-Folio-Token") || (request.header("Authorization") || "").replace("Bearer ", "");
            if (token === "12345") {
                return Promise.resolve({
                    status: 200,
                    body: {
                        data: {},
                    },
                });
            }
            return Promise.resolve({
                status: 401,
                body: {
                    errors: [
                        { message: "Invalid access token" },
                    ],
                },
            });
        },
    },
];
