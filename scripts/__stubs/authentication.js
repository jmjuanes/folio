export default [
    {
        method: "GET",
        path: "/_api/auth",
        headers: {
            "Content-Type": "application/json",
        },
        response: request => {
            if (request.header("Authorization") === "Bearer 12345") {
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
