using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HelpDeskSystem.Migrations
{
    /// <inheritdoc />
    public partial class PhaseB_DomainFieldsAndSla : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CustomFieldsJson",
                table: "Tickets",
                type: "jsonb",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "DueAtUtc",
                table: "Tickets",
                type: "timestamp with time zone",
                nullable: false,
                defaultValue: new DateTimeOffset(new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)));

            migrationBuilder.AddColumn<string>(
                name: "ReferenceCode",
                table: "Tickets",
                type: "character varying(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "ScheduledVisitDateUtc",
                table: "Tickets",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Description",
                table: "SubCategories",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Description",
                table: "Categories",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "FieldSchemaJson",
                table: "Categories",
                type: "jsonb",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SlaHoursJson",
                table: "Categories",
                type: "jsonb",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "SupportsScheduledVisit",
                table: "Categories",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.Sql(@"
                UPDATE ""Tickets""
                SET ""ReferenceCode"" = 'HD-' || EXTRACT(YEAR FROM ""CreatedAtUtc"")::int || '-' || LPAD(""Id""::text, 4, '0'),
                    ""DueAtUtc"" = ""CreatedAtUtc"" + CASE ""Priority""
                        WHEN 'Critical' THEN interval '4 hours'
                        WHEN 'High' THEN interval '24 hours'
                        WHEN 'Medium' THEN interval '72 hours'
                        ELSE interval '120 hours'
                    END
                WHERE ""ReferenceCode"" = '';
            ");

            migrationBuilder.CreateIndex(
                name: "IX_Tickets_ReferenceCode",
                table: "Tickets",
                column: "ReferenceCode",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Tickets_ReferenceCode",
                table: "Tickets");

            migrationBuilder.DropColumn(
                name: "CustomFieldsJson",
                table: "Tickets");

            migrationBuilder.DropColumn(
                name: "DueAtUtc",
                table: "Tickets");

            migrationBuilder.DropColumn(
                name: "ReferenceCode",
                table: "Tickets");

            migrationBuilder.DropColumn(
                name: "ScheduledVisitDateUtc",
                table: "Tickets");

            migrationBuilder.DropColumn(
                name: "Description",
                table: "SubCategories");

            migrationBuilder.DropColumn(
                name: "Description",
                table: "Categories");

            migrationBuilder.DropColumn(
                name: "FieldSchemaJson",
                table: "Categories");

            migrationBuilder.DropColumn(
                name: "SlaHoursJson",
                table: "Categories");

            migrationBuilder.DropColumn(
                name: "SupportsScheduledVisit",
                table: "Categories");
        }
    }
}
