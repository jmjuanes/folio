export const createServer = (rules = []) => {
    return (middlewares, devServer) => {
        if (!devServer) {
            throw new Error("webpack-dev-server is not defined");
        }

        // middleware to parse JSON requests
        devServer.app.use((request, response, next) => {
            const contentType = request.headers["content-type"] || "";
            if (!contentType.includes("application/json")) {
                return next();
            }
            // register listeners to read data sent in the request
            const data = [];
            request.on("data", chunk => {
                data.push(chunk.toString());
            });
            request.on("end", () => {
                request.body = data.length > 0 ? JSON.parse(data.join("")) : {};
                next();
            });
            request.on("error", error => {
                console.error("Error reading body data:", error);
                next(error);
            });
        });

        // set middleware to catch all requests
        devServer.app.all("/*splat", (request, response, next) => {
            // find the rule that matches the request
            const rule = rules.find(rule => {
                return rule.method === request.method && request.originalUrl === rule.path;
            });

            // if we have found the rule, set the headers and return the JSON data
            if (rule) {
                // if rule is masked as secure, we need to check that the request has
                // the access token
                if (rule.secure && !request.header("X-Folio-Token") && !request.header("Authorization")) {
                    return response.status(403).json({});
                }
                // 1. set headers
                const headers = Object.assign({}, rule.headers || {});
                Object.keys(headers).forEach(name => {
                    response.setHeader(name, headers[name]);
                });
                // 2.1 send JSON data calling the provided function
                if (typeof rule.response === "function") {
                    rule.response(request).then(ruleResponse => {
                        response.status(ruleResponse?.status || 200);
                        response.json(ruleResponse?.body || {});
                    });
                }
                // 2.2. if the rule has a data property, use it to send the data object
                else if (rule.response?.body) {
                    response.status(rule.response?.status || 200);
                    response.json(rule.response.body);
                }
                // 2.3. if the rule does not have a filename or data property,
                // we return an empty object
                else {
                    response.status(rule.response?.status || 200);
                    response.json({});
                }
            }
            else {
                next();
            }
        });
        return middlewares;
    };
};
