import { Dashboard } from "../dashboard.tsx";
import type { JSX } from "react";

// @description settings module
// note: this is only a placeholder to test the navigation between the modules of the dashboard
export const SettingsModule = (): JSX.Element => {
    return (
        <Dashboard>
            <div className="w-full max-w-3xl py-16 px-6 mx-auto">
                <div className="leading-none text-3xl font-bold mb-6">
                    <span>Settings</span>
                </div>
                <div className="text-sm text-gray-500">
                    <span>Coming soon.</span>
                </div>
            </div>
        </Dashboard>
    );
};
