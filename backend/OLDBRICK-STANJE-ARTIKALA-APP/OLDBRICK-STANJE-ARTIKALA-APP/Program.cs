using Microsoft.EntityFrameworkCore;
using OLDBRICK_STANJE_ARTIKALA_APP.Data;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.Auth;
using Npgsql;
using OLDBRICK_STANJE_ARTIKALA_APP.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using System.Text;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.User;
using Microsoft.OpenApi.Models;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.BeerServices;
using OLDBRICK_STANJE_ARTIKALA_APP.Services.DailyReports;
using OLDBRICK_STANJE_ARTIKALA_APP.Custom_items;

namespace OLDBRICK_STANJE_ARTIKALA_APP
{
    public class Program
    {
        public static void Main(string[] args)
        {
            var builder = WebApplication.CreateBuilder(args);

            var cs = builder.Configuration.GetConnectionString("DefaultConnection")
         ?? builder.Configuration["ConnectionStrings:DefaultConnection"]
         ?? builder.Configuration["DATABASE_URL"];

            // Ne pokreci se sa pogresnom konfiguracijom (task 021)
            var configErrors = StartupConfigGuard.Validate(
                builder.Configuration.GetConnectionString("DefaultConnection"),
                builder.Configuration["Jwt:Key"],
                builder.Environment.IsDevelopment());
            if (configErrors.Count > 0)
            {
                throw new InvalidOperationException(
                    $"Neispravna konfiguracija ({builder.Environment.EnvironmentName}):\n - " +
                    string.Join("\n - ", configErrors));
            }

            Console.WriteLine("=== EFFECTIVE DB SETTINGS (local) ===");

            try
            {
                var b = new Npgsql.NpgsqlConnectionStringBuilder(cs);
                Console.WriteLine($" Host={b.Host} Port={b.Port} DB={b.Database} User={b.Username} SSL={b.SslMode}");
            }
            catch { /* ignore parse errors */ }
            // ===== CORS (JEDNOM) =====
            const string corsPolicyName = "FrontendCors";

            var allowedOrigins = new[]
            {
                "https://oldbrick-stanje-app.vercel.app",
                
            };

            builder.Services.AddCors(options =>
            {
                options.AddPolicy(corsPolicyName, policy =>
                    policy
                        .SetIsOriginAllowed(origin =>
                        {
                            if (string.IsNullOrEmpty(origin))
                                return false;

                            //  produkcija (Vercel)
                            if (allowedOrigins.Contains(origin))
                                return true;

                            //  bilo koji localhost port (DEV)
                            if (origin.StartsWith("http://localhost") || origin.StartsWith("https://localhost"))
                                return true;
                            if (origin.StartsWith("http://192.168.") || origin.StartsWith("https://192.168."))
                                return true;

                            return false;
                        })
                        .AllowAnyHeader()
                        .AllowAnyMethod()
                // .AllowCredentials()
                );
            });

            // Controllers + FloatConverter
            builder.Services
                .AddControllers()
                .AddJsonOptions(options =>
                {
                    options.JsonSerializerOptions.Converters.Add(new FloatConverter());
                });

            // DB
            builder.Services.AddDbContext<AppDbContext>(opt =>
                opt.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

            // JWT settings
            var jwtSettings = new JwtSettings();
            builder.Configuration.GetSection("Jwt").Bind(jwtSettings);

            // Swagger (tvoj sa Bearer)
            builder.Services.AddSwaggerGen(c =>
            {
                c.SwaggerDoc("v1", new OpenApiInfo { Title = "Oldbrick API", Version = "v1" });
                c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
                {
                    Name = "Authorization",
                    Type = SecuritySchemeType.Http,
                    Scheme = "bearer",
                    BearerFormat = "JWT",
                    In = ParameterLocation.Header,
                    Description = "Unesi samo token"
                });
                c.AddSecurityRequirement(new OpenApiSecurityRequirement
                {
                    {
                        new OpenApiSecurityScheme
                        {
                            Reference = new OpenApiReference
                            {
                                Type= ReferenceType.SecurityScheme,
                                Id = "Bearer"
                            }
                        },
                        Array.Empty<string>()
                    }
                });
            });

            // DI
            builder.Services.AddSingleton(jwtSettings);
            builder.Services.AddScoped<ITokenService, TokenService>();
            builder.Services.AddScoped<IPasswordService, PasswordService>();
            builder.Services.AddScoped<IAuthService, AuthService>();
            builder.Services.AddScoped<IUserService, UserService>();
            builder.Services.AddScoped<IBeerService, BeerService>();
            builder.Services.AddScoped<IDailyReportService, DailyReportService>();
            builder.Services.AddScoped<IDailyBeerStateService, DailyBeerStateService>();
            builder.Services.AddScoped<IProsutoService, ProsutoService>();
            builder.Services.AddScoped<IRestockService, RestockService>();
            builder.Services.AddScoped<ITapBaselineService, TapBaselineService>();
            builder.Services.AddScoped<OLDBRICK_STANJE_ARTIKALA_APP.Services.Readings.IKonobarReadingService,
                OLDBRICK_STANJE_ARTIKALA_APP.Services.Readings.KonobarReadingService>();
            builder.Services.AddScoped<OLDBRICK_STANJE_ARTIKALA_APP.Services.Analytics.IAnalyticsService,
                OLDBRICK_STANJE_ARTIKALA_APP.Services.Analytics.AnalyticsService>();


            // Auth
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

                    ValidIssuer = jwtSettings.Issuer,
                    ValidAudience = jwtSettings.Audience,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings.Key)),
                    ClockSkew = TimeSpan.Zero
                };
            });

            builder.Services.AddAuthorization();

            // Endpoints explorer (za swagger)
            builder.Services.AddEndpointsApiExplorer();

            var app = builder.Build();

            // Detaljne greske samo lokalno; na PROD-u kratka poruka, detalji idu u log servera (task 023)
            if (app.Environment.IsDevelopment())
            {
                app.UseDeveloperExceptionPage();
            }
            else
            {
                app.UseExceptionHandler(errorApp => errorApp.Run(async context =>
                {
                    context.Response.StatusCode = StatusCodes.Status500InternalServerError;
                    await context.Response.WriteAsJsonAsync(new { message = "Došlo je do greške na serveru." });
                }));
            }

            app.UseRouting();

            // CORS mora posle routing-a, pre auth
            app.UseCors(corsPolicyName);

            // Swagger samo lokalno (task 023)
            if (app.Environment.IsDevelopment())
            {
                app.UseSwagger();
                app.UseSwaggerUI();
            }

            app.UseAuthentication();
            app.UseAuthorization();

            app.MapControllers();
            app.MapGet("/health", () => Results.Ok("OK"));

            app.Run();
        }
    }
}
