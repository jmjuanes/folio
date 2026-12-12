import * as idb from "idb-keyval";
import type { UseStore } from "idb-keyval";
import type { ClientFactory, Entry } from "../types/client.ts";

// the value and the metadata of each document are saved in different keys,
// so we can list all documents without reading the full content of each one
export const METADATA_PREFIX = "metadata:";

export type LocalOptions = {
    dbName: string;
    storeName: string;
    initialize?: (store: UseStore) => Promise<void>;
};

// get the key where the metadata of the given document is saved
export const getMetadataKey = (id: string): string => {
    return METADATA_PREFIX + id;
};

export const createLocalClient: ClientFactory = (options: LocalOptions) => {
    let store: UseStore;
    let ready: Promise<void> | null = null;
    return {
        fields: {},
        // the store is initialized only once, even if connect is called more than one time
        connect: async () => {
            ready = ready || (async () => {
                store = idb.createStore(options.dbName, options.storeName);
                if (typeof options?.initialize === "function") {
                    await options.initialize(store);
                }
            })();
            return ready;
        },
        close: async () => {
            return Promise.resolve();
        },
        list: async () => {
            // 1. get all keys and filter the keys to get only the metadata ones
            const keys = (await idb.keys(store)).filter(key => {
                return typeof key === "string" && key.startsWith(METADATA_PREFIX);
            }) as string[];
            // 2. get the metadata of all documents
            const metadata = await idb.getMany(keys, store);
            return keys.map((key, index): Entry => {
                return {
                    id: key.replace(METADATA_PREFIX, ""),
                    metadata: metadata[index] || {},
                };
            });
        },
        get: async (id: string) => {
            const [value, metadata] = await idb.getMany([id, getMetadataKey(id)], store);
            return { id: id, value: value, metadata: metadata || {} };
        },
        create: async (id: string, data: Entry) => {
            await idb.setMany([
                [id, data?.value || {}],
                [getMetadataKey(id), data?.metadata || {}],
            ], store);
        },
        update: async (id: string, data: Entry) => {
            // note: the value is optional, for example when only the metadata is updated
            // the value is replaced (it always contains the full document), and the metadata is merged
            if (data?.value) {
                await idb.set(id, data.value, store);
            }
            if (data?.metadata) {
                await idb.update(getMetadataKey(id), prevMetadata => ({ ...prevMetadata, ...data.metadata }), store);
            }
        },
        delete: async (id: string) => {
            await idb.delMany([id, getMetadataKey(id)], store);
        },
    };
};
