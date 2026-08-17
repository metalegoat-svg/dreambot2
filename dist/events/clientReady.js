import { ActivityType } from "discord.js";
import { initDBLStats } from "../helpers/discordbots.js";
import { initUnmuteChecker } from "../helpers/checkUnmutes.js";
import { initRemindChecker } from "../helpers/checkReminds.js";
export default class ReadyEvent {
    client;
    constructor(client) {
        this.client = client;
    }
    async run() {
        const client = this.client;
        console.log("");
        console.log("==============================================");
        console.log("          ATLANTABOT - DÉMARRAGE");
        console.log("==============================================");
        /*
         * ============================================================
         * 1. VÉRIFICATIONS
         * ============================================================
         */
        console.log("[BOT] Nom :", client.user?.tag);
        console.log("[BOT] ID :", client.user?.id);
        console.log("[APP] ID :", client.application?.id);
        console.log("[BOT] Serveurs :", client.guilds.cache.size);
        console.log("[COMMANDS] Commandes chargées :", client.commands.size);
        /*
         * ============================================================
         * 2. RÉCUPÉRATION DES COMMANDES
         * ============================================================
         */
        const commandData = [];
        for (const command of client.commands.values()) {
            try {
                const data = command.slashCommand.toJSON();
                if (!data.name) {
                    console.error("[COMMANDS] Commande ignorée : nom manquant.");
                    continue;
                }
                if (!data.description && data.type === 1) {
                    console.error(`[COMMANDS] Commande ignorée : /${data.name} n'a pas de description.`);
                    continue;
                }
                commandData.push(data);
                console.log(`[COMMANDS] Chargée : /${data.name}`);
            }
            catch (error) {
                console.error("[COMMANDS] Impossible de convertir une commande :", error);
            }
        }
        console.log(`[COMMANDS] Total prêt pour Discord : ${commandData.length}`);
        /*
         * ============================================================
         * 3. PROTECTION CONTRE UNE LISTE VIDE
         * ============================================================
         *
         * C'est volontairement très important.
         *
         * Si le loader n'a chargé aucune commande, on NE fait PAS :
         *
         *     commands.set([])
         *
         * car cela supprimerait toutes les commandes enregistrées.
         *
         * On préfère arrêter la synchronisation et afficher clairement
         * le problème.
         */
        if (commandData.length === 0) {
            console.error("");
            console.error("==============================================");
            console.error("       ERREUR : AUCUNE COMMANDE CHARGÉE");
            console.error("==============================================");
            console.error("[COMMANDS] client.commands est vide.");
            console.error("[COMMANDS] La synchronisation Discord est annulée.");
            console.error("[COMMANDS] Vérifie le loader des commandes dans src/index.ts.");
            console.error("==============================================");
            console.error("");
        }
        else {
            /*
             * ========================================================
             * 4. SYNCHRONISATION DES COMMANDES GLOBALES
             * ========================================================
             */
            try {
                if (!client.application) {
                    console.error("[COMMANDS] client.application est null.");
                }
                else {
                    console.log("");
                    console.log("[COMMANDS] Synchronisation globale...");
                    const result = await client.application.commands.set(commandData);
                    console.log(`[COMMANDS] Synchronisation globale terminée : ${result.size} commande(s).`);
                    for (const command of result.values()) {
                        console.log(`[COMMANDS] Discord : /${command.name} (${command.id})`);
                    }
                }
            }
            catch (error) {
                console.error("[COMMANDS] ERREUR synchronisation globale :", error);
            }
            /*
             * ========================================================
             * 5. SYNCHRONISATION DES COMMANDES PAR SERVEUR
             * ========================================================
             *
             * Les commandes de serveur apparaissent beaucoup plus
             * rapidement que les commandes globales.
             *
             * On les synchronise également pour éviter qu'un ancien
             * enregistrement de serveur reste présent.
             */
            for (const guild of client.guilds.cache.values()) {
                try {
                    console.log("");
                    console.log(`[COMMANDS] Serveur : ${guild.name} (${guild.id})`);
                    const result = await guild.commands.set(commandData);
                    console.log(`[COMMANDS] ${guild.name} : ${result.size} commande(s).`);
                }
                catch (error) {
                    console.error(`[COMMANDS] Erreur sur ${guild.name} :`, error);
                }
            }
        }
        /*
         * ============================================================
         * 6. INFORMATIONS DE DÉMARRAGE
         * ============================================================
         */
        client.logger.log(`Loading a total of ${client.commands.size} command(s).`, "log");
        client.logger.log(`${client.user.tag}, ready to serve ${client.users.cache.size} users in ${client.guilds.cache.size} servers.`, "ready");
        /*
         * ============================================================
         * 7. SERVICES
         * ============================================================
         */
        initDBLStats(client);
        initUnmuteChecker(client);
        initRemindChecker(client);
        /*
         * ============================================================
         * 8. DASHBOARD
         * ============================================================
         */
        if (client.config.dashboard.enabled) {
            try {
                const { loadDashboard } = await import("../dashboard/app.js");
                loadDashboard(client);
            }
            catch (error) {
                console.error("[DASHBOARD] Erreur :", error);
            }
        }
        /*
         * ============================================================
         * 9. STATUT
         * ============================================================
         */
        const statusList = client.config.status;
        if (!statusList || statusList.length === 0) {
            console.log("[STATUS] Aucun statut configuré.");
            return;
        }
        let i = 0;
        const updateStatus = () => {
            const entry = statusList[i];
            if (!entry) {
                return;
            }
            const display = entry.name.replace("{serversCount}", String(client.guilds.cache.size));
            const typeMap = {
                Playing: ActivityType.Playing,
                Listening: ActivityType.Listening,
                Watching: ActivityType.Watching,
                Competing: ActivityType.Competing,
            };
            try {
                client.user.setActivity(display, {
                    type: typeMap[entry.type] ??
                        ActivityType.Playing,
                });
                console.log(`[STATUS] ${display}`);
            }
            catch (error) {
                console.error("[STATUS] Erreur :", error);
            }
            i = (i + 1) % statusList.length;
        };
        updateStatus();
        setInterval(updateStatus, 20_000);
        console.log("");
        console.log("==============================================");
        console.log("             ATLANTABOT PRÊT");
        console.log("==============================================");
        console.log("");
    }
}
//# sourceMappingURL=clientReady.js.map