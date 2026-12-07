import { expect, describe, it, beforeEach } from "@jest/globals";
import { render, screen } from "@testing-library/react";
import { RouterProvider } from "../../contexts/router.tsx";
import { Dashboard } from "../dashboard.tsx";

// note: tests use the development profile, with the links "Home", "Library" and "Settings"
describe("<Dashboard />", () => {
    beforeEach(() => {
        window.history.replaceState(null, "", "/library");
    });

    it("should display the links of the sidebar defined in the profile", () => {
        render(
            <RouterProvider>
                <Dashboard>
                    <div>content</div>
                </Dashboard>
            </RouterProvider>
        );
        expect(screen.getByText("Home").closest("a")?.getAttribute("href")).toBe("./dashboard");
        expect(screen.getByText("Library").closest("a")?.getAttribute("href")).toBe("./library");
        expect(screen.getByText("Settings").closest("a")?.getAttribute("href")).toBe("./settings");
        expect(screen.getByText("content")).not.toBeNull();
    });

    it("should mark the link of the current module as active", () => {
        render(
            <RouterProvider>
                <Dashboard>
                    <div>content</div>
                </Dashboard>
            </RouterProvider>
        );
        expect(screen.getByText("Library").closest("a")?.className).toContain("bg-gray-200");
        expect(screen.getByText("Home").closest("a")?.className).not.toContain("bg-gray-200 text-gray-950");
    });
});
