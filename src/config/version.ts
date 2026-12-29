/** 0.9.0 brings Chapter 9. The number lives in package.json; 1.0 is the whole road. */
export const VERSION: string = import.meta.env.VITE_VERSION;
export const VERSION_LINE = `Version ${VERSION} · ${import.meta.env.VITE_BUILT}`;
