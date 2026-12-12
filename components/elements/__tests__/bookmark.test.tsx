import { render } from "@testing-library/react";
import "@testing-library/jest-dom";
import { BookmarkElement } from "../bookmark.tsx";

const renderBookmark = (props: any = {}) => {
    return render(
        <svg>
            <BookmarkElement id="b1" x1={0} y1={0} x2={240} y2={200} url="https://folio.josemi.xyz" {...props} />
        </svg>,
    );
};

describe("<BookmarkElement />", () => {
    it("should display the url of the bookmark", () => {
        const { container } = renderBookmark();
        expect(container).toHaveTextContent("https://folio.josemi.xyz");
    });

    it("should render the area to select the element", () => {
        const { container } = renderBookmark();
        const rect = container.querySelector(`rect[data-element="b1"]`);
        expect(rect).toBeInTheDocument();
        expect(rect).toHaveAttribute("width", "240");
        expect(rect).toHaveAttribute("height", "200");
    });

    it("should display the link to open the bookmark only when it is selected", () => {
        const { container, rerender } = renderBookmark();
        expect(container.querySelector("a")).toBe(null);
        rerender(
            <svg>
                <BookmarkElement id="b1" x1={0} y1={0} x2={240} y2={200} url="https://folio.josemi.xyz" selected={true} />
            </svg>,
        );
        expect(container.querySelector("a")).toHaveAttribute("href", "https://folio.josemi.xyz");
    });

    it("should render bookmarks without url", () => {
        const { container } = renderBookmark({ url: undefined });
        expect(container.querySelector(`rect[data-element="b1"]`)).toBeInTheDocument();
    });
});
