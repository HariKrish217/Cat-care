import { useState } from "react";

export default function ArticleImageDisplay({ src, alt = "", caption = "", credit = "", featured = false }) {
    const [failed, setFailed] = useState(false);
    if (!src) return null;
    return <figure className={featured ? "mb-8" : "mb-3"}>
        {failed
            ? <div className="flex min-h-36 items-center justify-center rounded-xl bg-emerald-50 px-4 text-center text-sm text-slate-600">Image unavailable</div>
            : <img loading="lazy" decoding="async" className={`${featured ? "max-h-[28rem] rounded-xl" : "h-48 rounded-lg"} w-full object-cover`} src={src} alt={alt} onError={() => setFailed(true)} />}
        {(caption || credit) && <figcaption className="mt-2 text-center text-sm text-slate-600">{caption && <span>{caption}</span>}{caption && credit && <span> · </span>}{credit && <span>{credit}</span>}</figcaption>}
    </figure>;
}
