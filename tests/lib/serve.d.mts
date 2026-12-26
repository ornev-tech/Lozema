export declare const serve: (root: string, mounts?: Record<string, string>, more?: { likeStaging?: boolean }) => Promise<{ url: string; pages: Map<string, string>; close: () => void }>;
