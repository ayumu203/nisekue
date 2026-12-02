using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace server.infrastructure.migrations
{
    /// <inheritdoc />
    public partial class AddPlayerMissionFlags : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "mission_achieved_flags",
                schema: "internal",
                table: "players",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "mission_claimed_flags",
                schema: "internal",
                table: "players",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<int>(
                name: "mission_step_flags",
                schema: "internal",
                table: "players",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "quest_challenge_count",
                schema: "internal",
                table: "players",
                type: "integer",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "mission_achieved_flags",
                schema: "internal",
                table: "players");

            migrationBuilder.DropColumn(
                name: "mission_claimed_flags",
                schema: "internal",
                table: "players");

            migrationBuilder.DropColumn(
                name: "mission_step_flags",
                schema: "internal",
                table: "players");

            migrationBuilder.DropColumn(
                name: "quest_challenge_count",
                schema: "internal",
                table: "players");
        }
    }
}
