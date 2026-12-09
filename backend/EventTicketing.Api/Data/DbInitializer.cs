using EventTicketing.Api.Domain.Entities;
using EventTicketing.Api.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace EventTicketing.Api.Data;

public static class DbInitializer
{
    public static async Task SeedAsync(ApplicationDbContext context)
    {
        // Migración preventiva para columnas y tablas de verificación telefónica
        try
        {
            await context.Database.ExecuteSqlRawAsync(@"
                ALTER TABLE users ADD COLUMN IF NOT EXISTS ""PhoneNumber"" character varying(30);
                ALTER TABLE users ADD COLUMN IF NOT EXISTS ""PhoneVerified"" boolean NOT NULL DEFAULT FALSE;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS ""PhoneVerifiedAt"" timestamp with time zone;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS ""EmailVerified"" boolean NOT NULL DEFAULT FALSE;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS ""EmailVerifiedAt"" timestamp with time zone;

                CREATE TABLE IF NOT EXISTS ""PhoneVerificationCodes"" (
                    ""Id"" uuid NOT NULL PRIMARY KEY,
                    ""UserId"" uuid NOT NULL,
                    ""PhoneNumber"" character varying(30) NOT NULL,
                    ""Code"" character varying(10) NOT NULL,
                    ""Attempts"" integer NOT NULL DEFAULT 0,
                    ""IsUsed"" boolean NOT NULL DEFAULT FALSE,
                    ""CreatedAt"" timestamp with time zone NOT NULL DEFAULT (now()),
                    ""ExpiresAt"" timestamp with time zone NOT NULL,
                    CONSTRAINT ""FK_PhoneVerificationCodes_users_UserId"" FOREIGN KEY (""UserId"") REFERENCES users (""Id"") ON DELETE CASCADE
                );
                CREATE INDEX IF NOT EXISTS ""IX_PhoneVerificationCodes_UserId_Code"" ON ""PhoneVerificationCodes"" (""UserId"", ""Code"");

                CREATE TABLE IF NOT EXISTS ""EmailVerificationTokens"" (
                    ""Id"" uuid NOT NULL PRIMARY KEY,
                    ""UserId"" uuid NOT NULL,
                    ""Email"" character varying(256) NOT NULL,
                    ""Token"" character varying(128) NOT NULL,
                    ""Attempts"" integer NOT NULL DEFAULT 0,
                    ""IsUsed"" boolean NOT NULL DEFAULT FALSE,
                    ""CreatedAt"" timestamp with time zone NOT NULL DEFAULT (now()),
                    ""ExpiresAt"" timestamp with time zone NOT NULL,
                    CONSTRAINT ""FK_EmailVerificationTokens_users_UserId"" FOREIGN KEY (""UserId"") REFERENCES users (""Id"") ON DELETE CASCADE
                );
                ALTER TABLE ""EmailVerificationTokens"" ADD COLUMN IF NOT EXISTS ""Attempts"" integer NOT NULL DEFAULT 0;
                CREATE INDEX IF NOT EXISTS ""IX_EmailVerificationTokens_Token"" ON ""EmailVerificationTokens"" (""Token"");
                CREATE INDEX IF NOT EXISTS ""IX_EmailVerificationTokens_UserId_Token"" ON ""EmailVerificationTokens"" (""UserId"", ""Token"");

                CREATE TABLE IF NOT EXISTS ""RefundRequests"" (
                    ""Id"" uuid NOT NULL PRIMARY KEY,
                    ""TicketId"" uuid NOT NULL,
                    ""OrderId"" uuid NOT NULL,
                    ""EventId"" uuid NOT NULL,
                    ""UserId"" uuid NOT NULL,
                    ""Amount"" numeric(10,2) NOT NULL,
                    ""EventTriggerStatus"" character varying(30) NOT NULL,
                    ""Status"" character varying(30) NOT NULL DEFAULT 'PENDING',
                    ""Reason"" character varying(500),
                    ""ResolutionNotes"" character varying(500),
                    ""CreatedAt"" timestamp with time zone NOT NULL DEFAULT (now()),
                    ""ResolvedAt"" timestamp with time zone,
                    CONSTRAINT ""FK_RefundRequests_tickets_TicketId"" FOREIGN KEY (""TicketId"") REFERENCES tickets (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_RefundRequests_orders_OrderId"" FOREIGN KEY (""OrderId"") REFERENCES orders (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_RefundRequests_events_EventId"" FOREIGN KEY (""EventId"") REFERENCES events (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_RefundRequests_users_UserId"" FOREIGN KEY (""UserId"") REFERENCES users (""Id"") ON DELETE CASCADE
                );
                CREATE INDEX IF NOT EXISTS ""IX_RefundRequests_TicketId"" ON ""RefundRequests"" (""TicketId"");
                CREATE INDEX IF NOT EXISTS ""IX_RefundRequests_EventId"" ON ""RefundRequests"" (""EventId"");
                CREATE INDEX IF NOT EXISTS ""IX_RefundRequests_UserId"" ON ""RefundRequests"" (""UserId"");

                CREATE TABLE IF NOT EXISTS scanner_access_requests (
                    ""Id"" uuid NOT NULL PRIMARY KEY,
                    ""OrganizerId"" uuid NOT NULL,
                    ""EventId"" uuid NOT NULL,
                    ""RequestedByUserId"" uuid NOT NULL,
                    ""AccountType"" character varying(20) NOT NULL,
                    ""RequestedCount"" integer NOT NULL DEFAULT 1,
                    ""LabelPrefix"" character varying(60),
                    ""RequestedOperatorsJson"" text,
                    ""Notes"" character varying(500),
                    ""Status"" character varying(20) NOT NULL,
                    ""ReviewedByAdminId"" uuid,
                    ""ReviewNotes"" character varying(500),
                    ""RejectionReason"" character varying(500),
                    ""ReviewedAt"" timestamp with time zone,
                    ""CreatedAt"" timestamp with time zone NOT NULL DEFAULT (now()),
                    ""UpdatedAt"" timestamp with time zone NOT NULL DEFAULT (now()),
                    CONSTRAINT ""FK_scanner_access_requests_events_EventId"" FOREIGN KEY (""EventId"") REFERENCES events (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_scanner_access_requests_organizers_OrganizerId"" FOREIGN KEY (""OrganizerId"") REFERENCES organizers (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_scanner_access_requests_users_RequestedByUserId"" FOREIGN KEY (""RequestedByUserId"") REFERENCES users (""Id"") ON DELETE RESTRICT,
                    CONSTRAINT ""FK_scanner_access_requests_users_ReviewedByAdminId"" FOREIGN KEY (""ReviewedByAdminId"") REFERENCES users (""Id"") ON DELETE SET NULL
                );
                CREATE INDEX IF NOT EXISTS ""IX_scanner_access_requests_EventId"" ON scanner_access_requests (""EventId"");
                CREATE INDEX IF NOT EXISTS ""IX_scanner_access_requests_OrganizerId_Status"" ON scanner_access_requests (""OrganizerId"", ""Status"");
                CREATE INDEX IF NOT EXISTS ""IX_scanner_access_requests_RequestedByUserId"" ON scanner_access_requests (""RequestedByUserId"");
                CREATE INDEX IF NOT EXISTS ""IX_scanner_access_requests_ReviewedByAdminId"" ON scanner_access_requests (""ReviewedByAdminId"");

                CREATE TABLE IF NOT EXISTS scanner_operators (
                    ""Id"" uuid NOT NULL PRIMARY KEY,
                    ""UserId"" uuid NOT NULL,
                    ""OrganizerId"" uuid NOT NULL,
                    ""EventId"" uuid NOT NULL,
                    ""RequestId"" uuid,
                    ""AccountType"" character varying(20) NOT NULL,
                    ""ExpiresAt"" timestamp with time zone,
                    ""CreatedByAdminId"" uuid,
                    ""DeactivatedAt"" timestamp with time zone,
                    ""DeactivatedByUserId"" uuid,
                    ""CreatedAt"" timestamp with time zone NOT NULL DEFAULT (now()),
                    ""UpdatedAt"" timestamp with time zone NOT NULL DEFAULT (now()),
                    CONSTRAINT ""FK_scanner_operators_events_EventId"" FOREIGN KEY (""EventId"") REFERENCES events (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_scanner_operators_organizers_OrganizerId"" FOREIGN KEY (""OrganizerId"") REFERENCES organizers (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_scanner_operators_scanner_access_requests_RequestId"" FOREIGN KEY (""RequestId"") REFERENCES scanner_access_requests (""Id"") ON DELETE SET NULL,
                    CONSTRAINT ""FK_scanner_operators_users_UserId"" FOREIGN KEY (""UserId"") REFERENCES users (""Id"") ON DELETE CASCADE
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ""IX_scanner_operators_UserId"" ON scanner_operators (""UserId"");
                CREATE INDEX IF NOT EXISTS ""IX_scanner_operators_EventId"" ON scanner_operators (""EventId"");
                CREATE INDEX IF NOT EXISTS ""IX_scanner_operators_OrganizerId_EventId"" ON scanner_operators (""OrganizerId"", ""EventId"");
                CREATE INDEX IF NOT EXISTS ""IX_scanner_operators_RequestId"" ON scanner_operators (""RequestId"");

                CREATE TABLE IF NOT EXISTS ""PasswordResetCodes"" (
                    ""Id"" uuid NOT NULL PRIMARY KEY,
                    ""UserId"" uuid NOT NULL,
                    ""Email"" character varying(256) NOT NULL,
                    ""Code"" character varying(10) NOT NULL,
                    ""ResetToken"" character varying(128),
                    ""Attempts"" integer NOT NULL DEFAULT 0,
                    ""IsVerified"" boolean NOT NULL DEFAULT FALSE,
                    ""IsUsed"" boolean NOT NULL DEFAULT FALSE,
                    ""CreatedAt"" timestamp with time zone NOT NULL DEFAULT (now()),
                    ""ExpiresAt"" timestamp with time zone NOT NULL,
                    ""ResetTokenExpiresAt"" timestamp with time zone,
                    CONSTRAINT ""FK_PasswordResetCodes_users_UserId"" FOREIGN KEY (""UserId"") REFERENCES users (""Id"") ON DELETE CASCADE
                );
                CREATE INDEX IF NOT EXISTS ""IX_PasswordResetCodes_Email_Code"" ON ""PasswordResetCodes"" (""Email"", ""Code"");
                CREATE INDEX IF NOT EXISTS ""IX_PasswordResetCodes_ResetToken"" ON ""PasswordResetCodes"" (""ResetToken"");
            ");
        }
        catch
        {
            // En caso de que el proveedor o entorno no requiera o no soporte este comando raw
        }

        // EventTypes — catálogo base
        if (!await context.EventTypes.AnyAsync())
        {
            var eventTypes = new List<EventType>
            {
                new() { Id = Guid.NewGuid(), Name = "Concierto",      Slug = "concierto" },
                new() { Id = Guid.NewGuid(), Name = "Festival",        Slug = "festival" },
                new() { Id = Guid.NewGuid(), Name = "Teatro",          Slug = "teatro" },
                new() { Id = Guid.NewGuid(), Name = "Deporte",         Slug = "deporte" },
                new() { Id = Guid.NewGuid(), Name = "Conferencia",     Slug = "conferencia" },
                new() { Id = Guid.NewGuid(), Name = "Exposición",      Slug = "exposicion" },
                new() { Id = Guid.NewGuid(), Name = "Feria",           Slug = "feria" },
                new() { Id = Guid.NewGuid(), Name = "Otro",            Slug = "otro" },
            };
            context.EventTypes.AddRange(eventTypes);
        }

        // Usuario ADMIN por defecto con perfil de Organizador
        var adminUser = await context.Users.Include(u => u.Organizer).FirstOrDefaultAsync(u => u.Email == "admin@eventticketing.com");
        if (adminUser == null)
        {
            var adminId = Guid.NewGuid();
            var organizer = new Organizer
            {
                Id = Guid.NewGuid(),
                UserId = adminId,
                Name = "Venú Admin",
                Description = "Organizador principal de eventos",
                Status = OrganizerStatus.VERIFIED,
                CreatedAt = DateTime.UtcNow
            };

            adminUser = new User
            {
                Id = adminId,
                Email = "admin@eventticketing.com",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin123!"),
                FirstName = "Admin",
                LastName = "Sistema",
                Role = "ADMIN",
                IsActive = true,
                Organizer = organizer
            };
            context.Users.Add(adminUser);
            context.Organizers.Add(organizer);
        }
        else if (adminUser.Organizer == null)
        {
            var organizer = new Organizer
            {
                Id = Guid.NewGuid(),
                UserId = adminUser.Id,
                Name = "Venú Admin",
                Description = "Organizador principal de eventos",
                Status = OrganizerStatus.VERIFIED,
                CreatedAt = DateTime.UtcNow
            };
            adminUser.Organizer = organizer;
            context.Organizers.Add(organizer);
        }

        await context.SaveChangesAsync();
    }
}
