using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using WhatsappCrm.Api.Data;
using WhatsappCrm.Api.Hubs;
using WhatsappCrm.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// Banco: Postgres local (docker compose) ou Supabase, trocando só a connection string.
var connectionString = builder.Configuration.GetConnectionString("Default")
    ?? throw new InvalidOperationException("ConnectionStrings:Default não configurada.");
builder.Services.AddDbContext<AppDbContext>(o => o
    .UseNpgsql(connectionString)
    .UseSnakeCaseNamingConvention());

builder.Services.AddScoped<MessageService>();
builder.Services.AddSingleton<RealtimeNotifier>();
builder.Services.AddSingleton<AnthropicClientHolder>();
builder.Services.AddScoped<AiAssistantService>();

// Tempo real (WebSocket com fallback automático).
builder.Services.AddSignalR()
    .AddJsonProtocol(o => o.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// O front (Next.js) roda em outra origem.
var allowedOrigins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? ["http://localhost:3000"];
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(allowedOrigins)
    .AllowAnyHeader()
    .AllowAnyMethod()
    .AllowCredentials())); // necessário para o SignalR

var app = builder.Build();

// Aplica as migrations ao subir: quem clona o projeto não precisa rodar nada além do app.
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.Migrate();

    if (app.Configuration.GetValue<bool>("Seed:Demo"))
        DemoSeeder.Seed(db);
}

app.UseSwagger();
app.UseSwaggerUI();

app.UseCors();
app.MapControllers();
app.MapHub<ChatHub>("/hubs/chat");

app.Run();

// Expõe a classe Program para os testes de integração (WebApplicationFactory).
public partial class Program;
