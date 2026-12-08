using System.Text;
using EventTicketing.Api.Application.Boletos;
using EventTicketing.Api.Application.Ordenes;
using EventTicketing.Api.Application.Pagos;
using EventTicketing.Api.Common.Middlewares;
using EventTicketing.Api.Data;
using EventTicketing.Api.Infrastructure.BackgroundJobs;
using EventTicketing.Api.Infrastructure.Email;
using EventTicketing.Api.Infrastructure.Pagos;
using EventTicketing.Api.Infrastructure.Qr;
using EventTicketing.Api.Infrastructure.Sms;
using EventTicketing.Api.Services.Implementations;
using EventTicketing.Api.Services.Interfaces;
using MercadoPago.Config;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);

// DbContext con PostgreSQL
builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

// Configuración de Autenticación JWT
var jwtSettings = builder.Configuration.GetSection("JwtSettings");
var secretKey = jwtSettings["Secret"];
if (string.IsNullOrWhiteSpace(secretKey))
    throw new InvalidOperationException("JWT Secret not configured. Set JwtSettings__Secret.");

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = jwtSettings["Issuer"],
        ValidAudience = jwtSettings["Audience"],
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secretKey))
    };
});

builder.Services.AddAuthorization();

// Configuración de CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        var configuredOrigins = builder.Configuration.GetSection("AllowedOrigins").Get<string[]>()
            ?? builder.Configuration["AllowedOrigins"]?.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            ?? Array.Empty<string>();

        policy.SetIsOriginAllowed(origin =>
            {
                if (string.IsNullOrEmpty(origin)) return false;
                var uri = new Uri(origin);
                return uri.Host == "localhost"
                    || uri.Host == "127.0.0.1"
                    || uri.Host.EndsWith("vercel.app")
                    || configuredOrigins.Any(co => string.Equals(co, origin, StringComparison.OrdinalIgnoreCase));
            })
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

// Inyección de dependencias para los Servicios
builder.Services.AddHttpContextAccessor();

// Rate limiting — protección contra fuerza bruta y abuso
builder.Services.AddRateLimiter(opts =>
{
    // Login: máximo 5 intentos por IP cada 15 minutos
    opts.AddFixedWindowLimiter("auth", o =>
    {
        o.PermitLimit = 5;
        o.Window = TimeSpan.FromMinutes(15);
        o.QueueLimit = 0;
    });

    // Creación de eventos: máximo 10 por hora por IP
    opts.AddFixedWindowLimiter("events", o =>
    {
        o.PermitLimit = 10;
        o.Window = TimeSpan.FromHours(1);
        o.QueueLimit = 0;
    });

    // Respuesta cuando se excede el límite
    opts.OnRejected = async (context, token) =>
    {
        context.HttpContext.Response.StatusCode = 429;
        await context.HttpContext.Response.WriteAsJsonAsync(new
        {
            status = 429,
            message = "Demasiadas solicitudes. Por favor espera e intenta nuevamente."
        }, token);
    };
});

builder.Services.AddScoped<IAuditService, AuditService>();
builder.Services.AddScoped<IStorageService, LocalStorageService>();
builder.Services.AddScoped<ISectionService, SectionService>();
builder.Services.AddScoped<IDashboardService, DashboardService>();
builder.Services.AddScoped<IEventService, EventService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<ITicketService, TicketService>();
builder.Services.AddScoped<IAccessService, AccessService>();
builder.Services.AddScoped<IScannerAccessService, ScannerAccessService>();
builder.Services.AddScoped<IOrganizerService, OrganizerService>();
builder.Services.AddScoped<IGeneradorQr, QrCoderGenerador>();
builder.Services.AddScoped<IDynamicQrService, DynamicQrService>();
builder.Services.AddScoped<ISmsService, TwilioOrSimulatedSmsService>();
builder.Services.AddScoped<IEmailService, SmtpEmailService>();
builder.Services.AddScoped<GenerarBoletosService>();
builder.Services.AddScoped<CrearOrdenCommand>();
builder.Services.AddHostedService<ExpiracionOrdenesJob>();
builder.Services.AddHostedService<FinalizacionEventosJob>();

// Configuración y servicios de Mercado Pago
var mpAccessToken = builder.Configuration["MercadoPago:AccessToken"];
if (string.IsNullOrWhiteSpace(mpAccessToken))
    mpAccessToken = Environment.GetEnvironmentVariable("MERCADOPAGO_ACCESS_TOKEN");
if (string.IsNullOrWhiteSpace(mpAccessToken))
    mpAccessToken = Environment.GetEnvironmentVariable("MercadoPago__AccessToken");

if (!string.IsNullOrWhiteSpace(mpAccessToken))
{
    MercadoPagoConfig.AccessToken = mpAccessToken;
}

// Pagos:Simulado=true -> checkout falso para pruebas (no usa Mercado Pago). Debe estar en false en producción real.
if (builder.Configuration.GetValue<bool>("Pagos:Simulado"))
    builder.Services.AddScoped<IProcesadorPago, ProcesadorPagoSimulado>();
else
    builder.Services.AddScoped<IProcesadorPago, MercadoPagoProcesador>();
builder.Services.AddScoped<ConfirmarPagoCommand>();
builder.Services.AddScoped<GenerarBoletosService>();

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter());
    });
builder.Services.AddEndpointsApiExplorer();

// Configuración de Swagger con soporte para Bearer Token
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "EventTicketing API",
        Version = "v1",
        Description = "API para la plataforma de venta y gestión de tickets para eventos"
    });

    // Mapeo para TimeSpan en OpenAPI
    options.MapType<TimeSpan>(() => new OpenApiSchema
    {
        Type = "string",
        Example = new Microsoft.OpenApi.Any.OpenApiString("08:00:00")
    });

    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Pega aquí únicamente tu token JWT (Swagger antepondrá 'Bearer ' automáticamente)"
    });

    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

// Middleware Global de Excepciones
app.UseMiddleware<ExceptionHandlingMiddleware>();

if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("EnableSwagger"))
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

var webRoot = app.Environment.WebRootPath ?? Path.Combine(app.Environment.ContentRootPath, "wwwroot");
Directory.CreateDirectory(Path.Combine(webRoot, "uploads", "kyc"));
Directory.CreateDirectory(Path.Combine(webRoot, "uploads", "events"));

app.UseHttpsRedirection();
app.UseCors("AllowFrontend");
app.UseStaticFiles();

app.UseRateLimiter();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapGet("/health", () => Results.Ok(new { status = "Healthy", time = DateTime.UtcNow }));

// Seeder de base de datos
using (var scope = app.Services.CreateScope())
{
    var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    await DbInitializer.SeedAsync(context);
}

app.Run();
