import "@dotenvx/dotenvx/config";
function env(key, fallback) {
    const value = process.env[key] ?? fallback;
    if (value === undefined)
        throw new Error(`Missing environment variable: ${key}`);
    return value;
}
export const config = {
    token: env("DISCORD_TOKEN"),
    support: {
        id: env("SUPPORT_SERVER_ID", ""),
        logs: env("SUPPORT_LOGS_CHANNEL", ""),
    },
    dashboard: {
        enabled: process.env.DASHBOARD_ENABLED === "true",
        secret: env("DASHBOARD_SECRET", ""),
        baseURL: env("DASHBOARD_BASE_URL", "http://localhost:8080"),
        logs: env("DASHBOARD_LOGS_CHANNEL", ""),
        port: parseInt(env("DASHBOARD_PORT", "8080"), 10),
        expressSessionPassword: env("DASHBOARD_SESSION_PASSWORD", "atlanta-session-secret"),
        failureURL: env("DASHBOARD_FAILURE_URL", "http://localhost:8080"),
    },
    mongoDB: env("MONGODB_URI", "mongodb://localhost:27017/AtlantaBot"),
    embed: {
        color: (env("EMBED_COLOR", "#0091fc") || "#0091fc"),
        footer: env("EMBED_FOOTER", "ML Studios | Tous droits non réservés"),
    },
    owner: {
        id: env("OWNER_ID", ""),
        name: env("OWNER_NAME", ""),
    },
    votes: {
        port: parseInt(env("VOTES_PORT", "5000"), 10),
        password: env("VOTES_PASSWORD", ""),
        channel: env("VOTES_CHANNEL", ""),
    },
    apiKeys: {
        dbl: env("API_DBL", ""),
        sentryDSN: env("SENTRY_DSN", ""),
    },
    others: {
        github: env("GITHUB_URL", "https://github.com/Androz2091"),
        donate: env("DONATE_URL", "https://patreon.com/Androz2091"),
    },
    status: [
        { name: "Les ordres d'Elek...", type: "Listening" },
        { name: "Les vidéos d'Elek : https://www.youtube.com/@ElekdracoML", type: "Watching" },
    ],
};
//# sourceMappingURL=config.js.map