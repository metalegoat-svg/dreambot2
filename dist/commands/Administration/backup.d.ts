import { ChatInputCommandInteraction } from "discord.js";
import { Command } from "../../base/Command.js";
import type Atlanta from "../../base/Atlanta.js";
import type { CommandData } from "../../types/index.js";
interface SavedRole {
    id: string;
    name: string;
    color: number;
    permissions: string;
    hoist: boolean;
    mentionable: boolean;
    position: number;
}
interface SavedMember {
    id: string;
    roles: SavedRole[];
}
interface MemberBackup {
    version: 1;
    backupId: string;
    sourceGuildId: string;
    sourceGuildName: string;
    createdAt: number;
    members: SavedMember[];
}
export declare function getMemberBackup(backupId: string): Promise<MemberBackup | null>;
export declare function getActiveBackup(guildId: string): Promise<string | null>;
export default class Backup extends Command {
    slashCommand: import("discord.js").SlashCommandSubcommandsOnlyBuilder;
    constructor(client: Atlanta);
    run(interaction: ChatInputCommandInteraction, data: CommandData): Promise<undefined>;
}
export {};
//# sourceMappingURL=backup.d.ts.map