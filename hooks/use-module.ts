import { usePathname } from "../contexts/router.tsx";
import { getModuleFromPathname } from "../lib/modules.ts";
import type { ProfileModule } from "../lib/types/profile.ts";

// @description get the module of the profile that is rendered in the current page
// note: modules read their options from here, as the same type can be used in more than one module
export const useModule = (): ProfileModule => {
    return getModuleFromPathname(usePathname()) as ProfileModule;
};
