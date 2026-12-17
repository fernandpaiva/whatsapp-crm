using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using WhatsappCrm.Api.DTOs;
using WhatsappCrm.Api.Models;

namespace WhatsappCrm.Tests;

/// <summary>Regras da conversa testadas pela API, do HTTP ao banco. Cada teste usa um telefone próprio.</summary>
public class ConversationTests : IClassFixture<ApiFixture>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    private readonly HttpClient _http;

    public ConversationTests(ApiFixture api) => _http = api.CreateClient();

    [Fact]
    public async Task Mesmo_telefone_com_formatacao_diferente_e_um_contato_so()
    {
        await ReceiveAsync("(19) 90000-0001", "Primeira", name: "Maria");
        await ReceiveAsync("19900000001", "Segunda", name: "Maria Souza");

        var contact = await ContactAsync("19900000001");
        Assert.Equal("Maria Souza", contact.Name); // o nome mais recente prevalece
        Assert.Equal(ContactStatus.New, contact.Status);
        Assert.Equal(["Primeira", "Segunda"], (await MessagesAsync(contact.Id)).Select(m => m.Text));
    }

    [Theory]
    [InlineData("12345678", "Oi")]        // telefone sem DDD
    [InlineData("19900000002", "")]       // mensagem vazia
    public async Task Entrada_invalida_retorna_400(string phone, string text)
    {
        var response = await PostWebhookAsync(phone, text);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Resposta_do_CRM_coloca_contato_novo_em_atendimento()
    {
        await ReceiveAsync("19900000003", "Oi");
        var contact = await ContactAsync("19900000003");

        var reply = await _http.PostAsJsonAsync($"/api/contacts/{contact.Id}/messages", new { text = "Olá!" });
        reply.EnsureSuccessStatusCode();

        Assert.Equal(ContactStatus.InProgress, (await ContactAsync("19900000003")).Status);
        Assert.Equal(MessageDirection.Outbound, (await MessagesAsync(contact.Id)).Last().Direction);
    }

    [Fact]
    public async Task Contato_fechado_que_manda_mensagem_volta_para_novo()
    {
        await ReceiveAsync("19900000004", "Oi");
        var contact = await ContactAsync("19900000004");
        var patch = await _http.PatchAsJsonAsync($"/api/contacts/{contact.Id}/status", new { status = "Closed" });
        patch.EnsureSuccessStatusCode();
        Assert.Equal(ContactStatus.Closed, (await ContactAsync("19900000004")).Status);

        await ReceiveAsync("19900000004", "Voltei");

        Assert.Equal(ContactStatus.New, (await ContactAsync("19900000004")).Status);
    }

    [Fact]
    public async Task Primeiras_mensagens_simultaneas_nao_se_perdem()
    {
        const int total = 10;
        var responses = await Task.WhenAll(
            Enumerable.Range(1, total).Select(i => PostWebhookAsync("19900000005", $"Mensagem {i}")));

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.Created, r.StatusCode));
        var contact = await ContactAsync("19900000005"); // falha se houver mais de um
        Assert.Equal(total, (await MessagesAsync(contact.Id)).Count);
    }

    [Fact]
    public async Task Sem_chave_a_IA_fica_desligada_e_o_resto_funciona()
    {
        await ReceiveAsync("19900000006", "Oi");
        var contact = await ContactAsync("19900000006");

        var response = await _http.PostAsync($"/api/ai/contacts/{contact.Id}/assist", null);

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
    }

    private Task<HttpResponseMessage> PostWebhookAsync(string phone, string text, string name = "Cliente") =>
        _http.PostAsJsonAsync("/api/webhook/whatsapp", new { name, phone, text });

    private async Task ReceiveAsync(string phone, string text, string name = "Cliente") =>
        (await PostWebhookAsync(phone, text, name)).EnsureSuccessStatusCode();

    private async Task<ContactSummaryDto> ContactAsync(string phone) =>
        (await _http.GetFromJsonAsync<List<ContactSummaryDto>>("/api/contacts", Json))!.Single(c => c.Phone == phone);

    private async Task<List<MessageDto>> MessagesAsync(int contactId) =>
        (await _http.GetFromJsonAsync<List<MessageDto>>($"/api/contacts/{contactId}/messages", Json))!;
}
