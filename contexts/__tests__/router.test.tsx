import { expect, describe, it, beforeEach } from "@jest/globals";
import { act, render, screen } from "@testing-library/react";
import { RouterProvider, useLocation, useNavigate } from "../router.tsx";

// render the current location and save the navigate function
let navigate: (to: string) => void;
const RouterState = () => {
    const location = useLocation();
    navigate = useNavigate();
    return (
        <div data-testid="location">{location}</div>
    );
};

describe("<RouterProvider /> in hash mode", () => {
    beforeEach(() => {
        window.history.replaceState(null, "", "/");
    });

    it("should use the hash of the url as the location", () => {
        window.history.replaceState(null, "", "/#abc");
        render(
            <RouterProvider mode="hash">
                <RouterState />
            </RouterProvider>
        );
        expect(screen.getByTestId("location").textContent).toBe("abc");
    });

    it("should change the hash of the url when navigating", () => {
        render(
            <RouterProvider mode="hash">
                <RouterState />
            </RouterProvider>
        );
        act(() => {
            navigate("abc");
            // note: jsdom dispatches the hashchange event asynchronously
            window.dispatchEvent(new HashChangeEvent("hashchange"));
        });
        expect(window.location.hash).toBe("#abc");
        expect(screen.getByTestId("location").textContent).toBe("abc");
    });
});

describe("<RouterProvider /> in memory mode", () => {
    beforeEach(() => {
        window.history.replaceState(null, "", "/#fromurl");
    });

    it("should ignore the url of the browser", () => {
        render(
            <RouterProvider mode="memory">
                <RouterState />
            </RouterProvider>
        );
        expect(screen.getByTestId("location").textContent).toBe("");
    });

    it("should start in the provided initial location", () => {
        render(
            <RouterProvider mode="memory" initialLocation="abc">
                <RouterState />
            </RouterProvider>
        );
        expect(screen.getByTestId("location").textContent).toBe("abc");
    });

    it("should navigate without changing the url", () => {
        render(
            <RouterProvider mode="memory">
                <RouterState />
            </RouterProvider>
        );
        act(() => navigate("abc"));
        expect(screen.getByTestId("location").textContent).toBe("abc");
        expect(window.location.hash).toBe("#fromurl");
    });
});
