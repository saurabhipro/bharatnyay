/** The early demo routes have no sign-in. They work in development only, unless SULHE_DEMO=1 is set on purpose. */
export const demoClosed = () => (process.env.NODE_ENV === "production" && process.env.SULHE_DEMO !== "1" ? Response.json({ ok: false, error: "Not available." }, { status: 404 }) : null);
