import React from "react";
import classNames from "classnames";

export type TitleProps = {
    title?: string;
    onChange?: (newTitle: string) => void;
};

// @description editable title of the document
// note: the name of the document is saved in the metadata of the document, not in the document
export const Title = (props: TitleProps): React.JSX.Element => {
    const title = props.title || "Untitled";
    const inputRef = React.useRef<HTMLInputElement>(null);
    const [editing, setEditing] = React.useState<Boolean>(false);
    const editable = true; // TODO: check editor if data is editable
    const previewClass = classNames({
        "flex items-center leading-none p-2 w-full rounded-md": true,
        "text-gray-900 hover:bg-gray-200": editable,
        "cursor-pointer": editable,
    });

    // Automatically focus the input element when the editing state changes to 'true'
    React.useEffect(() => {
        if (editable && editing && inputRef?.current) {
            inputRef.current.focus();
        }
    }, [editable && editing]);

    // handle title change
    const handleChange = React.useCallback((newTitle: string) => {
        // Prevent dispatching a new update if the new title is the same as the prev title
        if (newTitle !== title) {
            props.onChange?.(newTitle);
        }
    }, [title, props.onChange]);

    return (
        <div className="flex max-w-56">
            {(!editing || !editable) && (
                <div className={previewClass} title={title} onClick={() => setEditing(true)}>
                    <strong className="truncate">{title}</strong>
                </div>
            )}
            {editing && editable && (
                <input
                    ref={inputRef}
                    type="text"
                    defaultValue={title}
                    className="outline-none font-bold leading-none w-full p-2 rounded-md text-gray-900 bg-gray-200 border-0"
                    placeholder="Untitled"
                    onKeyUp={(event: React.KeyboardEvent<HTMLInputElement>) => {
                        if (event.key === "Enter") {
                            event.preventDefault();
                            handleChange((event.target as HTMLInputElement)?.value || "Untitled");
                            setEditing(false);
                        }
                    }}
                    onBlur={(event: React.FocusEvent<HTMLInputElement>) => {
                        handleChange((event.target as HTMLInputElement)?.value || "Untitled");
                        setEditing(false);
                    }}
                />
            )}
        </div>
    );
};
