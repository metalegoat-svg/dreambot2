import { EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder, } from "discord.js";
import backup from "discord-backup";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Command } from "../../base/Command.js";
const backupMembersDirectory = resolve(process.cwd(), "data", "backup-members");
const activeBackupsFile = resolve(backupMembersDirectory, "backups.json");
async function ensureBackupDirectory() {
    await mkdir(backupMembersDirectory, { recursive: true });
}
async function readActiveBackups() {
    await ensureBackupDirectory();
    try {
        const content = await readFile(activeBackupsFile, "utf8");
        if (!content.trim()) {
            return {};
        }
        return JSON.parse(content);
    }
    catch {
        return {};
    }
}
async function writeActiveBackups(data) {
    await ensureBackupDirectory();
    await writeFile(activeBackupsFile, JSON.stringify(data, null, 2), "utf8");
}
async function saveMemberBackup(backupId, guild) {
    await ensureBackupDirectory();
    await guild.members.fetch();
    const members = [];
    for (const member of guild.members.cache.values()) {
        const roles = [];
        for (const role of member.roles.cache.values()) {
            if (role.id === guild.id)
                continue;
            if (role.managed)
                continue;
            roles.push({
                id: role.id,
                name: role.name,
                color: role.color,
                permissions: role.permissions.bitfield.toString(),
                hoist: role.hoist,
                mentionable: role.mentionable,
                position: role.position,
            });
        }
        members.push({
            id: member.id,
            roles,
        });
    }
    const data = {
        version: 1,
        backupId,
        sourceGuildId: guild.id,
        sourceGuildName: guild.name,
        createdAt: Date.now(),
        members,
    };
    await writeFile(resolve(backupMembersDirectory, `${backupId}.json`), JSON.stringify(data, null, 2), "utf8");
}
export async function getMemberBackup(backupId) {
    await ensureBackupDirectory();
    try {
        const content = await readFile(resolve(backupMembersDirectory, `${backupId}.json`), "utf8");
        return JSON.parse(content);
    }
    catch {
        return null;
    }
}
export async function getActiveBackup(guildId) {
    const activeBackups = await readActiveBackups();
    return activeBackups[guildId] ?? null;
}
async function setActiveBackup(guildId, backupId) {
    console.log(`[BACKUP] Setting active backup: guild=${guildId}, backup=${backupId}`);
    const activeBackups = await readActiveBackups();
    console.log("[BACKUP] Active backups before update:", activeBackups);
    activeBackups[guildId] = backupId;
    await writeActiveBackups(activeBackups);
    console.log("[BACKUP] Active backup saved successfully:", activeBackups);
}
/*
 * Trouve le rôle recréé par discord-backup.
 */
function findRestoredRole(guild, savedRole) {
    return guild.roles.cache.find((role) => !role.managed &&
        role.name === savedRole.name &&
        role.color === savedRole.color &&
        role.permissions.bitfield.toString() ===
            savedRole.permissions &&
        role.hoist === savedRole.hoist &&
        role.mentionable === savedRole.mentionable);
}
/*
 * Restaure les rôles des membres qui sont DÉJÀ présents
 * sur le serveur cible.
 */
async function restoreExistingMemberRoles(guild, memberBackup) {
    await guild.members.fetch();
    let restored = 0;
    for (const savedMember of memberBackup.members) {
        const member = guild.members.cache.get(savedMember.id);
        /*
         * Le membre n'est pas encore sur le serveur.
         * guildMemberAdd s'en occupera lorsqu'il arrivera.
         */
        if (!member)
            continue;
        for (const savedRole of savedMember.roles) {
            const role = findRestoredRole(guild, savedRole);
            if (!role) {
                console.warn(`[BACKUP] Role "${savedRole.name}" not found for ${member.user.tag}.`);
                continue;
            }
            try {
                if (!member.roles.cache.has(role.id)) {
                    await member.roles.add(role, "Backup role restoration");
                    restored++;
                }
            }
            catch (error) {
                console.error(`[BACKUP] Failed to restore "${savedRole.name}" to ${member.user.tag}:`, error);
            }
        }
    }
    return restored;
}
export default class Backup extends Command {
    slashCommand = new SlashCommandBuilder()
        .setName("backup")
        .setDescription("Manage server backups")
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand((sub) => sub
        .setName("create")
        .setDescription("Create a complete backup of this server"))
        .addSubcommand((sub) => sub
        .setName("load")
        .setDescription("Load a backup on this server")
        .addStringOption((o) => o
        .setName("id")
        .setDescription("Backup ID")
        .setRequired(true)))
        .addSubcommand((sub) => sub
        .setName("list")
        .setDescription("List available backups"));
    constructor(client) {
        super(client, {
            name: "backup",
            enabled: true,
            guildOnly: true,
            memberPermissions: [
                PermissionFlagsBits.Administrator,
            ],
            botPermissions: [
                PermissionFlagsBits.Administrator,
            ],
        });
    }
    async run(interaction, data) {
        const client = interaction.client;
        const subcommand = interaction.options.getSubcommand();
        const t = (key, args) => client.translate(key, args, data.guild.language);
        /*
         * ============================================================
         * CREATE
         * ============================================================
         */
        if (subcommand === "create") {
            await interaction.deferReply();
            try {
                const guild = interaction.guild;
                const backupData = await backup.create(guild, {
                    saveImages: "base64",
                    jsonBeautify: true,
                    maxMessagesPerChannel: 100,
                    doNotBackup: [],
                });
                await saveMemberBackup(backupData.id, guild);
                try {
                    await interaction.user.send(t("administration/backup:SUCCESS_PRIVATE", {
                        backupID: backupData.id,
                    }));
                }
                catch {
                    // DM désactivé.
                }
                const embed = new EmbedBuilder()
                    .setColor(client.config.embed.color)
                    .setFooter({
                    text: client.config.embed.footer,
                })
                    .setTitle("Backup created")
                    .setDescription([
                    t("administration/backup:SUCCESS_PUBLIC"),
                    "",
                    `**Backup ID:** \`${backupData.id}\``,
                    "",
                    "Included:",
                    "• Roles",
                    "• Role permissions",
                    "• Member role assignments",
                    "• Channels",
                    "• Channel permissions",
                    "• Categories",
                    "• Emojis",
                    "• Bans",
                    "• Server information",
                    "• Up to 100 messages per channel",
                ].join("\n"));
                return void interaction.editReply({
                    embeds: [embed],
                });
            }
            catch (error) {
                console.error("[BACKUP] Failed to create backup:", error);
                return void interaction.editReply({
                    content: "An error occurred while creating the backup.",
                });
            }
        }
        /*
         * ============================================================
         * LOAD
         * ============================================================
         */
        if (subcommand === "load") {
            const backupId = interaction.options.getString("id", true);
            await interaction.deferReply();
            const backupInfo = await backup
                .fetch(backupId)
                .catch(() => null);
            if (!backupInfo) {
                return void interaction.editReply({
                    content: t("administration/backup:NO_BACKUP_FOUND", {
                        backupID: backupId,
                    }),
                });
            }
            const memberBackup = await getMemberBackup(backupId);
            if (!memberBackup) {
                return void interaction.editReply({
                    content: "This backup does not contain member role data. Create a new backup first.",
                });
            }
            try {
                await interaction.editReply({
                    content: [
                        "⏳ Loading backup...",
                        "",
                        `Backup: \`${backupId}\``,
                        `Server: **${interaction.guild.name}**`,
                        "",
                        "Restoring server...",
                    ].join("\n"),
                });
                /*
                 * Nettoie puis restaure le serveur.
                 */
                await backup.load(backupId, interaction.guild, {
                    clearGuildBeforeRestore: true,
                    maxMessagesPerChannel: 100,
                });
                /*
                 * Ce backup devient le backup actif
                 * pour les futurs membres.
                 */
                await setActiveBackup(interaction.guild.id, backupId);
                /*
                 * Restaure maintenant les rôles des membres
                 * qui sont déjà présents.
                 */
                const restored = await restoreExistingMemberRoles(interaction.guild, memberBackup);
                const embed = new EmbedBuilder()
                    .setColor(client.config.embed.color)
                    .setFooter({
                    text: client.config.embed.footer,
                })
                    .setTitle("Backup loaded")
                    .setDescription([
                    `Backup \`${backupId}\` has been loaded successfully.`,
                    "",
                    "Restored:",
                    "• Server structure",
                    "• Roles",
                    "• Role permissions",
                    "• Channels",
                    "• Channel permissions",
                    "• Categories",
                    "• Emojis",
                    "• Bans",
                    "• Server information",
                    `• ${restored} member role assignments`,
                    "",
                    "Members who join later will receive their saved roles automatically.",
                ].join("\n"));
                return void interaction.editReply({
                    content: null,
                    embeds: [embed],
                });
            }
            catch (error) {
                console.error("[BACKUP] Failed to load backup:", error);
                const errorText = error instanceof Error
                    ? error.message
                    : String(error);
                return void interaction.editReply({
                    content: `Failed to load backup: ${errorText.slice(0, 1000)}`,
                });
            }
        }
        /*
         * ============================================================
         * LIST
         * ============================================================
         */
        if (subcommand === "list") {
            await interaction.deferReply({
                ephemeral: true,
            });
            try {
                const backupIds = await backup.list();
                if (!backupIds.length) {
                    return void interaction.editReply({
                        content: "You don't have any backups.",
                    });
                }
                const backups = [];
                for (const backupId of backupIds) {
                    const backupInfo = await backup
                        .fetch(backupId)
                        .catch(() => null);
                    if (backupInfo) {
                        backups.push(backupInfo);
                    }
                }
                if (!backups.length) {
                    return void interaction.editReply({
                        content: "No valid backups were found.",
                    });
                }
                const description = backups
                    .map((backupInfo, index) => {
                    const name = backupInfo
                        .data
                        ?.name ??
                        "Unknown server";
                    const timestamp = backupInfo
                        .data
                        ?.createdTimestamp;
                    const date = timestamp
                        ? `<t:${Math.floor(new Date(timestamp).getTime() /
                            1000)}:R>`
                        : "Unknown date";
                    return [
                        `**${index + 1}.** \`${backupInfo.id}\``,
                        `↳ **${name}** • ${date}`,
                    ].join("\n");
                })
                    .join("\n\n");
                const embed = new EmbedBuilder()
                    .setColor(client.config.embed.color)
                    .setFooter({
                    text: client.config.embed.footer,
                })
                    .setTitle("Available backups")
                    .setDescription(description);
                return void interaction.editReply({
                    embeds: [embed],
                });
            }
            catch (error) {
                console.error("[BACKUP] Failed to list backups:", error);
                return void interaction.editReply({
                    content: "An error occurred while retrieving backups.",
                });
            }
        }
    }
}
//# sourceMappingURL=backup.js.map