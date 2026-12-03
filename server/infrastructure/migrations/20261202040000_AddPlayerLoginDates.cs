using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace server.infrastructure.migrations
{
    /// <inheritdoc />
    public partial class AddPlayerLoginDates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateOnly>(
                name: "first_login_date",
                schema: "internal",
                table: "players",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "current_login_date",
                schema: "internal",
                table: "players",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "login_day_count",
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
                name: "first_login_date",
                schema: "internal",
                table: "players");

            migrationBuilder.DropColumn(
                name: "current_login_date",
                schema: "internal",
                table: "players");

            migrationBuilder.DropColumn(
                name: "login_day_count",
                schema: "internal",
                table: "players");
        }
    }
}
