import { jest, expect, describe, it } from "@jest/globals";
import { render, screen, fireEvent } from "@testing-library/react";
import { DEFAULT_CONFIG } from "../../lib/config.ts";
import { Welcome } from "../welcome.tsx";

// note: tests use the development profile, that does not change the "ui.welcome.*" keys
describe("<Welcome />", () => {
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
    });
});
