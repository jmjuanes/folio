import { expect, describe, it, beforeEach } from "@jest/globals";
import { act, render, screen, fireEvent } from "@testing-library/react";
import { renderToString } from "react-dom/server.node";
import { RouterProvider, Link, useLocation, usePathname, useNavigate } from "../router.tsx";

// render the current location and save the navigate function
let navigate: (to: string) => void;
const RouterState = () => {
    const pathname = usePathname();
    const hash = useLocation();
    navigate = useNavigate();
    return (
        <div data-testid="state">{pathname}|{hash}</div>
    );
};

describe("<RouterProvider />", () => {
    beforeEach(() => {
        window.history.replaceState(null, "", "/folio/board");
    });

    it("should split the current url in pathname and hash", () => {
        window.history.replaceState(null, "", "/board#abc");
        render(
            <RouterProvider>
                <RouterState />
            </RouterProvider>
        );
        expect(screen.getByTestId("state").textContent).toBe("/board|abc");
    });

    it("should change only the hash when navigating to a hash", () => {
        render(
            <RouterProvider>
                <RouterState />
            </RouterProvider>
        );
        act(() => navigate("#abc"));
        expect(screen.getByTestId("state").textContent).toBe("/folio/board|abc");
    });

    it("should resolve relative urls to other pages", () => {
        render(
            <RouterProvider>
                <RouterState />
            </RouterProvider>
        );
        act(() => navigate("./files#abc"));
        expect(screen.getByTestId("state").textContent).toBe("/folio/files|abc");
        act(() => navigate("./"));
        expect(screen.getByTestId("state").textContent).toBe("/folio/|");
    });

    it("should use the provided location when rendering without the browser", () => {
        const html = renderToString(
            <RouterProvider location="/files#abc">
                <RouterState />
            </RouterProvider>
        );
        expect(html).toContain("/files<!-- -->|<!-- -->abc");
    });
});

describe("<Link />", () => {
    beforeEach(() => {
        window.history.replaceState(null, "", "/folio/");
    });

    it("should navigate without reloading the page", () => {
        render(
            <RouterProvider>
                <RouterState />
                <Link to="./board#abc">Open</Link>
            </RouterProvider>
        );
        act(() => {
            fireEvent.click(screen.getByText("Open"));
        });
        expect(screen.getByTestId("state").textContent).toBe("/folio/board|abc");
    });

    it("should let the browser handle links opened in a new tab", () => {
        render(
            <RouterProvider>
                <RouterState />
                <Link to="./board">Open</Link>
            </RouterProvider>
        );
        act(() => {
            fireEvent.click(screen.getByText("Open"), { ctrlKey: true });
        });
        expect(screen.getByTestId("state").textContent).toBe("/folio/|");
    });
});
