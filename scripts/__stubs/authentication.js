export default [
    {
        method: "GET",
        path: "/_api/status",
        headers: {
            "Content-Type": "application/json",
        },
        response: {
            body: {
                data: {
                    message: "ok",
                },
            },
        },
    },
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
                        { message: "Unauthorized" },
                    ],
                },
            });
        },
    },
    {
        method: "POST",
        path: "/_api/auth",
        headers: {
            "Content-Type": "application/json",
        },
        response: request => {
            if (request?.body?.token === "12345") {
                return Promise.resolve({
                    status: 200,
                    body: {
                        data: {},
                    },
                });
            }
            // return a fake error if the token is not 12345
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
