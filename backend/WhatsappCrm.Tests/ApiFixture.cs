using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Testcontainers.PostgreSql;

namespace WhatsappCrm.Tests;

/// <summary>
/// Sobe a API de verdade contra um Postgres descartável (Testcontainers, precisa do Docker rodando).
/// Banco real e não em memória porque parte das regras depende dele, como o índice único do telefone.
/// </summary>
public class ApiFixture : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly PostgreSqlContainer _postgres = new PostgreSqlBuilder("postgres:16-alpine").Build();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:Default", _postgres.GetConnectionString());
        builder.UseSetting("Seed:Demo", "false");
        builder.UseSetting("Anthropic:ApiKey", ""); // teste nunca gasta crédito de IA
    }

    public Task InitializeAsync() => _postgres.StartAsync();

    async Task IAsyncLifetime.DisposeAsync()
    {
        await base.DisposeAsync();
        await _postgres.DisposeAsync();
    }
}
