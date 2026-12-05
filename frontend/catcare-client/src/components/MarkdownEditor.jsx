
import ReactMarkdown from "react-markdown";

export default function MarkdownEditor({
    value,
    onChange
}) {
    return (
        <div className="space-y-3">

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

                {/* Markdown input */}

                <div>
                    <div className="font-semibold mb-2">
                        Editor
                    </div>

                    <textarea
                        value={value}
                        onChange={(event) => onChange(event.target.value)}
                        rows={20}
                        required
                        minLength={20}
                        aria-label="Article content in Markdown"
                        placeholder={"# Article title\n\nStart writing your article...\n\n## Introduction\n\nYour content goes here."}
                        className="w-full border rounded-lg p-4 font-mono text-sm
                            resize-y focus:outline-none focus:ring-2
                            focus:ring-blue-500"
                    />
                </div>

                {/* Live preview */}

                <div>
                    <div className="font-semibold mb-2">
                        Live Preview
                    </div>

                    <div className="markdown-content border rounded-lg p-4 min-h-[480px]
                        overflow-y-auto">

                        {value.trim() ? (
                            <ReactMarkdown>
                                {value}
                            </ReactMarkdown>
                        ) : (
                            <p className="text-gray-400">
                                Your article preview will appear here...
                            </p>
                        )}

                    </div>
                </div>

            </div>

        </div>
    );
}
