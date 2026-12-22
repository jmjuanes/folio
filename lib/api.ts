export type ApiClient = (method: string, path: string, data?: any) => Promise<any>;

export type ApiClientOptions = {
    prepareOptions?: (requestOptions: RequestInit) => void;
};

// error returned by the api client, with the http status of the response
// note: the status is 0 when the server could not be reached
export type ApiError = Error & {
    status: number;
};

// @description create an error of the api client
export const createApiError = (message: string, status: number): ApiError => {
    return Object.assign(new Error(message), { status: status });
};

// internal method to get the error of a response
// note: the folio server returns the errors in the "errors" field, but other servers (like a proxy)
// can return a different body, for example an html page
const getResponseError = (response: Response, responseData: any): ApiError => {
    if (responseData && Array.isArray(responseData.errors) && responseData.errors[0]?.message) {
        return createApiError(responseData.errors[0].message, response.status);
    }
    if (!response.ok) {
        const statusText = `${response.status} ${response.statusText || ""}`.trim();
        return createApiError(`The server responded with an error (${statusText}).`, response.status);
    }
    return createApiError("The server returned an invalid response.", response.status);
};

export const createApiClient = (host: string = "", options?: ApiClientOptions): ApiClient => {
    return async (method: string, path: string, data?: any): Promise<any> => {
        // construct the URL based on the base URL and path
        const requestOptions: RequestInit = {
            method: method || "GET",
            headers: {
                "Content-Type": "application/json",
            },
        };
        if (typeof options?.prepareOptions === "function") {
            options.prepareOptions(requestOptions);
        }
        // include the body if method is POST or PATCH and data is provided
        if (data && (method === "POST" || method === "PATCH" || method === "PUT")) {
            requestOptions.body = JSON.stringify(data);
        }
        // perform the request
        // note: fetch only fails when the server can not be reached, and each browser uses a different
        // message ("Failed to fetch", "Load failed"...), so we replace it with a readable message
        let response: Response;
        try {
            response = await fetch(host + path, requestOptions);
        }
        catch (error) {
            throw createApiError("Unable to reach the Folio server. Check your connection and try again.", 0);
        }
        // parse the response as JSON (null if it is not a valid JSON, for example an html page of a proxy)
        const responseData = await response.json().catch(() => null);
        // if the response is not ok or it contains errors, reject the promise
        if (!response.ok || !responseData || responseData.errors) {
            throw getResponseError(response, responseData);
        }
        // return the response data object to process
        return responseData?.data || null;
    };
};
