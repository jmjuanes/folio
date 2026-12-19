import { jest, expect, describe, it, beforeEach } from "@jest/globals";
import { render, screen, fireEvent } from "@testing-library/react";

// actions of the editor are mocked, so we can check the dispatched actions
const dispatchAction = jest.fn();
jest.unstable_mockModule("../../contexts/actions.tsx", () => ({
    useActions: () => ({ dispatchAction }),
}));

const { ACTIONS } = await import("../../constants.ts");
const { DEFAULT_CONFIG } = await import("../../lib/config.ts");
const { Welcome } = await import("../welcome.tsx");

// note: tests use the development profile, that does not change the "ui.welcome.*" keys
describe("<Welcome />", () => {
    beforeEach(() => {
        dispatchAction.mockClear();
    });

    it("should display the title and the description of the config", () => {
        render(<Welcome onClose={() => null} />);
        expect(screen.getByText(DEFAULT_CONFIG["ui.welcome.title"])).not.toBeNull();
        expect(screen.getByText(DEFAULT_CONFIG["ui.welcome.description"])).not.toBeNull();
    });

    it("should close the welcome when clicking on start drawing", () => {
        const onClose = jest.fn();
        render(<Welcome onClose={onClose} />);
        fireEvent.click(screen.getByText("Start drawing"));
        expect(onClose).toHaveBeenCalled();
        expect(dispatchAction).not.toHaveBeenCalled();
    });

    it("should close the welcome and open a file when clicking on load from file", () => {
        const onClose = jest.fn();
        render(<Welcome onClose={onClose} />);
        fireEvent.click(screen.getByText("Load from file"));
        expect(onClose).toHaveBeenCalled();
        expect(dispatchAction).toHaveBeenCalledWith(ACTIONS.OPEN);
    });
});
