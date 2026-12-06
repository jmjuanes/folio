import profile from "@profile";
import type { ProfileConfig } from "./types/profile.ts";

// get the value of the given key of the configuration of the profile
export const getConfig = <K extends keyof ProfileConfig>(key: K): ProfileConfig[K] => {
    return profile.config?.[key];
};
