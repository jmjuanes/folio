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
];
